// S01 홈: 대타 목록 · 근무 가능 인력 · 긴급 요청, 정렬 (Claude)
import { store, hourlyOf, totalOf, workHours, dealStage, stageLabel, myWorkerIds } from '../store.js';
import { h, won, nav, fmtDateTime, loadAi } from '../ui.js';

export const title = '홈';

const SORTS = [
  ['total', '높은 총보상순'],
  ['hourly', '시급순'],
  ['deadline', '마감 임박순'],
  ['distance', '가까운순'],
];

export function filterRequests(list, f) {
  return list.filter((r) => {
    if (f.region && r.region !== f.region) return false;
    if (f.category && r.category !== f.category) return false;
    const sh = Number(String(r.start).slice(0, 2));
    if (f.time === 'morning' && !(sh < 12)) return false;
    if (f.time === 'afternoon' && !(sh >= 12 && sh < 18)) return false;
    if (f.time === 'evening' && !(sh >= 18)) return false;
    if (f.minBase && r.basePay < f.minBase) return false;
    if (f.minExtra && r.extraPay < f.minExtra) return false;
    if (f.minTotal && totalOf(r) < f.minTotal) return false;
    if (f.urgentOnly && !r.urgent) return false;
    if (f.negotiableOnly && !r.negotiable) return false;
    if (f.noExpOnly && !/무관|좋음/.test(r.needExp || '')) return false;
    return true;
  });
}

export function activeFilterCount(f) {
  return Object.values(f || {}).filter((v) => v && v !== '0').length;
}

export default function render(root) {
  const st = store.get();
  const ui = st.ui;
  const tab = ui.homeTab || 'requests';
  const setUi = (patch) => store.set((s) => Object.assign(s.ui, patch));

  const open = st.requests.filter((r) => !['confirmed', 'working', 'done', 'settled', 'canceled', 'expired'].includes(dealStage(r, st)));
  const avgTotal = open.length ? open.reduce((a, r) => a + totalOf(r), 0) / open.length : 0;
  const maxExtra = Math.max(0, ...open.map((r) => Number(r.extraPay) || 0));

  // 내 크리스마스 수익: 내가 지원해 승인·선택된 건과 수락한 제안의 총보상 합
  const mine = myWorkerIds(st);
  const myApps = st.applications.filter((a) => mine.includes(a.workerId) && a.ownerApproved !== false);
  const earn = myApps.reduce((sum, a) => {
    const r = st.requests.find((x) => x.id === a.requestId);
    return r ? sum + totalOf(r, a.counterExtra ?? a.proposedExtra) : sum;
  }, 0) + st.offers.filter((o) => mine.includes(o.workerId) && o.status === 'accepted').reduce((s, o) => s + (Number(o.pay) || 0), 0);
  const premium = open.length ? open.reduce((s, r) => s + (Number(r.extraPay) || 0) / (Number(r.basePay) || 1), 0) / open.length : 0;
  const demand = open.length + st.emergencies.length;
  const supply = st.workers.filter((w) => w.public).length || 1;
  const index = Math.min(100, Math.round((demand / (demand + supply)) * 100));

  const series = [...st.requests].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))).map((r) => totalOf(r));

  root.append(
    h('div', { class: 'hero orn', dataset: { orn: '🎄' } },
      h('div', { class: 'hero-label' }, '내 크리스마스 수익 (예상)', h('span', { class: 'pill pill-up' }, `+${Math.round(premium * 100)}%`)),
      h('div', { class: 'hero-amount' }, Math.round(earn).toLocaleString('ko-KR'), h('small', null, '원')),
      h('div', { class: 'small muted' }, `진행 ${myApps.length}건 · 평소 대비 크리스마스 추가 보상 평균 +${Math.round(premium * 100)}%`),
      h('div', { class: 'btn-row mt' },
        h('button', { class: 'btn btn-sm', onclick: () => nav('s13', { tab: 'applied' }) }, '내 거래'),
        h('button', { class: 'btn btn-sm btn-primary', onclick: () => nav('s04') }, '대타 요청'),
      ),
    ),
    h('div', { class: 'icon-row' },
      [['📈', '시세판', 's25'], ['🎁', '대타 등록', 's04'], ['🕒', '가능 시간', 's05'], ['🚨', '긴급', 's19'], ['⏳', '대기', 's16']].map(([ic, label, scr]) =>
        h('button', { class: 'icon-circle', onclick: () => nav(scr) }, h('span', null, ic), h('span', null, label))),
    ),
    h('div', { class: 'widgets' },
      h('button', { class: 'widget card-link orn', dataset: { orn: '⭐' }, onclick: () => nav('s25') },
        h('div', { class: 'widget-title' }, '평균 총보상'),
        h('div', { class: 'widget-value' }, won(avgTotal)),
        sparkline(series),
        h('div', null, h('span', { class: 'pill pill-up' }, `최고 추가 ${won(maxExtra)}`)),
      ),
      h('div', { class: 'widget orn', dataset: { orn: '🔔' } },
        h('div', { class: 'widget-title' }, '크리스마스 일손 지수'),
        gauge(index),
        h('div', { class: 'tiny faint', style: 'text-align:center' }, `구인 ${demand} · 가능 인력 ${supply} · ${index >= 50 ? '일손 부족' : '여유'}`),
      ),
      aiComment(open),
    ),
    h('div', { class: 'tabs-line' },
      [['requests', `대타 목록 ${open.length}`], ['workers', `근무 가능 인력 ${st.workers.filter((w) => w.public).length}`], ['emergencies', `긴급 요청 ${st.emergencies.length}`]].map(([k, label]) =>
        h('button', { class: tab === k ? 'active' : '', onclick: () => setUi({ homeTab: k }) }, label),
      ),
    ),
  );

  if (tab === 'requests') renderRequests(root, st, open, setUi);
  else if (tab === 'workers') renderWorkers(root, st);
  else renderEmergencies(root, st);

  const role = store.role;
  const cta = role === 'worker' ? ['근무 가능 시간 등록', 's05'] : role === 'owner' ? ['긴급 요청 올리기', 's19'] : ['+ 대타 요청 올리기', 's04'];
  root.append(h('div', { class: 'bottom-cta' }, h('button', { class: 'btn btn-primary btn-block', onclick: () => nav(cta[1]) }, cta[0])));
}

