// S13 내 거래 (Claude) — 팀 피그마 프레임 38:675: 칩 탭, 카드(제목 + 검정 상태 배지, 10칸 막대, 다음 할 일), 최근 알림
import { store, DEAL_STEPS, dealStage, stageLabel, totalOf, workerOf, myWorkerIds, extraOf } from '../store.js';
import { h, won, nav, toast, fmtDateTime, maskName } from '../ui.js';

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

  const seg = h('div', { class: 'seg', style: 'margin-bottom:16px' }, TABS.map(([k, label]) => h('button', { class: `seg-btn${tab === k ? ' active' : ''}`, onclick: () => nav('s13', { tab: k }) }, label)));
  root.append(seg);
  // 뒤쪽 탭(확정 근무·대기 계약)이 골라져 있으면 탭 줄을 밀어 보이게 한다
  requestAnimationFrame(() => { const on = seg.querySelector('.active'); if (on) seg.scrollLeft = Math.max(0, on.offsetLeft - seg.offsetLeft - 16); });
  // 최근 알림은 목록 아래에 (탭 내용이 먼저 그려진 뒤 붙인다)
  const mark = root.lastChild; // 다른 화면으로 다시 그려졌으면 붙이지 않는다
  queueMicrotask(() => { if (mark && mark.isConnected) root.append(recentAlerts(st)); });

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
    // S22 정산 내역으로 가는 길 (확정 근무의 지급·예치 상태)
    root.append(h('button', { class: 'card card-link row between', style: 'width:100%;text-align:left;margin-bottom:12px', onclick: () => nav('s22') },
      h('div', null, h('div', { class: 'card-title' }, '정산 내역 보기'), h('div', { class: 'small muted mt-sm' }, '기본 급여 · 추가 보상 예치 · 대기 보상 지급 상태')),
      h('span', { class: 'muted', 'aria-hidden': 'true' }, '›')));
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

// 피그마: 10칸 막대 (PRD 7절 10단계). 끝난 거래(취소·만료)는 빈 막대.
function progress(stage) {
  const i = DEAL_STEPS.findIndex((s) => s.key === stage);
  return h('div', { class: 'bars', title: i < 0 ? stageLabel(stage) : `${i + 1}/${DEAL_STEPS.length} 단계 · ${stageLabel(stage)}` }, DEAL_STEPS.map((_, k) => h('span', { class: k <= i ? 'on' : '' })));
}

// 배지용 짧은 단계 이름 (피그마: 합의·예치 / 승인 대기 / 확정 / 취소됨)
const SHORT = { recruiting: '모집 중', applied: '지원 중', pending_approval: '승인 대기', approved: '승인 완료', selected: '최종 선택', agreed_deposit: '합의·예치', confirmed: '확정', working: '근무 중', done: '근무 완료', settled: '정산 완료', canceled: '취소됨', expired: '만료' };
function badge(stage) {
  return h('span', { class: `chip ${['canceled', 'expired'].includes(stage) ? 'chip-dim' : 'chip-dark'}` }, SHORT[stage] || stageLabel(stage));
}

// 다음 할 일 한 줄
function nextLine(r, stage, sel, st) {
  const name = sel ? maskName(workerOf(sel.workerId, st).name) : '';
  switch (stage) {
    case 'recruiting': return '지원자를 기다리고 있어요';
    case 'applied': return '지원자를 비교하고 보상을 협상하세요';
    case 'pending_approval': return '사장님 승인을 기다리고 있어요';
    case 'approved': return '승인된 지원자 중 최종 선택이 남았어요';
    case 'selected':
    case 'agreed_deposit': return `${name}님 선택 · 조건 합의와 예치가 남았어요`;
    case 'confirmed': return `근무 확정 · ${name}님`;
    case 'working': return '근무 중이에요';
    case 'done': return '근무 완료 · 정산을 기다려요';
    case 'settled': return '추가 보상이 지급됐어요';
    case 'canceled': return '요청자 취소 · 예치금 환불 완료';
    default: return stageLabel(stage);
  }
}

function recentAlerts(st) {
  const list = st.notifications.filter((n) => n.to === st.me.id).slice(0, 4);
  if (!list.length) return h('span');
  return h('div', null,
    h('div', { class: 'section-title', style: 'margin-top:28px' }, '최근 알림', h('button', { class: 'more', onclick: () => toast(`알림 ${list.length}개를 모두 봤어요`) }, '전체')),
    h('dl', { class: 'kv', style: 'grid-template-columns:72px 1fr' }, list.map((n) => [h('dt', null, ago(n.at)), h('dd', { style: 'font-weight:500' }, n.text)])),
  );
}
function ago(at) {
  const t = new Date(String(at || ''));
  if (Number.isNaN(t.getTime())) return '';
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  if (min < 1440) return `${Math.round(min / 60)}시간 전`;
  return `${Math.round(min / 1440)}일 전`;
}

