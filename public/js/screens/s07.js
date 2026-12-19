// S07 지원자 목록 · A04 지원자 리스팅 (Claude) — 팀 피그마 프레임 36:379
// 금액은 store.extraOf(지원서) 하나만 쓴다 (QA #4: 역제안은 근무자가 받아들이기 전까지 금액에 안 들어감).
import { store, workerOf, dealStage, nowIso, extraOf, negotiationOf, server } from '../store.js';
import { h, won, nav, toast, loadAi, fmtDateTime, fmtLeft, fmtExp, avatar, maskName } from '../ui.js';

export const title = '지원자 목록';

// 승인 상태 배지 (S08·S11도 쓴다)
export function approvalChip(v) {
  if (v === true) return h('span', { class: 'chip chip-dark' }, '사장님 승인');
  if (v === false) return h('span', { class: 'chip chip-dim' }, '미승인');
  return h('span', { class: 'chip chip-line' }, '승인 대기');
}

// '카페 2년 · 바리스타 2급 · 신뢰도 4.8'
export function workerLine(w) {
  return [`${(w.categories || [])[0] || '경력'} ${fmtExp(w.expYears)}`, (w.certs || [])[0], w.trust ? `신뢰도 ${w.trust}` : '신규'].filter(Boolean).join(' · ');
}

// 지원서 한 장의 협상 상태 한 줄
export function negotiationLine(a) {
  const hist = negotiationOf(a);
  const offers = hist.filter((x) => x.kind === 'offer' || x.kind === 'counter').length;
  if (a.declined) return '거절한 지원자';
  if (a.agreedExtra != null) return `보상 합의 · 제안 ${offers}회`;
  if (a.counterExtra != null) return `보상 협상 중 · 제안 ${offers}회 · 근무자 응답 대기`;
  if (offers > 1) return `보상 협상 중 · 제안 ${offers}회 · 내 응답 대기`;
  return `${fmtDateTime(a.createdAt) || '-'} 지원${a.ownerApproved === true ? ' · 사장님 승인 완료' : ''}`;
}

const SORTS = [
  ['extraAsc', '추가 보상 낮은 순'],
  ['exp', '경력 많은 순'],
  ['recent', '최근 지원 순'],
  ['trust', '신뢰도 높은 순'],
];
let sortKey = 'extraAsc';
const matchCache = new Map(); // 지원서 id → matchScore 결과

// AI 매칭 점수 (ai.js 없으면 빈 칸)
function matchSlot(r, a, w) {
  const slot = h('span', { class: 'tiny muted' });
  const fill = (m) => { slot.textContent = ` · AI 매칭 ${m.score}`; };
  const key = `${a.id}:${extraOf(a)}`;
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
    extraAsc: (x, y) => extraOf(x.a) - extraOf(y.a),
    exp: (x, y) => (y.w.expYears || 0) - (x.w.expYears || 0),
    recent: (x, y) => String(y.a.createdAt || '').localeCompare(String(x.a.createdAt || '')),
    trust: (x, y) => (y.w.trust || 0) - (x.w.trust || 0),
  };
  apps.sort(sorters[sortKey] || sorters.extraAsc);
  const approved = apps.filter((x) => x.a.ownerApproved === true).length;
  const pending = apps.filter((x) => x.a.ownerApproved == null).length;
  const stage = dealStage(r, st);
  const left = fmtLeft(r.deadline);
  const open = !['confirmed', 'working', 'done', 'settled', 'canceled', 'expired'].includes(stage);

  root.append(
    h('div', { class: 'chips' },
      h('span', { class: 'chip chip-dark' }, open ? (left === '마감' ? '경매 마감' : '경매 진행 중') : '낙찰'),
      left && left !== '마감' ? h('span', { class: 'chip' }, `마감 ${left} 전`) : null,
    ),
    h('div', { class: 'card-title mt-sm' }, `${r.shop} · ${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end}`),
    h('div', { class: 'small muted mt-sm' }, `기본 급여 ${won(r.basePay).replace('원', '')} · ${store.role === 'owner' ? '추가 보상 비공개' : `최초 추가 보상 +${won(r.extraPay).replace('원', '')}`} · ${r.negotiable ? '협상 가능' : '조건 고정'} · 마감 ${fmtDateTime(r.deadline)}`),
    h('div', { class: 'stat-grid', style: 'margin-top:16px' },
      h('div', { class: 'stat-box' }, h('span', { class: 'num' }, apps.length), h('span', { class: 'stat-label' }, '지원')),
      h('div', { class: 'stat-box' }, h('span', { class: 'num' }, pending), h('span', { class: 'stat-label' }, '승인 대기')),
      h('div', { class: 'stat-box' }, h('span', { class: 'num' }, approved), h('span', { class: 'stat-label' }, '사장님 승인')),
    ),
  );

  if (!apps.length) {
    root.append(
      h('div', { class: 'empty mt' }, '아직 지원자가 없어요.',
        h('div', { class: 'mt' }, h('button', { class: 'btn btn-demo btn-sm', onclick: () => addDemoApplicants(r) }, '데모: 지원자 3명 불러오기'))),
    );
  } else {
    root.append(
      h('div', { class: 'seg', style: 'margin:16px 0 12px' }, SORTS.map(([k, label]) => h('button', { class: `seg-btn${sortKey === k ? ' active' : ''}`, onclick: () => { sortKey = k; store.set(() => {}); } }, label))),
      h('div', { class: 'list' }, apps.map(({ a, w }) => bidCard(r, a, w))),
      h('p', { class: 'small muted', style: 'margin:16px 0 0' }, '제안 금액은 나에게만 보여요. 지원자끼리는 서로의 제안과 개인정보를 볼 수 없어요. 최저가 지원자를 자동으로 추천하거나 확정하지 않아요.'),
    );
  }

  root.append(
    h('div', { class: 'cta-bar' },
      h('div', { class: 'cta-note' }, '사장님이 승인한 지원자 중에서 최종 선택할 수 있어요'),
      h('button', { class: 'btn btn-primary btn-block btn-lg', onclick: () => nav('s09', { id: r.id }) }, '사장님께 승인 요청하기'),
    ),
  );
}

