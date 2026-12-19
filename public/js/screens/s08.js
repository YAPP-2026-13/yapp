// S08 지원자 상세: 경력·제안, 역제안 (Claude)
import { store, totalOf, workerOf } from '../store.js';
import { h, won, nav, toast, fmtDateTime } from '../ui.js';
import { approvalChip } from './s07.js';

export const title = '지원자 상세';

export default function render(root, params) {
  const st = store.get();
  const a = st.applications.find((x) => x.id === params.get('id'));
  const r = a && st.requests.find((x) => x.id === a.requestId);
  if (!a || !r) {
    root.append(h('div', { class: 'empty' }, '지원 정보를 찾을 수 없어요.'));
    return;
  }
  const w = workerOf(a.workerId, st);
  const diff = (a.proposedExtra || 0) - (r.extraPay || 0);
  let counter = a.counterExtra ?? a.proposedExtra;

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', { style: 'margin:0' }, w.name), approvalChip(a.ownerApproved)),
      h('div', { class: 'card-sub' }, `${w.region || '-'} · 경력 ${w.expYears || 0}년 · ★ ${w.trust || '-'}`),
      h('div', { class: 'chips mt-sm' }, (w.categories || []).map((c) => h('span', { class: 'chip' }, c)), (w.certs || []).map((c) => h('span', { class: 'chip chip-green' }, c))),
      w.intro ? h('p', { class: 'small muted' }, w.intro) : null,
    ),
    h('div', { class: 'card' },
      h('div', { class: 'section-title', style: 'margin-top:0' }, `${r.shop} 제안`),
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, '기본 급여 (사업주)'), h('span', null, won(r.basePay))),
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, '희망 추가 보상'), h('span', { class: 'red' }, `${won(a.proposedExtra)} ${diff ? `(${diff > 0 ? '+' : ''}${won(diff)})` : '(최초 조건)'}`)),
      a.counterExtra != null ? h('div', { class: 'row between small' }, h('span', { class: 'muted' }, '내 역제안'), h('span', { class: 'green' }, won(a.counterExtra))) : null,
      h('hr', { class: 'divider' }),
      h('div', { class: 'row between' }, h('span', null, '총보상'), h('span', { class: 'num num-xl' }, won(totalOf(r, a.counterExtra ?? a.proposedExtra)))),
      a.message ? h('p', { class: 'small' }, `“${a.message}”`) : null,
      a.createdAt ? h('div', { class: 'tiny faint' }, `지원 ${fmtDateTime(a.createdAt)}`) : null,
    ),
  );

  if (r.negotiable && !a.selected) {
    const input = h('input', { class: 'input', type: 'number', step: 5000, min: 0, value: counter, oninput: (e) => (counter = Number(e.target.value) || 0) });
    root.append(
      h('div', { class: 'card' },
        h('div', { class: 'label' }, '역제안 (추가 보상)'),
        h('div', { class: 'row gap mt-sm' }, input,
          h('button', { class: 'btn btn-sm', onclick: () => {
            store.set((s) => {
              const x = s.applications.find((y) => y.id === a.id);
              x.counterExtra = counter;
              store.notify(a.workerId, `새로운 보상이 제안됐어요. (${r.shop} 추가 ${won(counter)})`, s);
            });
            toast('역제안을 보냈어요');
          } }, '보내기')),
      ),
    );
  }

  root.append(
    h('div', { class: 'bottom-cta btn-row' },
      h('button', { class: 'btn', onclick: () => nav('s07', { id: r.id }) }, '목록'),
      a.ownerApproved === true
        ? h('button', { class: 'btn btn-primary', onclick: () => nav('s11', { id: r.id, pick: a.id }) }, '이 사람으로 선택')
        : h('button', { class: 'btn btn-primary', onclick: () => nav('s09', { id: r.id }) }, '사업주 승인 요청'),
    ),
  );
}
