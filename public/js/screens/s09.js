// 스텁 — 담당: Claude. 이 파일을 덮어써서 화면을 구현한다.
// import { store } from '../store.js';   // store.get(), store.set(fn), store.reset(), store.role, store.setRole(r)
// import { h, won, nav, toast } from '../ui.js';
// h('div', { class: 'card', onclick: () => nav('s03', { id: 'r1' }) }, '글자', 자식요소) → Element
import { h, nav } from '../ui.js';

export const title = '승인 링크 공유';

export default function render(root, params) {
  root.append(
    h('div', { class: 'stub' },
      h('div', { class: 'stub-id' }, 'S09'),
      h('div', { class: 'stub-title' }, title),
      h('p', { class: 'muted' }, '준비 중인 화면이에요.'),
      h('button', { class: 'btn btn-ghost', onclick: () => nav('s01') }, '홈으로'),
    ),
  );
}
