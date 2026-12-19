// S12 거래 확정: 추가 보상 예치(모의) + 근무자 동의 (Claude)
import { store, workerOf, myWorkerIds, nowIso } from '../store.js';
import { h, won, nav, toast, fmtDate } from '../ui.js';

export const title = '거래 확정';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id'));
  const a = r && st.applications.find((x) => x.requestId === r.id && x.selected);
  if (!r || !a) {
    root.append(h('div', { class: 'empty' }, '최종 선택된 근무자가 없어요.', r ? h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s11', { id: r.id }) }, '최종 선택하러 가기')) : null));
    return;
  }
  const w = workerOf(a.workerId, st);
  const extra = a.counterExtra ?? a.proposedExtra ?? r.extraPay;
  const paid = !!r.deposit?.paid;
  const confirmed = paid && a.agreed;
  const iAmWorker = myWorkerIds(st).includes(a.workerId) && store.role === 'worker';

  const update = (fn, msg) => {
    store.set((s) => {
      const R = s.requests.find((x) => x.id === r.id);
      const A = s.applications.find((x) => x.id === a.id);
      fn(R, A, s);
      if (R.deposit?.paid && A.agreed && !['confirmed', 'working', 'done', 'settled'].includes(R.status)) {
        R.status = 'confirmed';
        [s.me.id, A.workerId, s.owner?.id || 'owner'].forEach((to) => store.notify(to, `크리스마스 근무가 확정됐어요. (${R.shop})`, s));
      } else if ((R.deposit?.paid || A.agreed) && ['selected', 'approved', 'pending_approval', 'recruiting', 'applied'].includes(R.status)) {
        R.status = 'agreed_deposit';
      }
    });
    if (msg) toast(msg, 'success');
  };

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'card-title' }, `${r.shop} · ${w.name}`),
      h('div', { class: 'card-sub' }, `${fmtDate(r.date)} ${r.start}–${r.end} · 휴게 ${r.breakMin || 0}분 · ${r.tasks || ''}`),
      h('hr', { class: 'divider' }),
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, '기본 급여 · 사업주 → 근무자'), h('span', null, won(r.basePay))),
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, '추가 보상 · 요청자 → 예치 → 근무자'), h('span', { class: 'red' }, won(extra))),
      h('div', { class: 'row between mt-sm' }, h('span', null, '근무자 총보상'), h('span', { class: 'num num-xl' }, won(Number(r.basePay) + Number(extra)))),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'section-title', style: 'margin-top:0' }, '확정까지 두 가지'),
      h('div', { class: 'row between gap' },
        h('div', null, h('div', null, paid ? '✅ 추가 보상 예치 완료' : '① 추가 보상 예치 (모의)'), h('div', { class: 'tiny faint' }, '근무 완료 확인 뒤 근무자에게 지급돼요. 실제 결제는 하지 않아요.')),
        paid ? h('span', { class: 'chip chip-green' }, won(r.deposit.amount)) : h('button', { class: 'btn btn-sm btn-primary', onclick: () => update((R) => { R.deposit = { paid: true, amount: extra, at: nowIso() }; }, `${won(extra)}을 예치했어요 (모의)`) }, '예치하기'),
      ),
      h('hr', { class: 'divider' }),
      h('div', { class: 'row between gap' },
        h('div', null, h('div', null, a.agreed ? '✅ 근무자 조건 동의' : '② 근무자 조건 동의'), h('div', { class: 'tiny faint' }, a.agreed ? `${w.name} 님이 동의했어요` : `${w.name} 님의 동의를 기다려요`)),
        a.agreed
          ? h('span', { class: 'chip chip-green' }, '동의')
          : iAmWorker
            ? h('button', { class: 'btn btn-sm btn-green', onclick: () => update((R, A) => { A.agreed = true; }, '조건에 동의했어요') }, '동의하기')
            : h('button', { class: 'btn btn-sm btn-demo', onclick: () => update((R, A) => { A.agreed = true; }, `데모: ${w.name} 님이 동의했어요`) }, '데모: 근무자 동의'),
      ),
    ),
    h('div', { class: 'tiny faint mt' }, '취소 규칙(PRD 6절): 사업주 승인 취소 시 거래 취소·예치금 환불, 근무자 취소 시 대체 인력 모집·신뢰도 반영, 분쟁 시 증빙 확인 후 정산.'),
  );

  if (confirmed) {
    root.append(
      h('div', { class: 'card card-accent mt', style: 'text-align:center' },
        h('div', { class: 'big-emoji' }, '🎄'),
        h('div', { class: 'card-title' }, '크리스마스 근무가 확정됐어요'),
        h('div', { class: 'small muted' }, '요청자·근무자·사업주에게 알림을 보냈어요.'),
      ),
    );
  }
  root.append(h('div', { class: 'bottom-cta' }, h('button', { class: `btn btn-block ${confirmed ? 'btn-primary' : ''}`, onclick: () => nav('s13', { tab: iAmWorker ? 'applied' : 'registered', id: r.id }) }, '내 거래에서 보기')));
}