function renderRequests(root, st, open, setUi) {
  const f = st.ui.filters || {};
  const sort = st.ui.sort || 'total';
  let list = filterRequests(open, f);
  const sorters = {
    total: (a, b) => totalOf(b) - totalOf(a),
    hourly: (a, b) => hourlyOf(b) - hourlyOf(a),
    deadline: (a, b) => String(a.deadline).localeCompare(String(b.deadline)),
    distance: (a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99),
  };
  list = [...list].sort(sorters[sort] || sorters.total);
  const fc = activeFilterCount(f);

  root.append(
    h('div', { class: 'row gap-sm mb' },
      h('button', { class: `seg-btn${fc ? ' active' : ''}`, onclick: () => nav('s02') }, `⚙ 필터${fc ? ` ${fc}` : ''}`),
      h('div', { class: 'seg grow' }, SORTS.map(([k, label]) => h('button', { class: `seg-btn${sort === k ? ' active' : ''}`, onclick: () => setUi({ sort: k }) }, label))),
    ),
  );
  if (!list.length) {
    root.append(h('div', { class: 'empty' }, '조건에 맞는 대타가 없어요.', h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s02') }, '필터 바꾸기'))));
    return;
  }
  root.append(h('div', { class: 'list' }, list.map((r) => requestCard(r, st))));
}

export function requestCard(r, st) {
  const apps = st.applications.filter((a) => a.requestId === r.id).length;
  const mine = r.requesterId === st.me.id;
  return h('button', { class: `card card-link${mine ? ' card-accent' : ''}`, onclick: () => nav('s03', { id: r.id }) },
    h('div', { class: 'row between' },
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, r.category),
        r.urgent ? h('span', { class: 'chip chip-red' }, '급구') : null,
        r.negotiable ? h('span', { class: 'chip chip-green' }, '협상 가능') : h('span', { class: 'chip chip-gray' }, '조건 고정'),
        mine ? h('span', { class: 'chip chip-yellow' }, `내 요청 · ${stageLabel(dealStage(r, st))}`) : null,
      ),
      h('span', { class: 'tiny faint' }, `${r.distanceKm ?? '-'}km`),
    ),
    h('div', { class: 'card-title mt-sm' }, r.shop),
    h('div', { class: 'card-sub' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · ${workHours(r.start, r.end, r.breakMin)}시간 · ${r.region || ''}`),
    h('div', { class: 'row between mt' },
      h('div', { class: 'small muted' }, `기본 ${won(r.basePay)} + 추가 `, h('span', { class: 'red' }, won(r.extraPay))),
      h('div', { class: 'row gap-sm' }, h('span', { class: 'num num-lg' }, won(totalOf(r))), h('span', { class: 'pill pill-up' }, `+${Math.round(((Number(r.extraPay) || 0) / (Number(r.basePay) || 1)) * 100)}%`)),
    ),
    h('div', { class: 'row between tiny faint mt-sm' }, h('span', null, `지원 ${apps}명 · 시급 ${won(hourlyOf(r))}`), h('span', null, `마감 ${fmtDateTime(r.deadline)}`)),
  );
}

function renderWorkers(root, st) {
  const list = st.workers.filter((w) => w.public).sort((a, b) => (b.trust || 0) - (a.trust || 0));
  root.append(h('div', { class: 'list' }, list.map((w) =>
    h('button', { class: 'card card-link', onclick: () => nav('s14', { id: w.id }) },
      h('div', { class: 'row between' },
        h('div', { class: 'card-title' }, w.name),
        h('span', { class: 'chip chip-green' }, `★ ${w.trust ?? '-'}`),
      ),
      h('div', { class: 'card-sub' }, `${w.region || '-'} · ${w.radiusKm ?? '-'}km · 경력 ${w.expYears ?? 0}년`),
      h('div', { class: 'chips mt-sm' },
        (w.categories || []).map((c) => h('span', { class: 'chip' }, c)),
        h('span', { class: 'chip chip-yellow' }, { normal: '일반', standby: '대기', both: '일반·대기' }[w.mode] || w.mode || '일반'),
      ),
      h('div', { class: 'row between mt small' },
        h('span', { class: 'muted' }, `가능 ${(w.slots || []).length}시간 · 최소 ${w.minHours ?? 1}시간`),
        h('span', { class: 'num' }, `희망 시급 ${won(w.minHourly)}`),
      ),
    ),
  )));
}

function renderEmergencies(root, st) {
  if (!st.emergencies.length) {
    root.append(h('div', { class: 'empty' }, '지금 긴급 요청이 없어요.'));
    return;
  }
  root.append(h('div', { class: 'list' }, st.emergencies.map((e) =>
    h('button', { class: 'card card-link card-accent', onclick: () => nav('s20', { id: e.id }) },
      h('div', { class: 'row between' }, h('span', { class: 'chip chip-red' }, '🚨 긴급'), h('span', { class: 'tiny faint' }, `응답 ${e.respondMin ?? '-'}분 안`)),
      h('div', { class: 'card-title mt-sm' }, e.shop),
      h('div', { class: 'card-sub' }, `${e.task || ''} · ${fmtDateTime(e.start)}–${String(e.end || '').slice(11, 16)} · ${e.arriveMin ?? '-'}분 안 도착`),
      h('div', { class: 'row between mt' },
        h('div', { class: 'small muted' }, `기본 ${won(e.basePay)} + 긴급 `, h('span', { class: 'red' }, won(e.urgentExtra))),
        h('div', { class: 'num num-lg' }, won((Number(e.basePay) || 0) + (Number(e.urgentExtra) || 0))),
      ),
    ),
  )));
}

// 작은 선 그래프 (인라인 SVG)
function sparkline(values) {
  const box = h('span');
  if (values.length < 2) return box;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 26}`).join(' ');
  box.innerHTML = `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--green)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  return box;
}

// 반원 게이지 0~100 (인라인 SVG)
function gauge(value) {
  const box = h('span');
  const color = value >= 70 ? 'var(--red)' : value >= 50 ? 'var(--gold)' : 'var(--green)';
  box.innerHTML = `<svg class="gauge" viewBox="0 0 100 60" aria-label="일손 지수 ${value}">
    <path d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke="var(--card-2)" stroke-width="9" stroke-linecap="round" pathLength="100"/>
    <path d="M10 52 A40 40 0 0 1 90 52" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="${value} 100"/>
    <text x="50" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="var(--text)">${value}</text>
  </svg>`;
  return box;
}

// ✨ AI 시세 코멘트 위젯 (ai.js 없으면 숨김). 가장 높은 총보상 요청을 기준으로 적정 추가 보상을 말한다.
let commentCache = null;
function aiComment(open) {
  const top = [...open].sort((a, b) => totalOf(b) - totalOf(a))[0];
  const box = h('div', { class: 'widget orn', dataset: { orn: '✨' }, style: 'grid-column:1 / -1;min-height:0;display:none' });
  if (!top) return box;
  const key = `${top.id}:${top.extraPay}`;
  const fill = (r) => {
    box.style.display = '';
    box.innerHTML = '';
    box.append(
      h('div', { class: 'widget-title' }, '✨ AI 시세 코멘트'),
      h('div', { class: 'small mt-sm' }, `${top.shop} 같은 ${top.category} 근무는 추가 보상 `, h('b', { class: 'num' }, won(r.amount)), ` 정도가 적정해요 (${won(r.low)}~${won(r.high)}).`),
      h('div', { class: 'row between mt-sm' }, h('span', { class: 'tiny faint' }, `${r.reason} · ${r.source}`), h('span', { class: 'pill pill-up' }, `채움 ${r.fillChance}%`)),
    );
  };
  if (commentCache?.key === key) fill(commentCache.r);
  else loadAi().then((ai) => ai && ai.suggestExtra(top)).then((r) => { if (r) { commentCache = { key, r }; fill(r); } }).catch(() => {});
  return box;
}