function nextAction(r, stage) {
  switch (stage) {
    case 'recruiting':
    case 'applied': return ['지원자 보기', () => nav('s07', { id: r.id })];
    case 'pending_approval': return ['승인 결과 보기', () => nav('s09', { id: r.id })];
    case 'approved': return ['최종 선택하기', () => nav('s11', { id: r.id })];
    case 'selected':
    case 'agreed_deposit': return ['예치하고 확정하기', () => nav('s12', { id: r.id })];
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
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const sel = apps.find((a) => a.selected);
  const approved = apps.filter((a) => a.ownerApproved === true).length;
  const act = nextAction(r, stage);
  const ended = ['canceled', 'expired'].includes(stage);
  return h('div', { class: `card${open ? ' card-accent' : ''}${ended ? ' card-dim' : ''}` },
    h('div', { class: 'row between gap' }, h('button', { class: 'card-title', style: 'background:none;border:0;padding:0;text-align:left;color:inherit', onclick: () => nav('s07', { id: r.id }) }, r.shop), badge(stage)),
    h('div', { class: 'small muted mt-sm' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 지원자 ${apps.length}명 · 승인 ${approved}명`),
    progress(stage),
    h('div', { class: 'small' }, nextLine(r, stage, sel, st)),
    act ? h('button', { class: `btn btn-block mt ${act[0].startsWith('데모') ? 'btn-demo' : ''}`, onclick: act[1] }, act[0]) : null,
  );
}

function appliedCard(a, st) {
  const r = st.requests.find((x) => x.id === a.requestId);
  if (!r) return null;
  const stage = dealStage(r, st);
  // 근무 확정 = 내 동의 + 요청자 예치 (dealStage가 confirmed 이후)
  const confirmed = a.selected && a.agreed && DEAL_STEPS.findIndex((s) => s.key === stage) >= DEAL_STEPS.findIndex((s) => s.key === 'confirmed');
  const label = a.selected ? (confirmed ? '확정' : a.agreed ? '예치 대기' : '동의 필요') : a.ownerApproved === true ? '승인 완료' : a.ownerApproved === false ? '미승인' : '승인 대기';
  const line = a.selected ? (confirmed ? '근무가 확정됐어요' : a.agreed ? '동의했어요 · 요청자 추가 보상 예치를 기다려요' : '최종 선택됐어요 · 조건을 확인해 주세요')
    : a.declined ? '요청자가 이 제안을 거절했어요'
    : a.counterExtra != null ? `요청자 역제안 +${won(a.counterExtra)} · 내 응답 대기`
    : a.ownerApproved === true ? '사장님 승인 완료 · 요청자 선택을 기다려요'
    : a.ownerApproved === false ? '사장님이 승인하지 않았어요' : '사장님 승인을 기다리고 있어요';
  return h('div', { class: `card${a.selected ? ' card-accent' : ''}${a.ownerApproved === false ? ' card-dim' : ''}` },
    h('div', { class: 'row between gap' }, h('span', { class: 'card-title' }, `${r.shop} (지원)`), h('span', { class: `chip ${a.ownerApproved === false ? 'chip-dim' : 'chip-dark'}` }, label)),
    h('div', { class: 'small muted mt-sm' }, `${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} · 내 제안 +${won(extraOf(a))} · 총 ${won(totalOf(r, extraOf(a)))}`),
    progress(stage),
    h('div', { class: 'small' }, line),
    a.selected ? h('button', { class: 'btn btn-block mt', onclick: () => { store.setRole('worker'); nav('a06', { id: r.id }); } }, a.agreed ? '낙찰 내용 보기' : '최종 낙찰 확인하기')
      : a.ownerApproved !== false && !a.declined ? h('button', { class: 'btn btn-block mt', onclick: () => { store.setRole('worker'); nav('a05w', { id: r.id }); } }, a.counterExtra != null ? '역제안 응답하기' : '보상 협상 보기') : null,
  );
}

function offerCard(o, received, st) {
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('span', { class: 'card-title' }, received ? o.fromName || o.fromId : maskName(workerOf(o.workerId, st).name)), h('span', { class: `chip ${o.status === 'accepted' ? 'chip-dark' : o.status === 'declined' ? 'chip-dim' : 'chip-line'}` }, { pending: '응답 대기', accepted: '수락', declined: '거절' }[o.status] || o.status)),
    h('div', { class: 'card-sub' }, `${o.fromRole === 'owner' ? '사업주' : '요청자'} 제안 · ${o.hours ?? '-'}시간 · ${won(o.pay)}`),
    o.message ? h('div', { class: 'small muted' }, `“${o.message}”`) : null,
    received && o.status === 'pending'
      ? h('div', { class: 'btn-row mt' },
        h('button', { class: 'btn btn-sm', onclick: () => setOffer(o, 'declined') }, '거절'),
        h('button', { class: 'btn btn-sm btn-primary', onclick: () => setOffer(o, 'accepted') }, '수락'))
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
