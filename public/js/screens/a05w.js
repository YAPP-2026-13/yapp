// A05 보상 협상 · 근무자 (피그마 55:911) — 경매 워커 소유
// 요청자 역제안을 수락·거절·재제안하고, 확정 전까지 지원을 철회할 수 있다 (Add.8).
// 비공개 입찰: 이 화면에는 나와 요청자 사이의 제안만 보인다. 다른 지원자 금액은 쓰지 않는다.
// 주소: #/a05w?id=<요청 id>  또는  #/a05w?app=<지원서 id>
import { store, negotiationOf, extraOf, nowIso, server } from '../store.js';
import { h, won, nav, toast } from '../ui.js';
import {
  screen, badge, infoRow, sectionTitle, offerCard, ctaBar, button, live, leftChip, isPast, isMine, myAppOf,
  mdDay, mdDayTime, mdTime, plus, hourlyText, priceEntries, lastRequesterOffer, negoState, isConfirmed,
  workerPropose, workerAccept, workerReject, workerWithdraw, demoRequesterReply,
  workerAmountError, overSealedCap, workerErrorText, OVER_CAP_MSG,
} from '../auction.js';

export const title = '보상 협상';

export default function render(root, params) {
  const st = store.get();
  // id는 요청 id 또는 지원서 id 둘 다 받는다 (S13은 지원서 id로 연다)
  const pid = params.get('id');
  const appId = params.get('app') || (st.applications.some((a) => a.id === pid) ? pid : null);
  const app = appId
    ? st.applications.find((a) => a.id === appId)
    : myAppOf(pid, st) || (!pid && st.applications.find((a) => isMine(a, st) && !a.withdrawn));
  const r = app && st.requests.find((x) => x.id === app.requestId);

  if (!app || !r) {
    const id = params.get('id');
    screen(root, h('div', { class: 'au-empty' }, '아직 이 경매에 지원하지 않았어요.',
      button('보상 제안하러 가기', () => (id ? nav('s06', { id }) : nav('s01')), 'primary')));
    return;
  }
  if (!isMine(app, st)) {
    // 요청자가 연 경우: 요청자용 화면은 S08(지원자 상세 · A05 보상 협상)
    screen(root, h('div', { class: 'au-empty' }, '근무자 본인의 협상 화면이에요. 요청자는 지원자 상세에서 협상해요.',
      button('지원자 상세로 가기', () => nav('s08', { id: app.id }), 'primary')));
    return;
  }

  const list = negotiationOf(app, st);
  const state = negoState(app, list);
  const closed = isPast(r.deadline) || ['canceled', 'expired'].includes(r.status);
  const target = lastRequesterOffer(app, list); // 수락하면 받는 요청자 제안
  const targetAmt = Number(target?.amount ?? r.extraPay) || 0;
  const someoneElse = st.applications.some((a) => a.requestId === r.id && a.id !== app.id && a.selected);

  // ── 머리말 ──
  const deadlineText = mdTime(r.deadline);
  let head = ['제안을 보냈어요.', `대타 요청자의 응답을 기다리고 있어요. 경매 마감(${deadlineText}) 전까지 다시 제안할 수 있어요.`];
  if (state === 'waiting_me') head = ['새로운 보상 제안이 도착했어요.', `대타 요청자가 역제안을 보냈어요. 경매 마감(${deadlineText}) 전까지 응답할 수 있어요.`];
  if (state === 'agreed') head = ['추가 보상에 합의했어요.', app.selected ? '대타 요청자가 나를 최종 선택했어요. 조건을 확인하고 동의해 주세요.' : '사장님 승인과 요청자의 최종 선택이 끝나면 근무가 확정돼요.'];
  if (state === 'withdrawn') head = ['지원을 철회했어요.', '이 경매에는 더 이상 제안할 수 없어요.'];
  if (closed && state !== 'agreed' && state !== 'withdrawn') head = ['경매가 마감됐어요.', `${mdDayTime(r.deadline)}에 마감돼 새 제안과 보상 변경이 멈췄어요.`];
  if (isConfirmed(r)) head = app.selected ? ['근무가 확정됐어요.', '경매 결과에서 확정된 거래를 확인할 수 있어요.'] : ['경매가 끝났어요.', '이번 근무는 다른 지원자에게 확정됐어요.'];

  const ended = closed || isConfirmed(r);
  const auctionBadge = ended ? badge('경매 종료', 'neutral') : badge('경매 진행 중', 'strong');

  // ── 협상 내역 (금액 있는 제안만 카드로, 수락·거절·철회는 배지로) ──
  const isPrice = (x) => priceEntries([x]).length > 0;
  const statusOf = new Map(); // 내역 번호 → 배지
  list.forEach((x, i) => {
    if (x.kind !== 'accept' && x.kind !== 'reject') return;
    // 수락·거절이 가리키는 상대의 직전 제안 (수락은 같은 금액인 제안)
    for (let j = i - 1; j >= 0; j--) {
      const y = list[j];
      if (!isPrice(y) || y.by === x.by || statusOf.has(j)) continue;
      if (x.kind === 'accept' && Number(y.amount) !== Number(x.amount)) continue;
      statusOf.set(j, x.kind === 'accept' ? '수락됨' : '거절');
      break;
    }
  });
  const lastIdx = (by) => list.reduce((k, x, i) => (isPrice(x) && x.by === by ? i : k), -1);
  const openIdx = state === 'waiting_me' ? lastIdx('requester') : ['waiting_them', 'withdrawn'].includes(state) ? lastIdx('worker') : -1;
  if (openIdx >= 0 && !statusOf.has(openIdx)) statusOf.set(openIdx, state === 'withdrawn' ? '종료' : closed ? '마감' : '응답 대기');

  const cards = [];
  let prevDay = '';
  list.forEach((e, i) => {
    if (!isPrice(e)) return;
    const status = statusOf.get(i) || '만료';
    const day = String(e.at || '').slice(0, 10);
    const at = !e.at ? '' : day === prevDay ? String(e.at).slice(11, 16) : mdTime(e.at);
    if (day) prevDay = day;
    const mine = e.by === 'worker';
    cards.push(offerCard({
      from: mine ? 'me' : 'other',
      who: mine ? '나' : '대타 요청자',
      at,
      status,
      title: e.kind === 'initial' ? '최초 추가 보상' : e.kind === 'counter' ? '역제안' : '새로운 보상 제안',
      amount: e.amount,
      message: e.reason || e.message || '',
    }));
  });

  // ── 수락하면 (요약 상자) ──
  const boxAmt = state === 'agreed' ? extraOf(app) : targetAmt;
  const boxTitle = state === 'agreed'
    ? `합의된 추가 보상 ${plus(boxAmt)}`
    : `${plus(boxAmt)}${state === 'waiting_me' ? '' : '(최초 추가 보상)'}을 수락하면`;
  const summary = h('div', { class: 'au-box' },
    h('div', { class: 'au-card-title' }, boxTitle),
    infoRow('기본 급여', `${won(r.basePay)} · 사장님 지급`),
    infoRow('추가 보상', `${plus(boxAmt)} · 요청자 지급`),
    infoRow('예상 총 보상', won((Number(r.basePay) || 0) + boxAmt)),
    infoRow('시간당 환산', hourlyText(r, boxAmt)),
  );

  // ── 다시 제안하기 ──
  const canEdit = !closed && state !== 'withdrawn' && !isConfirmed(r) && !app.selected;
  const amountIn = h('input', { type: 'text', inputmode: 'numeric', placeholder: `+${(extraOf(app) || targetAmt).toLocaleString('ko-KR')}`, 'aria-label': '다시 제안할 추가 보상' });
  const reasonIn = h('input', { type: 'text', maxlength: '60', placeholder: '예) 오픈 준비도 같이 할게요.', 'aria-label': '제안 사유' });
  const baseHint = '1,000원 단위 · 새 제안을 보내면 이전 제안은 만료돼요';
  const hint = h('p', { class: 'au-help' }, baseHint);
  // 숫자만 읽는다. 빈 칸은 null (0원은 제안할 수 있다)
  const digits = () => String(amountIn.value).replace(/[^\d]/g, '');
  const readAmount = () => (digits() === '' ? null : Number(digits()));
  amountIn.addEventListener('input', () => {
    const v = readAmount();
    amountIn.value = v == null ? '' : `+${v.toLocaleString('ko-KR')}`;
    hint.className = 'au-help';
    const err = v == null ? '' : workerAmountError(r, v);
    if (v == null) hint.textContent = baseHint;
    else if (err) hint.textContent = err;
    else if (v <= targetAmt && state !== 'agreed') {
      hint.className = 'au-help au-help-strong';
      hint.textContent = `요청자 제안(${plus(targetAmt)}) 이하예요. 수락하기로 바로 합의할 수 있어요.`;
    } else hint.textContent = `예상 총 보상 ${won((Number(r.basePay) || 0) + v)} · 새 제안을 보내면 이전 제안은 만료돼요`;
  });

  const propose = () => {
    if (!canEdit) return;
    const v = readAmount();
    if (v == null) { amountIn.focus(); toast('다시 제안할 금액을 입력해 주세요', 'error'); return; }
    // 화면에서는 0원 이상 · 1,000원 단위 · 기본 급여 이하만 막는다 (요청자 상한은 비공개라 서버가 판단)
    const err = workerAmountError(r, v);
    if (err) { amountIn.focus(); toast(err, 'error'); return; }
    if (v === extraOf(app) && state !== 'agreed') { toast('지금 제안과 같은 금액이에요', 'error'); return; }
    const reason = reasonIn.value.trim();
    if (server.on) {
      // 서버 오류 코드로 문구를 고른다: over_max_extra는 상한 금액 없이 "요청자가 정한 범위를 넘었어요"
      server.run(async (a) => {
        try {
          return await a.applications.rebid(app.id, { proposedExtra: v, message: reason });
        } catch (e) {
          throw new Error(workerErrorText(e));
        }
      }, (m) => toast(m, 'error'))
        .then((ok) => ok && toast(`${plus(v)}으로 다시 제안했어요`, 'success'));
      return;
    }
    if (overSealedCap(r, v)) { toast(OVER_CAP_MSG, 'error'); return; }
    store.set((s) => workerPropose(s, app.id, v, reason));
    toast(`${plus(v)}으로 다시 제안했어요`, 'success');
  };
  const accept = () => {
    let amt = 0;
    if (server.on) {
      amt = Number(app.counterExtra ?? r.extraPay) || 0;
      server.run((a) => a.applications.acceptCounter(app.id), (m) => toast(m, 'error'))
        .then((ok) => ok && toast(`추가 보상 ${plus(amt)}에 합의했어요`, 'success'));
      return;
    }
    store.set((s) => { amt = workerAccept(s, app.id); });
    toast(`추가 보상 ${plus(amt)}에 합의했어요`, 'success');
  };
  const reject = () => {
    if (server.on) {
      server.run((a) => a.applications.rejectCounter(app.id), (m) => toast(m, 'error'))
        .then((ok) => ok && toast('역제안을 거절했어요. 내 제안은 그대로 유효해요.'));
      return;
    }
    store.set((s) => workerReject(s, app.id));
    toast('역제안을 거절했어요. 내 제안은 그대로 유효해요.');
  };
  let armed = false;
  const withdrawBtn = button('지원 철회하기', () => {
    if (!armed) { armed = true; withdrawBtn.textContent = '한 번 더 누르면 지원이 철회돼요'; return; }
    if (server.on) {
      server.run((a) => a.applications.withdraw(app.id), (m) => toast(m, 'error'))
        .then((ok) => { if (ok) { toast('지원을 철회했어요'); nav('s13', { tab: 'applied' }); } });
      return;
    }
    store.set((s) => workerWithdraw(s, app.id));
    toast('지원을 철회했어요');
    nav('s13', { tab: 'applied' });
  }, 'text');

  // ── 데모(시연용): 1인 시연에서 상대 역할을 흉내 낸다 ──
  let demo = null;
  if (!closed && !isConfirmed(r) && state !== 'withdrawn' && !someoneElse) {
    if (state === 'waiting_them') {
      demo = button('데모: 요청자 응답 받기', () => {
        let res = '';
        if (server.on) {
          server.demoRequesterReply(app, r, (m) => toast(m, 'error'))
            .then((out) => out && toast(out === 'accept' ? '요청자가 내 제안에 합의했어요' : '요청자가 역제안을 보냈어요', 'success'));
          return;
        }
        store.set((s) => { res = demoRequesterReply(s, app.id); });
        toast(res === 'accept' ? '요청자가 내 제안에 합의했어요' : '요청자가 역제안을 보냈어요', 'success');
      });
    } else if (state === 'agreed' && app.ownerApproved !== true) {
      demo = button('데모: 사장님 승인 받기', () => {
        if (server.on) {
          server.demoOwnerApprove(r, [app.id], (m) => toast(m, 'error')).then((ok) => ok && toast('사장님이 승인했어요', 'success'));
          return;
        }
        store.set((s) => {
          const a = s.applications.find((x) => x.id === app.id);
          a.ownerApproved = true;
          a.approvedAt = nowIso();
          store.notify(a.workerId, `사장님이 근무를 승인했어요. (${r.shop})`, s);
        });
        toast('사장님이 승인했어요', 'success');
      });
    } else if (state === 'agreed' && !app.selected) {
      demo = button('데모: 요청자 최종 선택 받기', () => {
        if (server.on) {
          server.run((a) => a.as(r.requesterId).requests.select(r.id, app.id), (m) => toast(m, 'error'))
            .then((ok) => ok && nav('a06', { id: r.id }));
          return;
        }
        store.set((s) => {
          s.applications.filter((a) => a.requestId === r.id).forEach((a) => { a.selected = a.id === app.id; if (a.id !== app.id) a.agreed = false; });
          const a = s.applications.find((x) => x.id === app.id);
          a.selectedAt = nowIso();
          const R = s.requests.find((x) => x.id === r.id);
          if (!isConfirmed(R)) R.status = 'selected';
          store.notify(a.workerId, `대타 근무자로 선택됐어요. (${r.shop})`, s);
        });
        nav('a06', { id: r.id });
      });
    }
  }

  // ── 아래 버튼 ──
  let cta;
  if (isConfirmed(r) || someoneElse || (app.selected && app.agreed)) {
    cta = ctaBar('경매가 끝났어요.', button('경매 결과 보기', () => nav('a07', { id: r.id }), 'primary'));
  } else if (app.selected) {
    cta = ctaBar('대타 요청자가 나를 최종 선택했어요.', button('최종 확인하기', () => nav('a06', { id: r.id }), 'primary'));
  } else if (state === 'withdrawn') {
    cta = ctaBar(null, button('다른 경매 둘러보기', () => nav('s01'), 'primary'));
  } else if (closed) {
    cta = ctaBar('마감 후엔 새 지원과 보상 변경이 멈춰요.', button('경매 결과 보기', () => nav('a07', { id: r.id }), 'primary'));
  } else if (state === 'agreed') {
    cta = ctaBar('수락해도 바로 확정되지 않아요. 사장님 승인과 최종 선택 뒤에 확정돼요.',
      button('다시 제안', propose, 'secondary'),
      button('내 거래 보기', () => nav('s13', { tab: 'applied' }), 'primary'));
  } else {
    cta = ctaBar('수락해도 바로 확정되지 않아요. 사장님 승인과 최종 선택 뒤에 확정돼요.',
      button('거절', reject, 'secondary', { disabled: state !== 'waiting_me' }),
      button('다시 제안', propose, 'secondary'),
      button('수락하기', accept, 'primary'));
  }

  screen(root,
    h('h1', { class: 'au-h1' }, head[0]),
    h('p', { class: 'au-lead' }, head[1]),
    h('div', { class: 'au-box', style: 'margin-top:20px' },
      h('div', { class: 'au-badges' }, auctionBadge, ended ? null : live(() => leftChip(r.deadline), { class: 'au-badge au-badge-outline' })),
      h('div', { class: 'au-shop' }, `${r.shop} · ${r.category}`),
      h('div', { class: 'au-shop-sub' }, `${mdDay(r.date)} ${r.start}–${r.end} · 기본 급여 ${won(r.basePay)} (사장님 지급)`),
    ),
    sectionTitle('추가 보상 협상 내역'),
    h('div', { class: 'au-thread' }, cards),
    h('p', { class: 'au-note' }, '협상 내역은 양측 모두 볼 수 있어요. 다른 지원자의 제안은 공개되지 않아요.'),
    h('div', { class: 'au-gap' }),
    summary,
    canEdit ? [
      h('label', { class: 'au-label' }, '다시 제안하기'),
      h('div', { class: 'au-input' }, amountIn, h('span', { class: 'au-unit' }, '원')),
      hint,
      h('label', { class: 'au-label' }, '제안 사유 (선택)'),
      h('div', { class: 'au-input' }, reasonIn),
    ] : null,
    state !== 'withdrawn' && !isConfirmed(r) && !app.selected ? withdrawBtn : null,
    demo ? h('div', { class: 'au-demo' }, h('p', null, '데모(시연용) · 상대 역할을 흉내 내요'), demo) : null,
    cta,
  );
}
