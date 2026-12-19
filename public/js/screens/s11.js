// S11 최종 선택 (Claude) — 팀 피그마 프레임 37:544. 사장님이 승인한 사람만 고를 수 있다.
import { store, totalOf, workerOf, extraOf, server } from '../store.js';
import { h, won, nav, toast, avatar, maskName } from '../ui.js';
import { workerLine } from './s07.js';

export const title = '최종 선택';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id')) || st.requests.find((x) => x.requesterId === st.me.id);
  if (!r) {
    root.append(h('div', { class: 'empty' }, '대타 요청을 찾을 수 없어요.'));
    return;
  }
  const apps = st.applications.filter((a) => a.requestId === r.id && !a.declined);
  const approved = apps.filter((a) => a.ownerApproved === true);
  const others = apps.filter((a) => a.ownerApproved !== true);
  const pending = apps.filter((a) => a.ownerApproved == null);
  let pick = params.get('pick') || apps.find((a) => a.selected)?.id || approved[0]?.id;
  if (!approved.some((a) => a.id === pick)) pick = approved[0]?.id;

  const check = h('span', { class: 'svg-icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.7 2.6L16 9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
  root.append(
    h('div', { class: 'info-box' },
      h('div', { class: 'row gap-sm strong' }, check, approved.length ? `사장님이 ${approved.length}명을 승인했어요` : '아직 사장님이 승인한 지원자가 없어요'),
      h('div', { class: 'small muted mt-sm' }, approved.length ? '승인된 지원자 중 한 명을 골라 확정 요청을 보내세요.' : '사장님께 승인 링크를 보내 주세요.'),
    ),
  );

  const summary = h('div');
  const send = h('button', { class: 'btn btn-primary btn-block btn-lg' });
  const drawSummary = () => {
    const a = approved.find((x) => x.id === pick);
    summary.innerHTML = '';
    if (a) {
      const extra = extraOf(a);
      summary.append(h('div', { class: 'card', style: 'margin-top:20px' },
        h('dl', { class: 'kv' },
          h('dt', null, '총보상'), h('dd', null, won(totalOf(r, extra))),
          h('dt', null, '내가 지급'), h('dd', null, `추가 보상 ${won(extra)} (예치)`),
          h('dt', null, '사장님 지급'), h('dd', null, `기본 급여 ${won(r.basePay)}`),
        ),
      ));
    }
    send.textContent = a ? `${maskName(workerOf(a.workerId, st).name)}님에게 확정 요청 보내기` : '승인된 지원자를 골라 주세요';
    send.disabled = !a;
  };

  const person = (a, selectable) => {
    const w = workerOf(a.workerId, st);
    const radio = selectable ? h('input', { type: 'radio', class: 'radio-dot', name: 'pick', checked: pick === a.id, 'aria-label': maskName(w.name), onchange: () => { pick = a.id; drawSummary(); } }) : null;
    return h(selectable ? 'label' : 'div', { class: `person${selectable ? '' : ' dim'}`, style: selectable ? 'cursor:pointer' : '' },
      radio,
      avatar(),
      h('div', { class: 'p-main' }, h('div', { class: 'p-name' }, maskName(w.name)), h('div', { class: 'p-sub' }, workerLine(w))),
      h('div', { class: 'p-right' }, h('div', { class: 'p-amt' }, `+${extraOf(a).toLocaleString('ko-KR')}`), h('div', { class: 'p-state' }, selectable ? '승인 완료' : a.ownerApproved === false ? '미승인' : '승인 대기')),
    );
  };

  root.append(
    h('div', { class: 'section-title' }, '승인된 지원자'),
    approved.length ? h('div', null, approved.map((a) => person(a, true))) : h('div', { class: 'empty' }, '승인된 지원자가 없어요.'),
  );
  if (others.length) {
    root.append(
      h('div', { class: 'section-title dim' }, `승인되지 않은 지원자 ${others.length}명`),
      h('div', null, others.map((a) => person(a, false))),
    );
  }
  if (pending.length) {
    root.append(h('div', { class: 'btn-row mt' },
      h('button', { class: 'btn btn-sm', onclick: () => nav('s09', { id: r.id }) }, '승인 링크 다시 보내기'),
      h('button', { class: 'btn btn-sm btn-demo', onclick: () => demoApprove(r) }, '데모: 사장님 승인 처리'),
    ));
  }
  drawSummary();
  send.onclick = () => {
    if (!pick) return toast('한 명을 골라 주세요', 'error');
    const w = workerOf(st.applications.find((a) => a.id === pick)?.workerId, st);
    if (server.on) {
      send.disabled = true;
      server.run((a) => a.requests.select(r.id, pick), (m) => { send.disabled = false; toast(m, 'error'); }).then((ok) => {
        if (!ok) return;
        toast(`${maskName(w.name)}님에게 확정 요청을 보냈어요`, 'success');
        nav('s12', { id: r.id });
      });
      return;
    }
    store.set((s) => {
      s.applications.filter((a) => a.requestId === r.id).forEach((a) => { a.selected = a.id === pick; if (a.id !== pick) a.agreed = false; });
      const x = s.requests.find((y) => y.id === r.id);
      if (!['confirmed', 'working', 'done', 'settled'].includes(x.status)) x.status = 'selected';
      const sel = s.applications.find((a) => a.id === pick);
      store.notify(sel.workerId, `최종 선택됐어요. 조건을 확인해 주세요. (${r.shop})`, s);
    });
    toast(`${maskName(w.name)}님에게 확정 요청을 보냈어요`, 'success');
    nav('s12', { id: r.id });
  };
  root.append(summary, h('div', { class: 'cta-bar' }, h('div', { class: 'cta-note' }, '근무자가 조건에 동의하면 거래가 확정돼요'), send));
}

function demoApprove(r) {
  if (server.on) {
    const ids = store.get().applications.filter((a) => a.requestId === r.id && a.ownerApproved == null).map((a) => a.id);
    server.demoOwnerApprove(r, ids, (m) => toast(m, 'error')).then((ok) => ok && toast('데모: 대기 중인 지원자를 모두 승인했어요'));
    return;
  }
  store.set((s) => {
    s.applications.filter((a) => a.requestId === r.id && a.ownerApproved == null).forEach((a) => {
      a.ownerApproved = true;
      store.notify(a.workerId, `사장님이 근무를 승인했어요. (${r.shop})`, s);
    });
    const x = s.requests.find((y) => y.id === r.id);
    if (['recruiting', 'applied', 'pending_approval'].includes(x.status)) x.status = 'approved';
    store.notify(s.me.id, `사장님의 OK를 받았어요! (${r.shop})`, s);
  });
  toast('데모: 대기 중인 지원자를 모두 승인했어요');
}