// 피그마 WF/Bid Card
function bidCard(r, a, w) {
  const ok = a.ownerApproved === true && !a.declined;
  return h('div', { class: `card${a.selected ? ' card-accent' : ''}${a.declined ? ' card-dim' : ''}` },
    h('div', { class: 'row gap' },
      avatar(),
      h('div', { class: 'grow' },
        h('div', { class: 'strong' }, maskName(w.name)),
        h('div', { class: 'small muted', style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, workerLine(w), matchSlot(r, a, w)),
      ),
      a.selected ? h('span', { class: 'chip chip-dark' }, '최종 선택') : approvalChip(a.ownerApproved),
    ),
    h('div', { class: 'ask-strip' }, h('span', { class: 'stat-label' }, '희망 추가 보상'), h('span', { class: 'num' }, store.role === 'owner' ? '비공개' : `+${won(extraOf(a))}`)),
    h('div', { class: 'small', style: 'margin:10px 0 12px' }, negotiationLine(a)),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn', onclick: () => nav('s08', { id: a.id }) }, '보상 협상'),
      ok
        ? h('button', { class: 'btn btn-primary', onclick: () => nav('s11', { id: r.id, pick: a.id }) }, '선택하기')
        : h('button', { class: 'btn', disabled: true }, '승인 후 선택'),
    ),
  );
}

// 데모 지원 금액을 서버 검사(server/flow.js checkExtraAmount)에 맞춘다:
// 처음 추가 보상 그대로는 언제나 받고, 그 밖에는 0원 이상 · 1,000원 단위 · 상한(maxExtra, 없으면 기본 급여) 이하.
function demoExtra(r, want) {
  const first = Number(r.extraPay) || 0;
  if (!r.negotiable || Number(want) === first) return first;
  const cap = r.maxExtra != null && r.maxExtra !== '' ? Number(r.maxExtra) : Number(r.basePay) || 0;
  return Math.max(0, Math.floor(Math.min(Number(want) || 0, cap) / 1000) * 1000);
}

function addDemoApplicants(r) {
  const picks = [['w1', 30000, '연말 경험 많아요. 바로 가능합니다.'], ['w5', r.extraPay, '처음 조건 그대로 좋아요!'], ['w6', (Number(r.extraPay) || 0) + 10000, '경력 2년, 마감까지 책임질게요.']]
    .map(([workerId, want, message]) => [workerId, demoExtra(r, want), message]);
  if (server.on) {
    // 서버 모드: 데모 근무자 이름표로 실제 지원을 넣는다
    server.run(async (a) => {
      for (const [workerId, extra, message] of picks) {
        await a.as(workerId).requests.apply(r.id, { workerId, proposedExtra: extra, message });
      }
    }, (m) => toast(m, 'error')).then((ok) => ok && toast('지원자 3명이 도착했어요', 'success'));
    return;
  }
  store.set((s) => {
    picks.forEach(([workerId, extra, message]) => {
      s.applications.push({ id: store.uid('a'), requestId: r.id, workerId, proposedExtra: extra, message, ownerApproved: null, selected: false, agreed: false, createdAt: nowIso() });
    });
    store.notify(s.me.id, `새로운 대타 지원자가 있어요. (${r.shop})`, s);
  });
  toast('지원자 3명이 도착했어요', 'success');
}
