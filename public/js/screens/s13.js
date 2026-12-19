// S13 내 거래: 등록한 대타 · 지원한 대타 · 받은 제안 · 확정 근무 · 대기 계약, PRD 7절 단계 표시 (Claude)
import { store, DEAL_STEPS, dealStage, stageLabel, totalOf, workerOf, myWorkerIds } from '../store.js';
import { h, won, nav, toast, fmtDateTime } from '../ui.js';

export const title = '내 거래';

const TABS = [
  ['registered', '등록한 대타'],
  ['applied', '지원한 대타'],
  ['offers', '받은 제안'],
  ['confirmed', '확정 근무'],
  ['standby', '대기 계약'],
];
const LATE = ['confirmed', 'working', 'done', 'settled'];

export default function render(root, params) {
  const st = store.get();
  const tab = params.get('tab') || (store.role === 'worker' ? 'applied' : 'registered');
  const focus = params.get('id');
  const mine = myWorkerIds(st);

  root.append(h('div', { class: 'seg mb' }, TABS.map(([k, label]) => h('button', { class: `seg-btn${tab === k ? ' active' : ''}`, onclick: () => nav('s13', { tab: k }) }, label))));

  if (tab === 'registered') {
    const list = st.requests.filter((r) => r.requesterId === st.me.id);
    if (!list.length) return root.append(empty('등록한 대타가 없어요.', '대타 등록', 's04'));
    root.append(h('div', { class: 'list' }, list.map((r) => dealCard(r, st, focus === r.id))));
  } else if (tab === 'applied') {
    const apps = st.applications.filter((a) => mine.includes(a.workerId));
    if (!apps.length) return root.append(empty('지원한 대타가 없어요.', '대타 찾기', 's01'));
    root.append(h('div', { class: 'list' }, apps.map((a) => appliedCard(a, st))));
  } else if (tab === 'offers') {
    const recv = st.offers.filter((o) => mine.includes(o.workerId));
    const sent = st.offers.filter((o) => o.fromId === st.me.id);
    root.append(h('div', { class: 'section-title' }, `받은 제안 ${recv.length}`));
    root.append(recv.length ? h('div', { class: 'list' }, recv.map((o) => offerCard(o, true, st))) : h('div', { class: 'empty' }, '받은 제안이 없어요. 근무 가능 시간을 공개하면 제안을 받을 수 있어요.'));
    root.append(h('div', { class: 'section-title' }, `보낸 제안 ${sent.length}`));
    root.append(sent.length ? h('div', { class: 'list' }, sent.map((o) => offerCard(o, false, st))) : h('div', { class: 'empty' }, '보낸 제안이 없어요.'));
  } else if (tab === 'confirmed') {
    const list = st.requests.filter((r) => LATE.includes(dealStage(r, st)) && (r.requesterId === st.me.id || st.applications.some((a) => a.requestId === r.id && a.selected && mine.includes(a.workerId))));
    if (!list.length) return root.append(empty('확정된 근무가 없어요.', '대타 찾기', 's01'));
    root.append(h('div', { class: 'list' }, list.map((r) => dealCard(r, st, true))));
  } else {
    const sb = st.standby.filter((s) => mine.includes(s.workerId));
    if (!sb.length) return root.append(empty('대기 계약이 없어요.', '대기 시간 등록', 's16'));
    root.append(h('div', { class: 'list' }, sb.map((s) => h('button', { class: 'card card-link', onclick: () => nav('s18', { id: s.id }) },
      h('div', { class: 'card-title' }, `${fmtDateTime(s.start)}–${String(s.end || '').slice(11, 16)} 대기`),
      h('div', { class: 'card-sub' }, `${s.region || ''} · 대기 ${won(s.standbyPay)} · 시급 ${won(s.hourly)} · ${s.status || ''}`),
    ))));
  }
}

function empty(text, btn, screen) {
  return h('div', { class: 'empty' }, text, h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav(screen) }, btn)));
}

function progress(stage) {
  const i = DEAL_STEPS.findIndex((s) => s.key === stage);
  const pct = i < 0 ? 0 : ((i + 1) / DEAL_STEPS.length) * 100;
  return h('div', { class: 'mt-sm' },
    h('div', { class: 'row between tiny' }, h('span', { class: 'muted' }, i < 0 ? '종료' : `${i + 1}/${DEAL_STEPS.length} 단계`), h('b', null, stageLabel(stage))),
    h('div', { class: 'progress mt-sm' }, h('span', { style: `width:${pct}%` })),
  );
}

function nextAction(r, stage) {
  switch (stage) {
    case 'recruiting':
    case 'applied': return ['지원자 보기', () => nav('s07', { id: r.id })];
    case 'pending_approval': return ['승인 링크', () => nav('s09', { id: r.id })];
    case 'approved': return ['최종 선택', () => nav('s11', { id: r.id })];
    case 'selected':
    case 'agreed_deposit': return ['동의·예치', () => nav('s12', { id: r.id })];
    case 'confirmed': return ['데모: 근무 시작', () => advance(r, 'working')];
    case 'working': return ['데모: 근무 완료', () => advance(r, 'done')];
    case 'done': return ['데모: 정산', () => advance(r, 'settled')];
    default: return null;
  }
}

