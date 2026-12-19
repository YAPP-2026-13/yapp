// S01 홈 (Claude) — 팀 피그마 프레임 34:40(대타 구해요) · 38:587(S01-B 일할 수 있어요)
// 시세 카드 → S25, 필터 칩 → S02, 긴급 띠 → S20, 대타 카드 → S03, 근무자 → S14, + 대타 등록 → S04
import { store, hourlyOf, totalOf, workHours, dealStage, applicantCount } from '../store.js';
import { h, won, nav, fmtLeft, maskName } from '../ui.js';

export const title = '홈';

const SORTS = [
  ['deadline', '마감 임박순', '마감 임박 대타'],
  ['total', '총보상순', '총보상 높은 대타'],
  ['hourly', '시급순', '시급 높은 대타'],
  ['distance', '가까운순', '가까운 대타'],
];
const TIME_LABEL = { morning: '12/25 오전', afternoon: '12/25 오후', evening: '12/25 저녁' };

export function filterRequests(list, f) {
  return list.filter((r) => {
    if (f.region && !`${r.region || ''} ${r.address || ''}`.includes(f.region)) return false;
    if (f.category && r.category !== f.category) return false;
    if (f.categories?.length && !f.categories.includes(r.category)) return false;
    const sh = Number(String(r.start).slice(0, 2));
    if (f.time === 'morning' && !(sh < 12)) return false;
    if (f.time === 'afternoon' && !(sh >= 12 && sh < 18)) return false;
    if (f.time === 'evening' && !(sh >= 18)) return false;
    if (f.minBase && r.basePay < f.minBase) return false;
    if (f.minExtra && r.extraPay < f.minExtra) return false;
    if (f.minTotal && totalOf(r) < f.minTotal) return false;
    if (f.urgentOnly && !r.urgent) return false;
    if (f.negotiableOnly && !r.negotiable) return false;
    if (f.extraOnly && !(Number(r.extraPay) > 0)) return false;
    if (f.noExpOnly && !/무관|좋음/.test(r.needExp || '')) return false;
    return true;
  });
}

export function activeFilterCount(f) {
  return Object.values(f || {}).filter((v) => (Array.isArray(v) ? v.length : v && v !== '0')).length;
}

