// 시작 화면: 역할 고르기 (Claude). #/start
import { store, totalOf } from '../store.js';
import { h, won, nav, toast } from '../ui.js';

export const title = '시작하기';

const ROLES = [
  { key: 'requester', title: '대타 구해요', sub: '요청자 · 내 근무를 넘겨요' },
  { key: 'worker', title: '대타 할게요', sub: '근무자 · 추가 수익을 벌어요' },
  { key: 'owner', title: '사장님', sub: '사업주 · 승인하고 인력을 구해요' },
];

// 역할별 첫 화면
export function roleHome(role) {
  if (role === 'owner') return ['s23'];
  if (role === 'worker') return ['s01', 'requests'];
  return ['s01', 'requests'];
}

export function goRoleHome(role) {
  const [screen, homeTab] = roleHome(role);
  if (homeTab) store.set((s) => { s.ui.homeTab = homeTab; });
  nav(screen);
}

export default function render(root) {
  const st = store.get();
  const open = st.requests.filter((r) => r.status === 'recruiting');
  const best = Math.max(0, ...open.map((r) => totalOf(r)));
  const saved = localStorage.getItem('solo-exchange:role');

  root.append(
    h('div', { class: 'start-head' },
      h('div', { class: 'start-brand' }, 'SOLO EXCHANGE · 크리스마스 노동거래소'),
      h('h1', { class: 'start-title' }, '누군가의 휴일을,', h('br'), '누군가의 수익으로'),
      h('div', { class: 'small muted' }, `지금 모집 중 ${open.length}건 · 최고 총보상 `, h('span', { class: 'pill pill-up' }, won(best))),
    ),
    h('div', { class: 'start-roles' }, ROLES.map((r) =>
      h('button', { class: `start-row${saved === r.key ? ' is-saved' : ''}`, onclick: () => pick(r) },
        h('span', { class: 'gr-main' }, h('span', { class: 'start-row-title' }, r.title), h('span', { class: 'start-row-sub' }, r.sub)),
        h('span', { class: 'start-chev', 'aria-hidden': 'true' }, '›'),
      ),
    )),
    h('div', { class: 'tiny faint', style: 'text-align:center;margin-top:20px' }, '로고를 길게 누르면 이 화면으로 돌아와요.'),
  );
}

function pick(r) {
  store.setRole(r.key);
  toast(`${r.title}(으)로 시작해요`, 'success');
  goRoleHome(r.key);
}
