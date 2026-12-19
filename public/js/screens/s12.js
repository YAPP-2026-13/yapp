// S12 거래 확정 · 낙찰 조건 (Claude) — 팀 피그마 프레임 37:619
// 추가 보상 예치(모의) + 근무자 동의 → 근무 확정. 금액은 store.extraOf 하나 (QA #4).
import { store, workerOf, myWorkerIds, nowIso, extraOf, server } from '../store.js';
import { h, won, nav, toast, fmtDate, fmtDateTime, maskName } from '../ui.js';

export const title = '거래 확정';

const PAY_METHODS = ['카드', '계좌이체', '간편결제'];
let method = '카드';
const agree = { terms: false, policy: false, notify: false };

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id'));
  const a = r && st.applications.find((x) => x.requestId === r.id && x.selected);
  if (!r || !a) {
    root.append(h('div', { class: 'empty' }, '최종 선택된 근무자가 없어요.', r ? h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s11', { id: r.id }) }, '최종 선택하러 가기')) : null));
    return;
  }
  const w = { ...workerOf(a.workerId, st) };
  w.name = maskName(w.name); // 피그마: 이름 일부만 (김○○)
  const extra = extraOf(a);
  const paid = !!r.deposit?.paid;
  const confirmed = paid && a.agreed;
  const iAmWorker = myWorkerIds(st).includes(a.workerId) && store.role === 'worker';
  const requester = r.requesterId === st.me.id ? st.me.name : r.requesterName || '요청자';

  // 서버 모드: 예치는 요청자 이름표로, 동의는 근무자 이름표로 서버에 보낸다 (확정 판단·알림은 서버)
  const update = (fn, msg, call) => {
    if (server.on && call) {
      server.run(call, (m) => toast(m, 'error')).then((ok) => ok && msg && toast(msg, 'success'));
      return;
    }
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

  // 맨 위 4칸 막대: 승인 · 최종 선택 · 합의·예치 · 근무 확정
  const at = confirmed ? 4 : paid || a.agreed ? 3 : 2;
  const BAR = ['승인', '최종 선택', '합의·예치', '근무 확정'];
  root.append(
    h('div', { class: 'bars', style: 'margin-top:0' }, BAR.map((_, i) => h('span', { class: i < at ? 'on' : '' }))),
    h('div', { class: 'bars-labels' }, BAR.map((t, i) => h('span', { class: i === at - 1 ? 'on' : '' }, t))),
    h('div', { class: 'section-head', style: 'margin-top:20px' }, h('h2', null, confirmed ? '크리스마스 근무가 확정됐어요' : paid ? `${w.name}님의 동의를 기다려요` : '마지막으로 추가 보상을 예치해 주세요')),
  );

  const step = (state, label, sub) => h('div', { class: `step ${state}` }, h('span', { class: 'step-dot' }), h('div', null, h('div', { class: 'step-label' }, label), h('div', { class: 'step-sub' }, sub)));
  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'kv-title' }, '최종 낙찰 조건'),
      h('div', { class: 'steps' },
        step('done', '사업주의 근무 승인', `${fmtDateTime(r.approvedAt || r.sharedAt) || '승인 완료'} · 사장님의 OK를 받았어요`),
        step('done', '대타 요청자의 최종 선택', `${w.name}`),
        step(a.agreed ? 'done' : 'now', '대타 지원자의 최종 동의', a.agreed ? `${w.name}님이 동의했어요` : '동의를 기다려요'),
        step(paid ? 'done' : 'now', '추가 보상 예치', paid ? `${fmtDateTime(r.deposit.at)} · ${won(r.deposit.amount)}` : `지금 · ${won(extra)}`),
        step('done', '근무 시간 중복 확인', '겹치는 확정 근무 없음'),
      ),
      h('div', { class: 'small muted', style: 'margin-top:14px' }, '모든 조건이 충족되면 근무가 확정돼요.'),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'kv-title' }, '근무 계약 요약'),
      h('dl', { class: 'kv' },
        h('dt', null, '근무지'), h('dd', null, r.shop),
        h('dt', null, '일시'), h('dd', null, `${fmtDate(r.date)} ${r.start} – ${r.end}`),
        h('dt', null, '근무자'), h('dd', null, w.name),
        h('dt', null, '요청자'), h('dd', null, requester),
        h('dt', null, '사업주'), h('dd', null, `${r.shop} · 승인 완료`),
      ),
    ),
    h('div', { class: 'info-box', style: 'margin-top:12px' },
      h('div', { class: 'kv-title' }, '보상과 지급 흐름'),
      h('dl', { class: 'kv' },
        h('dt', null, '기본 급여'), h('dd', null, `${won(r.basePay)} · 사업주 → 근무자`),
        h('dt', null, '추가 보상'), h('dd', null, `${won(extra)} · 요청자 예치 → 근무 완료 확인 후 지급`),
        h('dt', null, '총보상'), h('dd', null, won(Number(r.basePay) + extra)),
      ),
    ),
    h('div', { class: 'section-title' }, '취소 · 분쟁 처리'),
    h('dl', { class: 'kv' },
      h('dt', null, '요청자 취소'), h('dd', null, '취소 시점·합의 조건에 따라 처리'),
      h('dt', null, '근무자 취소'), h('dd', null, '대체 인력 모집 · 신뢰도 반영'),
      h('dt', null, '승인 취소'), h('dd', null, '거래 취소 · 예치금 환불'),
      h('dt', null, '분쟁'), h('dd', null, '증빙 확인 후 정산'),
    ),
  );

  if (!paid) {
    const btn = h('button', { class: 'btn btn-primary btn-block btn-lg' }, `${won(extra)} 예치하고 확정하기`);
    const sync = () => { btn.disabled = !(agree.terms && agree.policy); };
    const box = (key, label) => h('label', { class: 'check', style: 'margin-top:12px' }, h('input', { type: 'checkbox', checked: agree[key], onchange: (e) => { agree[key] = e.target.checked; sync(); } }), label);
    const chips = h('div', { class: 'seg wrap' });
    const drawChips = () => { chips.innerHTML = ''; chips.append(...PAY_METHODS.map((m) => h('button', { class: `seg-btn${method === m ? ' active' : ''}`, onclick: () => { method = m; drawChips(); } }, m))); };
    drawChips();
    btn.onclick = () => update((R) => { R.deposit = { paid: true, amount: extra, method, at: nowIso() }; }, `${won(extra)}을 예치했어요 (모의)`, (api) => api.as(r.requesterId).requests.deposit(r.id));
    sync();
    root.append(
      h('div', { class: 'section-title' }, '예치 수단 (모의)'),
      chips,
      h('div', { class: 'hint mt-sm' }, '해커톤 MVP에서는 실제로 결제되지 않아요.'),
      h('div', { style: 'margin-top:8px' },
        box('terms', '근무 조건에 동의해요 (근무자·요청자 모두 동의 필요)'),
        box('policy', '취소·정산 정책을 확인했어요'),
        box('notify', '알림 수신에 동의해요 (선택)'),
      ),
    );
    root.append(h('div', { class: 'cta-bar' },
      h('div', { class: 'cta-note' }, a.agreed ? `${w.name}님이 조건에 동의했어요. 예치하면 크리스마스 근무가 확정돼요.` : `예치하고 ${w.name}님이 동의하면 크리스마스 근무가 확정돼요.`),
      btn,
      !a.agreed ? demoAgree(w, update, iAmWorker, a) : null,
    ));
  } else {
    root.append(h('div', { class: 'cta-bar' },
      h('div', { class: 'cta-note' }, confirmed ? '요청자·근무자·사업주에게 알림을 보냈어요.' : `추가 보상 ${won(r.deposit.amount)}을 예치했어요. ${w.name}님의 동의를 기다려요.`),
      confirmed
        ? h('button', { class: 'btn btn-primary btn-block btn-lg', onclick: () => nav('a07', { v: 'a', id: r.id }) }, '낙찰 결과 보기')
        : demoAgree(w, update, iAmWorker, a),
      h('button', { class: 'btn btn-block mt-sm', onclick: () => nav('s13', { tab: iAmWorker ? 'applied' : 'registered', id: r.id }) }, '내 거래에서 보기'),
    ));
  }
}

function demoAgree(w, update, iAmWorker, a) {
  const agree = (api) => api.as(a.workerId).applications.agree(a.id); // 서버 모드: 근무자 이름표로 동의
  return iAmWorker
    ? h('button', { class: 'btn btn-primary btn-block mt-sm', onclick: () => update((R, A) => { A.agreed = true; }, '조건에 동의했어요', agree) }, '조건에 동의하기')
    : h('button', { class: 'btn btn-demo btn-sm btn-block mt-sm', onclick: () => update((R, A) => { A.agreed = true; }, `데모: ${w.name}님이 동의했어요`, agree) }, '데모: 근무자 동의');
}
