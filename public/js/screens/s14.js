import { store } from '../store.js';
import { won, nav, loadAi } from '../ui.js';
import { setup, esc, slotsHtml, emptyState } from './s05.js';

export const title = '근무자 상세';

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const worker = state.workers.find(item => item.id === (params.get('id') || params.get('workerId')));
  if (!worker) { emptyState(page, '근무자를 찾을 수 없어요'); return; }
  const own = worker.id === state.me.workerId || worker.id === state.me.id || worker.userId === state.me.id;
  if (worker.public === false && !own) { emptyState(page, '비공개 근무 조건이에요'); return; }
  const trust = Number(worker.trust) || 0;
  const mode = { normal: '일반 근무', standby: '대기 근무', both: '일반 · 대기 모두 가능' }[worker.mode] || '일반 근무';
  page.innerHTML = `<header class="cx-hero"><div class="cx-eyebrow">MEET YOUR CHRISTMAS TEAM</div><div class="cx-profile"><span class="cx-avatar" aria-hidden="true">${esc([...worker.name || '근'][0])}</span><div class="cx-profile-copy"><h1>${esc(worker.name)} 님</h1><p class="cx-muted">${esc(worker.region || '활동 지역 미등록')} · ${Number(worker.radiusKm) || 0}km 이내</p></div></div><div class="cx-chip-row">${(worker.categories || []).map(category => `<span class="cx-chip">${esc(category)}</span>`).join('')}<span class="cx-chip ${worker.public === false ? '' : 'cx-chip--green'}">${worker.public === false ? '비공개' : '근무 제안 받는 중'}</span></div><div class="cx-match" id="cx-match" aria-live="polite" hidden></div></header>
    <section class="cx-card"><div class="cx-metrics"><div class="cx-metric"><strong>${Number(worker.expYears) || 0}<small>년</small></strong><span>업무 경력</span></div><div class="cx-metric"><strong>${trust ? trust.toFixed(1) : '신규'}</strong><span>${trust ? '신뢰도 / 5.0' : '첫 거래 준비 중'}</span></div><div class="cx-metric"><strong>${(worker.slots || []).length}<small>h</small></strong><span>등록 가능 시간</span></div></div><div class="cx-row"><span>최소 희망 시급</span><strong class="cx-amount">${won(worker.minHourly || 0)}</strong></div><p class="cx-muted cx-small">${Number(worker.minHours) || 1}시간 이상 · ${esc(mode)}</p></section>
    <section class="cx-card"><div class="cx-section-head"><h2>크리스마스 가능 시간</h2><span class="cx-chip">12/24–12/25</span></div>${slotsHtml(worker.slots)}<p class="cx-muted cx-small">표시된 시간 안에서 근무를 제안할 수 있어요.</p></section>
    <section class="cx-card"><h2>경력과 보유 자격</h2><p>${Number(worker.expYears) ? `${esc((worker.categories || []).join(' · ') || '관련 업무')} 경력 ${Number(worker.expYears)}년` : '새로운 근무 경험을 기다리고 있어요.'}</p>${worker.experience ? `<p class="cx-muted cx-break">${esc(worker.experience)}</p>` : ''}<div class="cx-chip-row">${worker.certs?.length ? worker.certs.map(cert => `<span class="cx-chip">${esc(cert)}</span>`).join('') : '<span class="cx-muted cx-small">등록된 자격이 없어요.</span>'}</div><p class="cx-muted cx-small">경력과 자격은 근무자가 직접 등록한 정보예요.</p></section>
    <section class="cx-stack"><h2>희망 근무 조건</h2><div class="cx-grouped-list"><div class="cx-row"><span>근무 방식</span><strong>${esc(mode)}</strong></div><div class="cx-row"><span>최소 근무 시간</span><strong>${Number(worker.minHours) || 1}시간</strong></div><div class="cx-row"><span>이동 가능 거리</span><strong>${Number(worker.radiusKm) || 0}km 이내</strong></div><div class="cx-row"><span>긴급 호출 시 도착</span><strong>${Number(worker.arriveMin) || 30}분 이내</strong></div></div></section>
    <section class="cx-notice">${trust ? `현재 신뢰도 ${trust.toFixed(1)} / 5.0 · 프로토타입 예시 데이터예요.` : '첫 거래가 완료되면 신뢰도가 쌓여요.'} 근무 제안 후 서로 조건을 확인해 주세요.</section>
    <div class="cx-actions"><button type="button" class="cx-btn" id="cx-send-offer">근무 제안 보내기 <span aria-hidden="true">→</span></button>${worker.mode === 'standby' || worker.mode === 'both' || own ? `<div class="cx-grouped-list">${worker.mode === 'standby' || worker.mode === 'both' ? '<button type="button" class="cx-list-action" id="cx-send-standby"><span>대기 계약 제안하기</span><span class="cx-chevron" aria-hidden="true">›</span></button>' : ''}${own ? '<button type="button" class="cx-list-action" id="cx-register-again"><span>근무 가능 시간 추가 등록</span><span class="cx-chevron" aria-hidden="true">›</span></button>' : ''}</div>` : ''}</div>`;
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
      const score = Math.round(Number(match.score) || 0);
      matchBox.innerHTML = `<span class="cx-pill ${score >= 80 ? 'cx-pill--up' : score >= 60 ? 'cx-pill--gold' : 'cx-pill--down'}">✨ 매칭 ${score}</span><span class="cx-match-copy"><span class="cx-small">‘${esc(baseRequest.shop)}’ 요청 기준${match.reasons?.[0] ? ` · ${esc(match.reasons[0])}` : ''}</span><span class="cx-muted cx-small">${esc(match.source || 'AI 추천(시뮬레이션)')}</span></span>`;
      matchBox.hidden = false;
    })
    .catch(error => console.warn('[s14] AI 매칭 점수 실패', error));
  page.querySelector('#cx-send-offer').onclick = () => nav('s15', { id: worker.id });
  const standbyButton = page.querySelector('#cx-send-standby');
  if (standbyButton) standbyButton.onclick = () => {
    const standby = state.standby?.find(item => item.workerId === worker.id);
    nav('s17', standby ? { id: standby.id, workerId: worker.id } : { workerId: worker.id });
  };
  const registerButton = page.querySelector('#cx-register-again');
  if (registerButton) registerButton.onclick = () => nav('s05');
}
