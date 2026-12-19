import { store } from '../store.js';
import { won, nav, loadAi } from '../ui.js';
import { setup, esc, emptyState, maskName, rangesText, slotRanges, dayLabel, hh, MAIN_DATE } from './s05.js';

// S14 근무자 상세 — 피그마 와이어프레임 v0.2 (노드 38:804)
export const title = '근무자 상세';
const arriveText = minutes => (minutes >= 60 ? `${minutes / 60}시간` : `${minutes}분`);

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const worker = state.workers.find(item => item.id === (params.get('id') || params.get('workerId')));
  if (!worker) { emptyState(page, '근무자를 찾을 수 없어요'); return; }
  const own = worker.id === state.me.workerId || worker.id === state.me.id || worker.userId === state.me.id;
  if (worker.public === false && !own) { emptyState(page, '비공개 근무 조건이에요'); return; }
  const trust = Number(worker.trust) || 0;
  const deals = state.applications.filter(item => item.workerId === worker.id && (item.selected || item.agreed)).map(item => state.requests.find(request => request.id === item.requestId)?.status);
  const doneCount = worker.doneCount ?? deals.filter(status => status === 'done' || status === 'settled').length;
  const cancelCount = worker.cancelCount ?? deals.filter(status => status === 'canceled').length;
  const arrive = Number(worker.arriveMin) || 0;
  const standby = worker.mode === 'standby' || worker.mode === 'both';
  const mode = { normal: '일반', standby: '대기', both: '일반 · 대기 모두 가능' }[worker.mode] || '일반';
  const minHours = Number(worker.minHours) || 0;
  const slots = new Set(worker.slots || []);
  const today = rangesText(worker.slots);
  const otherDays = slotRanges(worker.slots).filter(day => day.date !== MAIN_DATE);
  const firstCategory = worker.categories?.[0];
  const years = Number(worker.expYears) || 0;
  const career = worker.experience || [[firstCategory, years ? (years < 1 ? `${Math.round(years * 12)}개월` : `${years}년`) : ''].filter(Boolean).join(' '), ...(worker.certs || [])].filter(Boolean).join(' · ') || '신규';
  const pay = worker.payType === 'total' ? `총보상 ${won(worker.minTotal || 0)} 이상` : `시급 ${won(worker.minHourly || 0)} 이상`;

  page.innerHTML = `
    <section class="cx-section">
      <div class="cx-person"><span class="cx-avatar cx-avatar--lg" aria-hidden="true"></span><div class="cx-person-copy"><h1 class="cx-person-name">${esc(own ? worker.name : maskName(worker.name))}</h1><p class="cx-note cx-num">${trust ? `신뢰도 ${trust.toFixed(1)}` : '신규 근무자'} · 완료 거래 ${doneCount}건 · 취소 ${cancelCount}건</p>${arrive || standby ? `<div class="cx-chips">${arrive ? `<span class="cx-tag cx-tag--ink">긴급 ${arriveText(arrive)}</span>` : ''}${standby ? '<span class="cx-tag">대기 가능</span>' : ''}</div>` : ''}</div></div>
      <div class="cx-match" id="cx-match" aria-live="polite" hidden></div>
    </section>
    <section class="cx-section"><h2 class="cx-label">12/25 근무 가능 시간</h2>
      <div class="cx-bar" role="img" aria-label="12월 25일 ${esc(today || '가능 시간 없음')}">${Array.from({ length: 18 }, (_, index) => `<span class="${slots.has(`${MAIN_DATE}T${String(index + 6).padStart(2, '0')}`) ? 'on' : ''}"></span>`).join('')}</div>
      <div class="cx-bar-axis"><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>
      <p class="cx-strong cx-num">${today ? esc(today) : '12/25에 등록된 시간이 없어요'} · ${minHours ? `최소 ${minHours}시간` : '최소 시간 상관없음'}</p>
      ${otherDays.length ? `<p class="cx-note cx-num">그 밖의 날: ${otherDays.map(day => `${esc(dayLabel(day.date))} ${day.ranges.map(range => `${hh(range.start)} – ${hh(range.end)}`).join(', ')}`).join(' / ')}</p>` : ''}
    </section>
    <section class="cx-section"><h2 class="cx-label">희망 조건</h2>
      <dl class="cx-kv"><dt>활동 지역</dt><dd>${esc(worker.region || '미등록')} · ${Number(worker.radiusKm) || 0}km</dd><dt>업무 유형</dt><dd>${esc((worker.categories || []).join(', ') || '미등록')}</dd><dt>경력</dt><dd>${esc(career)}</dd><dt>희망 보상</dt><dd>${pay}</dd><dt>근무 방식</dt><dd>${mode}</dd><dt>긴급 대응</dt><dd>${arrive ? `호출 후 ${arriveText(arrive)} 내 도착` : '어려움'}</dd></dl>
    </section>
    <div class="cx-bottom">${own
      ? '<p class="cx-bottom-note">내 프로필이에요. 사장님·요청자에게 이렇게 보여요.</p><button type="button" class="cx-btn" id="cx-edit">근무 가능 시간 수정하기</button>'
      : '<p class="cx-bottom-note">기존 알바생과 사장님 모두 직접 제안할 수 있어요</p><button type="button" class="cx-btn" id="cx-send-offer">근무 제안하기</button>'}</div>`;

  // ✨ AI 매칭 배지: 기준 요청(주소의 request 또는 내 모집 중 요청 중 최신)이 있을 때만, ai.js를 불러오지 못하면 숨긴 채 둔다.
  const requestId = params.get('request') || params.get('requestId');
  const baseRequest = own ? null : requestId
    ? state.requests.find(item => item.id === requestId)
    : state.requests.filter(item => item.requesterId === state.me.id && item.status === 'recruiting')
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
  const matchBox = page.querySelector('#cx-match');
  if (baseRequest) loadAi()
    .then(ai => (ai && typeof ai.matchScore === 'function' ? ai.matchScore(baseRequest, worker) : null))
    .then(match => {
      if (!match || !page.isConnected) return;
      matchBox.innerHTML = `<span class="cx-tag cx-tag--ink">✨ 매칭 ${Math.round(Number(match.score) || 0)}</span><span>‘${esc(baseRequest.shop)}’ 요청 기준${match.reasons?.[0] ? ` · ${esc(match.reasons[0])}` : ''} · ${esc(match.source || 'AI 추천(시뮬레이션)')}</span>`;
      matchBox.hidden = false;
    })
    .catch(error => console.warn('[s14] AI 매칭 점수 실패', error));
  page.querySelector('#cx-send-offer')?.addEventListener('click', () => nav('s15', { id: worker.id }));
  page.querySelector('#cx-edit')?.addEventListener('click', () => nav('s05'));
}
