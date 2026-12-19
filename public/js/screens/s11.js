// S11 최종 선택: 사업주가 승인한 사람만 고를 수 있다 (Claude)
import { store, totalOf, workerOf } from '../store.js';
import { h, won, nav, toast } from '../ui.js';

export const title = '최종 선택';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id')) || st.requests.find((x) => x.requesterId === st.me.id);
  if (!r) {
    root.append(h('div', { class: 'empty' }, '대타 요청을 찾을 수 없어요.'));
    return;
  }
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const approved = apps.filter((a) => a.ownerApproved === true);
  const pending = apps.filter((a) => a.ownerApproved == null);
  let pick = params.get('pick') || apps.find((a) => a.selected)?.id || approved[0]?.id;

  root.append(
    h('div', { class: 'section-head' }, h('h2', null, '함께할 한 명을 골라요'), h('p', { class: 'muted small' }, `${r.shop} · 사업주가 승인한 ${approved.length}명 중에서만 고를 수 있어요. 최저가 자동 선정은 없어요.`)),
  );

  if (pending.length) {
    root.append(
      h('div', { class: 'card', style: 'border-style:dashed' },
        h('div', { class: 'small muted' }, `사업주 승인 대기 ${pending.length}명`),
        h('div', { class: 'btn-row mt-sm' },
          h('button', { class: 'btn btn-sm', onclick: () => nav('s09', { id: r.id }) }, '승인 링크 다시 보내기'),
          h('button', { class: 'btn btn-sm btn-demo', onclick: () => demoApprove(r) }, '데모: 사업주 승인 처리'),
        ),
      ),
    );
  }

  if (!approved.length) {
    root.append(h('div', { class: 'empty mt' }, '아직 승인된 지원자가 없어요.'));
    return;
  }

  const list = h('div', { class: 'list mt' });
  for (const a of approved) {
    const w = workerOf(a.workerId, st);
    const extra = a.counterExtra ?? a.proposedExtra;
    list.append(
      h('label', { class: `card radio-card${pick === a.id ? ' card-accent' : ''}` },
        h('input', { type: 'radio', name: 'pick', checked: pick === a.id, onchange: () => {
          pick = a.id;
          list.querySelectorAll('.radio-card').forEach((c) => c.classList.toggle('card-accent', c.querySelector('input').checked));
        } }),
        h('div', { class: 'grow' },
          h('div', { class: 'row between' }, h('span', { class: 'card-title' }, w.name), h('span', { class: 'num' }, won(totalOf(r, extra)))),
          h('div', { class: 'card-sub' }, `경력 ${w.expYears || 0}년 · ★ ${w.trust || '-'} · 추가 ${won(extra)}`),
        ),
      ),
    );
  }
  root.append(
    list,
    h('div', { class: 'bottom-cta' },
      h('button', { class: 'btn btn-primary btn-block', onclick: () => {
        if (!pick) return toast('한 명을 골라 주세요', 'error');
        const w = workerOf(st.applications.find((a) => a.id === pick)?.workerId, st);
        store.set((s) => {
          s.applications.filter((a) => a.requestId === r.id).forEach((a) => { a.selected = a.id === pick; if (a.id !== pick) a.agreed = false; });
          const x = s.requests.find((y) => y.id === r.id);
          if (!['confirmed', 'working', 'done', 'settled'].includes(x.status)) x.status = 'selected';
          const sel = s.applications.find((a) => a.id === pick);
          store.notify(sel.workerId, `대타 근무자로 선택됐어요. (${r.shop})`, s);
        });
        toast(`${w.name} 님을 선택했어요`, 'success');
        nav('s12', { id: r.id });
      } }, '이 사람으로 확정 진행'),
    ),
  );
}

function demoApprove(r) {
  store.set((s) => {
    s.applications.filter((a) => a.requestId === r.id && a.ownerApproved == null).forEach((a) => {
      a.ownerApproved = true;
      store.notify(a.workerId, `사장님이 근무를 승인했어요. (${r.shop})`, s);
    });
    const x = s.requests.find((y) => y.id === r.id);
    if (['recruiting', 'applied', 'pending_approval'].includes(x.status)) x.status = 'approved';
    store.notify(s.me.id, `사장님이 근무를 승인했어요. (${r.shop})`, s);
  });
  toast('데모: 대기 중인 지원자를 모두 승인했어요');
}
