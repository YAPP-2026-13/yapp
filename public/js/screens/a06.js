// A06 최종 낙찰 확인 · 근무자 (피그마 55:1008) — 경매 워커 소유
// 요청자가 나를 최종 선택한 뒤, 근무자가 조건과 합의된 보상에 동의하는 화면.
// 동의(agreed) + 요청자 예치(deposit.paid)가 모두 끝나면 근무 확정 → A07-a 낙찰. (S12와 같은 필드를 쓴다)
// 주소: #/a06?id=<요청 id>  또는  #/a06?app=<지원서 id>
import { store, extraOf, nowIso, server } from '../store.js';
import { h, won, nav, toast } from '../ui.js';
import {
  screen, badge, infoRow, checkStep, ctaBar, button, myAppOf, isMine, isConfirmed, overlapOf, overlaps,
  mdDay, mdDayTime, mdTime, plus, hourlyText, breakText, dongOf, confirmByOf,
} from '../auction.js';

export const title = '최종 확인';

export default function render(root, params) {
  const st = store.get();
  // id는 요청 id 또는 지원서 id 둘 다 받는다
  const pid = params.get('id');
  const appId = params.get('app') || (st.applications.some((a) => a.id === pid) ? pid : null);
  const app = appId
    ? st.applications.find((a) => a.id === appId)
    : myAppOf(pid, st) || (!pid && st.applications.find((a) => isMine(a, st) && a.selected));
  const r = app && st.requests.find((x) => x.id === app.requestId);

  if (!app || !r || !isMine(app, st)) {
    screen(root, h('div', { class: 'au-empty' }, '최종 선택된 내 지원이 없어요.', button('내 거래 보기', () => nav('s13', { tab: 'applied' }), 'primary')));
    return;
  }
  if (!app.selected) {
    screen(root, h('div', { class: 'au-empty' }, '아직 대타 요청자의 최종 선택을 기다리고 있어요.', button('보상 협상 보기', () => nav('a05w', { id: r.id }), 'primary')));
    return;
  }

  const extra = extraOf(app);
  const paid = !!r.deposit?.paid;
  const agreed = !!app.agreed;
  const confirmBy = confirmByOf(r);
  const overlap = overlapOf(r, st);

  const steps = [
    app.ownerApproved === true
      ? checkStep('done', '사업주의 근무 승인', mdTime(app.approvedAt) || '승인 완료')
      : checkStep('pending', '사업주의 근무 승인', '승인 대기'),
    checkStep('done', '대타 요청자의 최종 선택', mdTime(app.selectedAt) || '선택 완료'),
    agreed
      ? checkStep('done', '나의 최종 동의', mdTime(app.agreedAt) || '동의 완료')
      : checkStep('current', '나의 최종 동의', `확정 기한 ${mdDayTime(confirmBy)}까지`),
    paid
      ? checkStep('done', '추가 보상 예치', `${won(r.deposit.amount ?? extra)} 예치 완료`)
      : checkStep(agreed ? 'current' : 'pending', '추가 보상 예치', agreed ? '요청자 예치 대기' : '동의 후 요청자가 진행'),
    overlap
      ? checkStep('pending', '근무 시간 중복 확인', `겹치는 확정 근무 있음 · ${overlap.shop}`)
      : checkStep('done', '근무 시간 중복 확인', '겹치는 확정 근무 없음'),
  ];

  const agreeBox = h('input', { type: 'checkbox' });
  const agreeBtn = button('조건에 동의하기', () => {
    if (!agreeBox.checked) return toast('근무 조건과 합의된 보상에 동의해 주세요', 'error');
    if (overlap) return toast(`${overlap.shop} 근무와 시간이 겹쳐요`, 'error');
    let done = false;
    if (server.on) {
      // 서버 모드: 동의·겹치는 지원 정리·확정 판단은 서버가 한다
      agreeBtn.disabled = true;
      server.run((a) => a.applications.agree(app.id), (m) => { agreeBtn.disabled = false; toast(m, 'error'); }).then((ok) => {
        if (!ok) return;
        if (isConfirmed(store.get().requests.find((x) => x.id === r.id) || r)) nav('a07', { id: r.id });
        else toast('동의했어요. 요청자가 추가 보상을 예치하면 근무가 확정돼요.', 'success');
      });
      return;
    }
    store.set((s) => {
      const A = s.applications.find((x) => x.id === app.id);
      const R = s.requests.find((x) => x.id === r.id);
      A.agreed = true;
      A.agreedAt = nowIso();
      // 동의하면 겹치는 시간의 내 다른 지원(확정 전)은 자동으로 끝낸다 (지원서를 지우고 요청자에게 알린다)
      const closedIds = new Set();
      s.applications.forEach((o) => {
        if (o.id === A.id || o.workerId !== A.workerId || (o.selected && o.agreed)) return;
        const other = s.requests.find((x) => x.id === o.requestId);
        if (other && overlaps(R, other)) {
          closedIds.add(o.id);
          store.notify(other.requesterId, `지원자가 다른 근무를 확정해 지원이 종료됐어요. (${other.shop})`, s);
        }
      });
      if (closedIds.size) s.applications = s.applications.filter((o) => !closedIds.has(o.id));
      if (R.deposit?.paid) {
        if (!isConfirmed(R)) R.status = 'confirmed';
        done = true;
        [R.requesterId, A.workerId, s.owner?.id || 'owner'].forEach((to) => store.notify(to, `크리스마스 근무가 확정됐어요. (${R.shop})`, s));
      } else {
        if (['selected', 'approved', 'pending_approval', 'applied', 'recruiting'].includes(R.status)) R.status = 'agreed_deposit';
        store.notify(R.requesterId, `선택한 근무자가 조건에 동의했어요. 추가 보상을 예치해 주세요. (${R.shop})`, s);
      }
    });
    if (done) nav('a07', { id: r.id });
    else toast('동의했어요. 요청자가 추가 보상을 예치하면 근무가 확정돼요.', 'success');
  }, 'primary', { disabled: true });
  agreeBox.addEventListener('change', () => { agreeBtn.disabled = !agreeBox.checked; });

  const decline = button('거절', () => {
    if (server.on) {
      server.run((a) => a.applications.decline(app.id), (m) => toast(m, 'error'))
        .then((ok) => { if (ok) { toast('최종 선택을 거절했어요'); nav('s13', { tab: 'applied' }); } });
      return;
    }
    store.set((s) => {
      const A = s.applications.find((x) => x.id === app.id);
      const R = s.requests.find((x) => x.id === r.id);
      A.selected = false;
      A.agreed = false;
      if (!isConfirmed(R) && ['selected', 'agreed_deposit'].includes(R.status)) R.status = 'approved';
      store.notify(R.requesterId, `선택한 근무자가 최종 확정을 거절했어요. 다른 승인 인원을 선택해 주세요. (${R.shop})`, s);
    });
    toast('최종 선택을 거절했어요');
    nav('s13', { tab: 'applied' });
  }, 'secondary');

  // 데모(시연용): 요청자 예치를 흉내 낸다 (S12 예치와 같은 필드)
  const demoDeposit = agreed && !paid ? h('div', { class: 'au-demo' },
    h('p', null, '데모(시연용) · 요청자 역할을 흉내 내요'),
    button('데모: 요청자 추가 보상 예치', () => {
      if (server.on) {
        server.run((a) => a.as(r.requesterId).requests.deposit(r.id), (m) => toast(m, 'error')).then((ok) => ok && nav('a07', { id: r.id }));
        return;
      }
      store.set((s) => {
        const R = s.requests.find((x) => x.id === r.id);
        R.deposit = { paid: true, amount: extra, at: nowIso() };
        if (!isConfirmed(R)) R.status = 'confirmed';
        [R.requesterId, app.workerId, s.owner?.id || 'owner'].forEach((to) => store.notify(to, `크리스마스 근무가 확정됐어요. (${R.shop})`, s));
      });
      nav('a07', { id: r.id });
    }),
  ) : null;

  let cta;
  if (agreed && paid) cta = ctaBar('크리스마스 근무가 확정됐어요.', button('경매 결과 보기', () => nav('a07', { id: r.id }), 'primary'));
  else if (agreed) cta = ctaBar('요청자가 추가 보상을 예치하면 근무가 확정돼요.', button('내 거래 보기', () => nav('s13', { tab: 'applied' }), 'primary'));
  else cta = ctaBar('동의하면 겹치는 시간의 다른 제안은 자동으로 종료돼요.', decline, agreeBtn);

  screen(root,
    badge('최종 선택됨', 'strong'),
    h('h1', { class: 'au-h1', style: 'margin-top:10px' }, '대타 요청자가 나를 최종 선택했어요'),
    h('p', { class: 'au-lead' }, '조건을 확인하고 동의하면 요청자가 추가 보상을 예치해요. 예치가 끝나면 근무가 확정돼요.'),
    h('div', { class: 'au-card', style: 'margin-top:20px' },
      h('div', { class: 'au-card-title' }, '근무 정보'),
      infoRow('근무지', `${r.shop} · ${dongOf(r)}`),
      infoRow('일시', `${mdDay(r.date)} ${r.start} – ${r.end}`),
      infoRow('휴게', breakText(r.breakMin)),
      infoRow('업무', r.tasks || '-'),
    ),
    h('div', { class: 'au-box' },
      h('div', { class: 'au-card-title' }, '합의된 보상'),
      infoRow('기본 급여', `${won(r.basePay)} · 사장님 지급`),
      infoRow('추가 보상', `${plus(extra)} · 예치 후 근무 완료 시 지급`),
      infoRow('예상 총 보상', won((Number(r.basePay) || 0) + extra)),
      infoRow('시간당 환산', hourlyText(r, extra)),
    ),
    h('div', { class: 'au-card' },
      h('div', { class: 'au-card-title' }, '최종 낙찰 조건'),
      h('div', { class: 'au-steps' }, steps),
      h('p', { class: 'au-note' }, '확정 후에는 어느 한쪽도 조건을 일방적으로 바꿀 수 없어요.'),
    ),
    agreed ? null : h('label', { class: 'au-check' }, agreeBox, '근무 조건과 합의된 보상에 동의해요'),
    demoDeposit,
    cta,
  );
}