function advance(r, status) {
  store.set((s) => {
    const x = s.requests.find((y) => y.id === r.id);
    x.status = status;
    const sel = s.applications.find((a) => a.requestId === r.id && a.selected);
    if (status === 'settled' && sel) store.notify(sel.workerId, `추가 보상이 지급됐어요. (${r.shop})`, s);
  });
  toast(`${r.shop}: ${stageLabel(status)}`);
}

function dealCard(r, st, open) {
  const stage = dealStage(r, st);
  const idx = DEAL_STEPS.findIndex((s) => s.key === stage);
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const sel = apps.find((a) => a.selected);
  const act = nextAction(r, stage);
  return h('div', { class: `card${open ? ' card-accent' : ''}` },
    h('div', { class: 'row between' }, h('span', { class: 'card-title' }, r.shop), h('span', { class: 'chip chip-yellow' }, stageLabel(stage))),
    h('div', { class: 'card-sub' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 지원 ${apps.length}명${sel ? ` · 선택 ${workerOf(sel.workerId, st).name}` : ''}`),
    progress(stage),
    h('details', { class: 'mt-sm', open },
      h('summary', { class: 'small muted', style: 'cursor:pointer' }, '전체 단계 보기 (PRD 7절)'),
      h('div', { class: 'steps mt-sm' }, DEAL_STEPS.map((s, i) =>
        h('div', { class: `step${i < idx ? ' done' : i === idx ? ' now' : ''}` }, h('span', { class: 'step-dot' }), h('span', { class: 'step-label' }, s.label)))),
    ),
    h('div', { class: 'btn-row mt' },
      h('button', { class: 'btn btn-sm', onclick: () => nav('s03', { id: r.id }) }, '상세'),
      act ? h('button', { class: `btn btn-sm ${act[0].startsWith('데모') ? 'btn-demo' : 'btn-primary'}`, onclick: act[1] }, act[0]) : null,
    ),
  );
}

function appliedCard(a, st) {
  const r = st.requests.find((x) => x.id === a.requestId);
  if (!r) return null;
  const label = a.selected ? (a.agreed ? '근무 확정' : '최종 선택됨 · 동의 필요') : a.ownerApproved === true ? '사업주 승인 · 선택 대기' : a.ownerApproved === false ? '거절됨' : '사업주 승인 대기';
  return h('div', { class: `card${a.selected ? ' card-accent' : ''}` },
    h('div', { class: 'row between' }, h('span', { class: 'card-title' }, r.shop), h('span', { class: `chip ${a.selected ? 'chip-red' : a.ownerApproved ? 'chip-green' : 'chip-gray'}` }, label)),
    h('div', { class: 'card-sub' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 내 제안 추가 ${won(a.proposedExtra)} · 총 ${won(totalOf(r, a.counterExtra ?? a.proposedExtra))}`),
    a.counterExtra != null ? h('div', { class: 'small green' }, `요청자 역제안: 추가 ${won(a.counterExtra)}`) : null,
    progress(dealStage(r, st)),
    h('div', { class: 'btn-row mt' },
      h('button', { class: 'btn btn-sm', onclick: () => nav('s03', { id: r.id }) }, '상세'),
      a.selected && !a.agreed ? h('button', { class: 'btn btn-sm btn-primary', onclick: () => { store.setRole('worker'); nav('s12', { id: r.id }); } }, '조건 확인·동의') : null,
      !a.selected ? h('button', { class: 'btn btn-sm', onclick: () => nav('s06', { id: r.id }) }, '제안 수정') : null,
    ),
  );
}

function offerCard(o, received, st) {
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('span', { class: 'card-title' }, received ? o.fromName || o.fromId : workerOf(o.workerId, st).name), h('span', { class: `chip ${o.status === 'accepted' ? 'chip-green' : o.status === 'declined' ? 'chip-red' : 'chip-gray'}` }, { pending: '응답 대기', accepted: '수락', declined: '거절' }[o.status] || o.status)),
    h('div', { class: 'card-sub' }, `${o.fromRole === 'owner' ? '사업주' : '요청자'} 제안 · ${o.hours ?? '-'}시간 · ${won(o.pay)}`),
    o.message ? h('div', { class: 'small muted' }, `“${o.message}”`) : null,
    received && o.status === 'pending'
      ? h('div', { class: 'btn-row mt' },
        h('button', { class: 'btn btn-sm', onclick: () => setOffer(o, 'declined') }, '거절'),
        h('button', { class: 'btn btn-sm btn-green', onclick: () => setOffer(o, 'accepted') }, '수락'))
      : null,
  );
}

function setOffer(o, status) {
  store.set((s) => {
    const x = s.offers.find((y) => y.id === o.id);
    if (x) x.status = status;
    if (o.fromId) store.notify(o.fromId, `근무 제안이 ${status === 'accepted' ? '수락' : '거절'}됐어요.`, s);
  });
  toast(status === 'accepted' ? '제안을 수락했어요' : '제안을 거절했어요');
}