const ICON = {
  filter: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/>',
  pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
};
function svg(name, size = 16) {
  return h('span', { class: 'svg-icon', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>` });
}

export default function render(root) {
  const st = store.get();
  const tab = st.ui.homeTab === 'workers' ? 'workers' : 'requests';
  const setUi = (patch) => store.set((s) => Object.assign(s.ui, patch));

  root.append(h('div', { class: 'seg-box', role: 'tablist' },
    [['requests', '대타 구해요'], ['workers', '일할 수 있어요']].map(([k, label]) =>
      h('button', { class: tab === k ? 'active' : '', role: 'tab', 'aria-selected': tab === k ? 'true' : 'false', onclick: () => setUi({ homeTab: k }) }, label)),
  ));

  if (tab === 'workers') renderWorkers(root, st);
  else renderRequests(root, st, setUi);
}

function renderRequests(root, st, setUi) {
  const open = st.requests.filter((r) => !['confirmed', 'working', 'done', 'settled', 'canceled', 'expired'].includes(dealStage(r, st)));
  const avg = open.length ? open.reduce((a, r) => a + totalOf(r), 0) / open.length : 0;
  // '지난 1시간' 대신 최근 등록 절반과 앞 절반의 평균 총보상 차이
  const byTime = [...st.requests].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const half = Math.floor(byTime.length / 2) || 1;
  const mean = (xs) => (xs.length ? xs.reduce((a, r) => a + totalOf(r), 0) / xs.length : 0);
  const change = mean(byTime.slice(0, half)) ? Math.round(((mean(byTime.slice(half)) - mean(byTime.slice(0, half))) / mean(byTime.slice(0, half))) * 100) : 0;

  const f = st.ui.filters || {};
  const sort = SORTS.some(([k]) => k === st.ui.sort) ? st.ui.sort : 'deadline';
  const sortInfo = SORTS.find(([k]) => k === sort);
  const sorters = {
    total: (a, b) => totalOf(b) - totalOf(a),
    hourly: (a, b) => hourlyOf(b) - hourlyOf(a),
    deadline: (a, b) => String(a.deadline).localeCompare(String(b.deadline)),
    distance: (a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99),
  };
  const list = [...filterRequests(open, f)].sort(sorters[sort]);
  const fc = activeFilterCount(f);
  const em = st.emergencies.find((e) => e.status === 'open') || st.emergencies[0];

  root.append(
    // 12/25 대타 시세 카드 (누르면 S25 시세판)
    h('button', { class: 'card card-link', style: 'margin-top:20px', onclick: () => nav('s25') },
      h('div', { class: 'row gap-sm' }, h('span', { class: 'card-title' }, '12/25 대타 시세'), h('span', { class: 'chip' }, '실시간')),
      h('div', { class: 'small muted mt-sm' }, `평균 총보상 ${won(avg)} · 최근 등록 ${change >= 0 ? '▲' : '▼'}${Math.abs(change)}%`),
      chartBox(byTime.map((r) => totalOf(r)), byTime.filter((r) => ['confirmed', 'working', 'done', 'settled'].includes(dealStage(r, st))).map((r) => totalOf(r))),
    ),
    // 필터 줄
    h('div', { class: 'seg', style: 'margin-top:20px;align-items:center' },
      h('button', { class: 'seg-icon', 'aria-label': `필터${fc ? ` ${fc}개 적용` : ''}`, onclick: () => nav('s02') }, svg('filter', 22), fc ? h('span', { class: 'dot' }) : null),
      h('button', { class: `seg-btn${f.region ? ' active' : ''}`, onclick: () => nav('s02') }, f.region || '지역 전체'),
      h('button', { class: `seg-btn${f.time ? ' active' : ''}`, onclick: () => nav('s02') }, TIME_LABEL[f.time] || '12/25 종일'),
      h('button', { class: `seg-btn${f.categories?.length ? ' active' : ''}`, onclick: () => nav('s02') }, f.categories?.length ? `${f.categories[0]}${f.categories.length > 1 ? ` 외 ${f.categories.length - 1}` : ''}` : '업종 전체'),
      h('button', { class: 'seg-btn', title: '누르면 정렬이 바뀌어요', onclick: () => setUi({ sort: SORTS[(SORTS.findIndex(([k]) => k === sort) + 1) % SORTS.length][0] }) }, sortInfo[1]),
    ),
    em ? h('button', { class: 'urgent-bar', style: 'margin-top:16px', onclick: () => nav('s20', { id: em.id }) },
      h('span', { class: 'chip chip-dark' }, '긴급'),
      h('span', { class: 'grow' }, `지금 ${workHours(String(em.start).slice(11, 16), String(em.end).slice(11, 16))}시간 근무 가능한 분을 찾고 있어요`),
    ) : h('span'),
    h('div', { class: 'section-title' }, sortInfo[2], h('button', { class: 'more', onclick: () => { setUi({ filters: {} }); } }, fc ? '필터 해제' : '전체보기')),
  );

  if (!list.length) {
    root.append(h('div', { class: 'empty' }, '조건에 맞는 대타가 없어요.', h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s02') }, '필터 바꾸기'))));
  } else {
    root.append(h('div', { class: 'list' }, list.map((r) => requestCard(r, st))));
  }
  root.append(h('button', { class: 'fab', onclick: () => nav('s04') }, '+ 대타 등록'), h('div', { class: 'clear' }));
}

// 시세 그래프 자리: 제안가(점선 없는 선)와 거래가(굵은 점) 구분
function chartBox(offers, deals) {
  const box = h('div', { class: 'placeholder', style: 'margin-top:12px;min-height:84px;padding:10px 12px;flex-direction:column;align-items:stretch;gap:4px' });
  if (offers.length < 2) { box.textContent = '시세 그래프 (거래가 · 제안가 구분)'; return box; }
  const all = [...offers, ...deals];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const y = (v) => 34 - ((v - min) / (max - min || 1)) * 30;
  const pts = offers.map((v, i) => `${(i / (offers.length - 1)) * 100},${y(v)}`).join(' ');
  const dots = deals.map((v, i) => `<circle cx="${((i + 1) / (deals.length + 1)) * 100}" cy="${y(v)}" r="2.2" fill="var(--text)"/>`).join('');
  box.innerHTML = `<svg viewBox="0 0 100 38" preserveAspectRatio="none" style="width:100%;height:48px" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--muted)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${dots}</svg>`;
  box.append(h('div', { class: 'tiny', style: 'color:var(--faint);text-align:left' }, '선: 제안가(총보상) · 점: 거래가(확정)'));
  return box;
}

// 피그마 WF/Shift Card
export function requestCard(r, st) {
  const apps = applicantCount(r, st); // 서버 모드는 비공개 입찰이라 서버가 센 수(applicantCount)를 쓴다
  const mine = r.requesterId === st.me.id;
  const left = fmtLeft(r.deadline);
  const brk = Number(r.breakMin) || 0;
  return h('button', { class: `card card-link${mine ? ' card-accent' : ''}`, onclick: () => nav('s03', { id: r.id }) },
    h('div', { class: 'row between gap' },
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, r.category),
        r.negotiable ? h('span', { class: 'chip chip-line' }, '협상 가능') : h('span', { class: 'chip chip-line' }, '조건 고정'),
        r.urgent ? h('span', { class: 'chip chip-dark' }, '급구') : null,
        mine ? h('span', { class: 'chip chip-dark' }, '내 요청') : null,
      ),
      h('span', { class: 'small faint', style: 'white-space:nowrap' }, left === '마감' ? '마감' : `마감 ${left} 전`),
    ),
    h('div', { class: 'card-title', style: 'margin-top:12px' }, r.shop),
    h('div', { class: 'row gap-sm small', style: 'color:var(--neutral);margin-top:8px' }, svg('clock'), `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 휴게 ${brk >= 60 ? `${brk / 60}시간` : `${brk}분`}`),
    h('div', { class: 'row gap-sm small', style: 'color:var(--neutral);margin-top:2px' }, svg('pin'), `${r.region || '-'} · ${r.distanceKm ?? '-'}km`),
    h('div', { class: 'pay-strip' },
      h('div', null, h('div', { class: 'stat-label' }, '기본 급여'), h('div', { class: 'num' }, Number(r.basePay).toLocaleString('ko-KR'))),
      h('div', null, h('div', { class: 'stat-label' }, '추가 보상'), h('div', { class: 'num' }, `+${Number(r.extraPay).toLocaleString('ko-KR')}`)),
      h('div', null, h('div', { class: 'stat-label' }, '총보상'), h('div', { class: 'num strong' }, won(totalOf(r)))),
    ),
    h('div', { class: 'row between small', style: 'margin-top:12px' },
      h('span', { class: 'muted' }, `지원자 ${apps}명`),
      h('span', { class: 'strong' }, `비공개 입찰${r.negotiable ? ' · 협상 가능' : ''}`),
    ),
  );
}

// S01-B 일할 수 있어요: 근무 가능 인력
function renderWorkers(root, st) {
  const list = st.workers.filter((w) => w.public).sort((a, b) => (b.minHourly || 0) - (a.minHourly || 0));
  const hours = (w) => {
    const hs = (w.slots || []).map((s) => Number(String(s).slice(11, 13))).filter((n) => !Number.isNaN(n));
    if (!hs.length) return '시간 협의';
    if (hs.length >= 12) return '종일';
    return `${Math.min(...hs)}–${(Math.max(...hs) + 1) % 24 || 24}시`;
  };
  const kind = (w) => (w.mode === 'standby' ? '대기 가능' : w.mode === 'both' && Number(w.arriveMin) > 0 ? `긴급 ${w.arriveMin}분` : '일반');
  const pay = (w) => (w.payType === 'total' && Number(w.minTotal) > 0 ? `총 ${Number(w.minTotal).toLocaleString('ko-KR')}~` : `시급 ${Number(w.minHourly || 0).toLocaleString('ko-KR')}~`);
  root.append(
    h('div', { class: 'seg', style: 'margin-top:20px;align-items:center' },
      h('button', { class: 'seg-icon', 'aria-label': '필터', onclick: () => nav('s02') }, svg('filter', 22)),
      h('button', { class: 'seg-btn active' }, `${st.me.region || '내 주변'} ${st.me.radiusKm || 3}km`),
      h('button', { class: 'seg-btn' }, '12/25 오후'),
      h('button', { class: 'seg-btn' }, '카페'),
      h('button', { class: 'seg-btn' }, '긴급 가능'),
    ),
    h('div', { class: 'section-title' }, `12/25 근무 가능한 사람 ${list.length}명`, h('span', { class: 'more' }, '희망 시급순')),
    h('div', null, list.map((w) =>
      h('button', { class: 'person', onclick: () => nav('s14', { id: w.id }) },
        h('span', { class: 'avatar', 'aria-hidden': 'true' }),
        h('div', { class: 'p-main' }, h('div', { class: 'p-name' }, maskName(w.name)), h('div', { class: 'p-sub' }, `${hours(w)} · ${w.region || '-'} ${w.radiusKm ?? '-'}km · ${(w.categories || []).join('·')}`)),
        h('div', { class: 'p-right' }, h('div', { class: 'p-amt' }, pay(w)), h('div', { class: 'p-state' }, kind(w))),
      ),
    )),
    h('div', { class: 'card', style: 'margin-top:20px' },
      h('div', { class: 'strong' }, '나도 크리스마스에 일할 수 있어요'),
      h('div', { class: 'small muted mt-sm' }, '가능 시간을 등록하면 사장님과 알바생이 먼저 제안해요.'),
      h('button', { class: 'btn btn-block', style: 'margin-top:14px', onclick: () => nav('s05') }, '근무 가능 시간 등록'),
    ),
  );
}
