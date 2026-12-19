// S07 지원자 목록: 경력·추가 보상·총보상·승인 상태 비교 (Claude)
import { store, totalOf, workerOf, dealStage, stageLabel, nowIso } from '../store.js';
import { h, won, nav, toast, loadAi } from '../ui.js';

export const title = '지원자 목록';

export function approvalChip(v) {
  if (v === true) return h('span', { class: 'chip chip-green' }, '사업주 승인');
  if (v === false) return h('span', { class: 'chip chip-red' }, '거절');
  return h('span', { class: 'chip chip-gray' }, '승인 대기');
}

const SORTS = [
  ['total', '총보상 높은순'],
  ['exp', '경력순'],
  ['trust', '신뢰도순'],
  ['approval', '승인 먼저'],
];
let sortKey = 'total';
const matchCache = new Map(); // 지원서 id → matchScore 결과

// ✨ AI 매칭 점수 배지 (ai.js 없으면 빈 칸)
function matchSlot(r, a, w) {
  const slot = h('div', { class: 'row gap-sm mt-sm small' });
  const fill = (m) => {
    slot.innerHTML = '';
    const cls = m.score >= 80 ? 'pill-up' : m.score >= 60 ? 'pill-gold' : 'pill-down';
    slot.append(h('span', { class: `pill ${cls}` }, `✨ 매칭 ${m.score}`), h('span', { class: 'muted', style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, (m.reasons || [])[0] || m.source || ''));
  };
  const key = `${a.id}:${a.proposedExtra}`;
  if (matchCache.has(key)) fill(matchCache.get(key));
  else loadAi().then((ai) => ai && ai.matchScore(r, w)).then((m) => { if (m) { matchCache.set(key, m); fill(m); } }).catch(() => {});
  return slot;
}

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id')) || st.requests.find((x) => x.requesterId === st.me.id);
  if (!r) {
    root.append(h('div', { class: 'empty' }, '등록한 대타 요청이 없어요.', h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s04') }, '대타 등록하기'))));
    return;
  }
  const apps = st.applications.filter((a) => a.requestId === r.id).map((a) => ({ a, w: workerOf(a.workerId, st) }));
  const sorters = {
    total: (x, y) => (y.a.proposedExtra || 0) - (x.a.proposedExtra || 0),
    exp: (x, y) => (y.w.expYears || 0) - (x.w.expYears || 0),
    trust: (x, y) => (y.w.trust || 0) - (x.w.trust || 0),
    approval: (x, y) => rank(y.a.ownerApproved) - rank(x.a.ownerApproved),
  };
  apps.sort(sorters[sortKey]);
  const approved = apps.filter((x) => x.a.ownerApproved === true).length;
  const pending = apps.filter((x) => x.a.ownerApproved == null).length;

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('div', { class: 'card-title' }, r.shop), h('span', { class: 'chip chip-yellow' }, stageLabel(dealStage(r, st)))),
      h('div', { class: 'card-sub' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 기본 ${won(r.basePay)} · 최초 추가 ${won(r.extraPay)}`),
      h('div', { class: 'stat-grid mt' },
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '지원'), h('div', { class: 'num num-lg' }, apps.length)),
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '승인'), h('div', { class: 'num num-lg green' }, approved)),
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '대기'), h('div', { class: 'num num-lg' }, pending)),
      ),
    ),
  );

  if (!apps.length) {
    root.append(
      h('div', { class: 'empty mt' }, '아직 지원자가 없어요.',
        h('div', { class: 'mt' }, h('button', { class: 'btn btn-demo btn-sm', onclick: () => addDemoApplicants(r) }, '데모: 지원자 3명 불러오기'))),
    );
  } else {
    root.append(
      h('div', { class: 'seg mt mb' }, SORTS.map(([k, label]) => h('button', { class: `seg-btn${sortKey === k ? ' active' : ''}`, onclick: () => { sortKey = k; store.set(() => {}); } }, label))),
      h('div', { class: 'list' }, apps.map(({ a, w }) =>
        h('button', { class: `card card-link${a.selected ? ' card-accent' : ''}`, onclick: () => nav('s08', { id: a.id }) },
          h('div', { class: 'row between' },
            h('div', null, h('span', { class: 'card-title' }, w.name), h('span', { class: 'small muted' }, ` · ★ ${w.trust || '-'}`)),
            h('div', { class: 'chips' }, a.selected ? h('span', { class: 'chip chip-red' }, '최종 선택') : null, approvalChip(a.ownerApproved)),
          ),
          h('div', { class: 'stat-grid mt-sm' },
            h('div', null, h('div', { class: 'stat-label' }, '경력'), h('div', { class: 'num' }, `${w.expYears || 0}년`)),
            h('div', null, h('div', { class: 'stat-label' }, '추가 보상'), h('div', { class: 'num red' }, won(a.proposedExtra))),
            h('div', null, h('div', { class: 'stat-label' }, '총보상'), h('div', { class: 'num' }, won(totalOf(r, a.proposedExtra)))),
          ),
          matchSlot(r, a, w),
          a.message ? h('div', { class: 'small muted mt-sm' }, `“${a.message}”`) : null,
        ),
      )),
      h('div', { class: 'tiny faint mt-sm' }, '✨ 매칭 점수: AI 추천(시뮬레이션) · 업종·거리·시간·희망 시급·경력 기준'),
    );
  }

  root.append(
    h('div', { class: 'bottom-cta btn-row' },
      h('button', { class: 'btn', onclick: () => nav('s09', { id: r.id }) }, '사업주 승인 요청'),
      h('button', { class: 'btn btn-primary', onclick: () => nav('s11', { id: r.id }) }, `최종 선택${approved ? ` (${approved})` : ''}`),
    ),
  );
}

function rank(v) {
  return v === true ? 2 : v == null ? 1 : 0;
}

function addDemoApplicants(r) {
  const picks = [['w1', 30000, '연말 경험 많아요. 바로 가능합니다.'], ['w5', r.extraPay, '처음 조건 그대로 좋아요!'], ['w6', (Number(r.extraPay) || 0) + 10000, '경력 2년, 마감까지 책임질게요.']];
  store.set((s) => {
    picks.forEach(([workerId, extra, message]) => {
      s.applications.push({ id: store.uid('a'), requestId: r.id, workerId, proposedExtra: r.negotiable ? extra : r.extraPay, message, ownerApproved: null, selected: false, agreed: false, createdAt: nowIso() });
    });
    store.notify(s.me.id, `새로운 대타 지원자가 있어요. (${r.shop})`, s);
  });
  toast('지원자 3명이 도착했어요', 'success');
}
