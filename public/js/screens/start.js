// 시작 화면: 역할 고르기 (Claude). #/start
import { store, totalOf } from '../store.js';
import { h, won, nav, toast } from '../ui.js';

export const title = '시작하기';

const ROLES = [
  { key: 'requester', icon: '🎄', title: '알바 대타 구하는 사람', sub: '요청자 · 크리스마스에 쉬고 싶어요', desc: '근무를 올리고, 지원자를 비교하고, 사장님 승인을 받아 확정해요.' },
  { key: 'worker', icon: '🎁', title: '대타 하려는 사람', sub: '근무자 · 크리스마스에 벌고 싶어요', desc: '대타를 찾아 추가 보상을 제안하고, 가능 시간을 올려 제안을 받아요.' },
  { key: 'owner', icon: '⭐', title: '사업주', sub: '사장님 · 일손이 필요해요', desc: '대타를 승인하고, 대기 인력을 계약하고, 긴급 호출을 해요.' },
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
    h('div', { class: 'hero orn', dataset: { orn: '❄️' }, style: 'text-align:center' },
      h('div', { class: 'big-emoji' }, '🎅'),
      h('div', { class: 'hero-label', style: 'justify-content:center' }, 'SOLO EXCHANGE · 크리스마스 노동거래소'),
      h('div', { class: 'hero-amount', style: 'font-size:26px' }, '누군가의 휴일을,', h('br'), '누군가의 수익으로'),
      h('div', { class: 'small muted mt-sm' }, `지금 모집 중 ${open.length}건 · 최고 총보상 `, h('span', { class: 'pill pill-up' }, won(best))),
    ),
    h('div', { class: 'section-title' }, '어떤 분으로 시작할까요?'),
    h('div', { class: 'list' }, ROLES.map((r) =>
      h('button', { class: `card card-link orn${saved === r.key ? ' card-accent' : ''}`, dataset: { orn: saved === r.key ? '✓' : '' }, onclick: () => pick(r) },
        h('div', { class: 'row gap' },
          h('span', { style: 'font-size:34px' }, r.icon),
          h('div', { class: 'grow' },
            h('div', { class: 'card-title', style: 'font-size:18px' }, r.title),
            h('div', { class: 'small', style: 'color:var(--gold)' }, r.sub),
            h('div', { class: 'small muted mt-sm' }, r.desc),
          ),
        ),
      ),
    )),
    h('div', { class: 'tiny faint mt', style: 'text-align:center' }, '역할은 위쪽 전환 버튼에서 언제든 바꿀 수 있어요. 로고를 길게 누르면 이 화면으로 돌아와요.'),
  );
}

function pick(r) {
  store.setRole(r.key);
  toast(`${r.title}(으)로 시작해요`, 'success');
  goRoleHome(r.key);
}
