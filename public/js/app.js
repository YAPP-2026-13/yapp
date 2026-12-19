// 앱 셸 (Claude 소유): 해시 라우터, 상단 역할 전환, 하단 탭.
// 화면 25개(s01~s25, s25는 노동 시세판)와 시작 화면(start)을 모두 불러오되, 한 파일이 깨져도 앱 전체가 멈추지 않게 하나씩 따로 import한다.
import { store } from './store.js';
import { h, nav, toast, groupList } from './ui.js';

// start = 역할 고르는 시작 화면 (#/start)
// 테마: <html data-theme="...">이 기본값(없으면 v1 초록), 주소에 ?theme=noir 가 있으면 우선
(function applyTheme() {
  const q = new URLSearchParams(location.search).get('theme') || new URLSearchParams(location.hash.split('?')[1] || '').get('theme');
  if (q) document.documentElement.dataset.theme = q;
})();

const SCREEN_IDS = [...Array.from({ length: 25 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`), 'start'];
const modules = {}; // id → { mod } | { error }

const ROLE_LABEL = { requester: '요청자', worker: '근무자', owner: '사업주' };
const TABS = [
  { id: 'home', label: '홈', icon: '🎄', screen: 's01', match: ['s01', 's02', 's03', 's14', 's25'] },
  { id: 'reg', label: '등록', icon: '🎁', screen: 'reg', match: ['reg', 's04', 's05', 's16', 's19'] },
  { id: 'deals', label: '내 거래', icon: '🔔', screen: 's13', match: ['s13', 's07', 's08', 's09', 's11', 's12', 's18', 's21', 's22'] },
  { id: 'my', label: '마이', icon: '⭐', screen: 's24', match: ['s24', 's23'] },
];
const TAB_ROOTS = new Set(['s01', 'reg', 's13', 's24', 'start']);

function loadScreen(id) {
  return import(`./screens/${id}.js`).then(
    (mod) => (modules[id] = { mod }),
    (error) => {
      console.error(`[app] ${id}.js 불러오기 실패`, error);
      return (modules[id] = { error });
    },
  );
}

// 해시가 비었을 때 갈 곳: 역할을 고른 적 있으면 그 역할의 첫 화면, 없으면 시작 화면
function defaultRoute() {
  const saved = localStorage.getItem('solo-exchange:role');
  return saved ? (saved === 'owner' ? 's23' : 's01') : 'start';
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const name = (path || defaultRoute()).toLowerCase();
  return { name, params: new URLSearchParams(query) };
}

let lastRoute = '';

function render() {
  const { name, params } = parseHash();
  const routeKey = `${name}?${params.toString()}`;
  const isNewRoute = routeKey !== lastRoute;
  lastRoute = routeKey;

  const root = document.getElementById('screen');
  root.innerHTML = '';
  let title = '';

  if (name === 'reg') {
    title = '등록';
    renderRegisterHub(root);
  } else if (!SCREEN_IDS.includes(name)) {
    title = '없는 화면';
    root.append(errorCard(`'${name}' 화면은 없어요.`, null));
  } else {
    const entry = modules[name];
    if (!entry) {
      title = '불러오는 중';
      root.append(h('div', { class: 'empty' }, '화면을 불러오는 중…'));
      loadScreen(name).then(() => render());
    } else if (entry.error) {
      title = name.toUpperCase();
      root.append(errorCard(`${name}.js 파일을 불러오지 못했어요.`, entry.error));
    } else {
      title = entry.mod.title || name.toUpperCase();
      try {
        const fn = entry.mod.default;
        if (typeof fn !== 'function') throw new Error(`${name}.js에 export default 함수가 없어요.`);
        // 사업주 메뉴 등에서 토큰 없이 #/s10으로 오면 내 매장(owner.shop)의 승인 링크로 채운다
        if (name === 's10' && !params.get('token')) {
          const st = store.get();
          const req = st.requests.find((r) => r.shop === st.owner?.shop) || st.requests[0];
          if (req?.ownerToken) params.set('token', req.ownerToken);
        }
        fn(root, params);
      } catch (error) {
        console.error(`[app] ${name} 그리기 오류`, error);
        root.innerHTML = '';
        root.append(errorCard(`${name} 화면을 그리다 오류가 났어요.`, error));
      }
    }
  }

  document.body.dataset.route = name; // CSS에서 화면별 배경(시작 화면 전구 보케)
  renderTopbar(name, title);
  renderPagehead(name);
  renderTabbar(name);
  document.title = `${title ? `${title} · ` : ''}SOLO EXCHANGE`;
  if (isNewRoute) window.scrollTo(0, 0);
}

function errorCard(msg, error) {
  return h(
    'div',
    { class: 'card error-card' },
    h('div', { class: 'error-title' }, '⚠️ ', msg),
    error ? h('pre', { class: 'error-detail' }, String(error?.message || error)) : null,
    h('button', { class: 'btn btn-ghost', onclick: () => nav('s01') }, '홈으로'),
  );
}

// DOM append는 null을 'null' 글자로 넣으므로 걸러서 붙인다
function appendAll(el, ...nodes) {
  el.append(...nodes.filter(Boolean));
}

function renderTopbar(name, title) {
  const bar = document.getElementById('topbar');
  const role = store.role;
  const st = store.get();
  const unread = st.notifications.filter((n) => n.to === st.me.id && !n.read).length;
  bar.innerHTML = '';
  appendAll(bar,
    h(
      'div',
      { class: 'topbar-row' },
      TAB_ROOTS.has(name)
        ? brand()
        : h('button', { class: 'icon-btn', 'aria-label': '뒤로', onclick: () => (history.length > 1 ? history.back() : nav('s01')) }, '‹'),
      h('div', { class: 'topbar-title' }, TAB_ROOTS.has(name) ? '' : title),
      h(
        'div',
        { class: 'topbar-actions' },
        h(
          'button',
          {
            class: 'icon-btn bell',
            'aria-label': `알림 ${unread}개`,
            title: '알림 모두 읽음',
            onclick: () => {
              if (!unread) return toast('새 알림이 없어요');
              const latest = st.notifications.find((n) => n.to === st.me.id && !n.read);
              store.set((s) => s.notifications.forEach((n) => { if (n.to === s.me.id) n.read = true; }));
              toast(`🔔 ${latest.text}${unread > 1 ? ` 외 ${unread - 1}개` : ''}`);
            },
          },
          '🔔',
          unread ? h('span', { class: 'badge' }, unread) : null,
        ),
        h(
          'button',
          {
            class: 'icon-btn',
            title: '목업 데이터 초기화',
            'aria-label': '목업 데이터 초기화',
            onclick: () => {
              store.reset();
              toast('목업 데이터를 처음 상태로 되돌렸어요');
            },
          },
          '↺',
        ),
      ),
    ),
    name === 'start' ? null : h(
      'div',
      { class: 'role-switch', role: 'tablist', 'aria-label': '역할 전환' },
      Object.entries(ROLE_LABEL).map(([key, label]) =>
        h(
          'button',
          {
            class: `role-btn${role === key ? ' active' : ''}`,
            role: 'tab',
            'aria-selected': role === key ? 'true' : 'false',
            onclick: () => {
              if (store.role === key) return;
              store.setRole(key);
              toast(`${label} 모드로 바꿨어요`);
            },
          },
          label,
        ),
      ),
    ),
  );
}

// iOS식 큰 제목: 탭 첫 화면에서만
const LARGE_TITLES = { s01: '홈', reg: '등록', s13: '내 거래', s24: '마이' };
function renderPagehead(name) {
  const el = document.getElementById('pagehead');
  if (!el) return;
  el.innerHTML = '';
  if (LARGE_TITLES[name]) el.append(h('h1', { class: 'large-title' }, LARGE_TITLES[name]));
}

// 로고: 누르면 홈, 길게(0.6초) 누르면 시작 화면(역할 고르기)
function brand() {
  let timer = null;
  let long = false;
  const el = h('div', {
    class: 'brand',
    title: '길게 누르면 역할 다시 고르기',
    onpointerdown: () => { long = false; timer = setTimeout(() => { long = true; nav('start'); }, 600); },
    onpointerup: () => clearTimeout(timer),
    onpointerleave: () => clearTimeout(timer),
    oncontextmenu: (e) => e.preventDefault(),
    onclick: () => { if (!long) nav('s01'); },
  }, h('span', { class: 'brand-dot' }), 'SOLO EXCHANGE');
  return el;
}

function renderTabbar(name) {
  const bar = document.getElementById('tabbar');
  bar.innerHTML = '';
  bar.style.display = name === 'start' ? 'none' : '';
  for (const tab of TABS) {
    const active = tab.match.includes(name);
    bar.append(
      h(
        'button',
        { class: `tab${active ? ' active' : ''}`, onclick: () => nav(tab.screen) },
        h('span', { class: 'tab-icon' }, tab.icon),
        h('span', { class: 'tab-label' }, tab.label),
      ),
    );
  }
}

// IA 9절 '등록' 메뉴: 대타 요청, 근무 가능 시간, 대기 가능 시간, 긴급 요청
function renderRegisterHub(root) {
  const role = store.role;
  const items = [
    { screen: 's04', icon: '🎄', title: '대타 요청', desc: '내 크리스마스 근무를 대신할 사람 구하기', roles: ['requester'] },
    { screen: 's05', icon: '🕒', title: '근무 가능 시간', desc: '일할 수 있는 시간을 올리고 제안 받기', roles: ['worker'] },
    { screen: 's16', icon: '⏳', title: '대기 가능 시간', desc: '긴급 대비 대기 계약 받기', roles: ['worker'] },
    { screen: 's19', icon: '🚨', title: '긴급 요청', desc: '지금 바로 올 사람 부르기 (사업주)', roles: ['owner'] },
  ];
  items.sort((a, b) => Number(b.roles.includes(role)) - Number(a.roles.includes(role)));
  const mineItems = items.filter((it) => it.roles.includes(role));
  const others = items.filter((it) => !it.roles.includes(role));
  const row = (it) => ({ icon: it.icon, title: it.title, sub: it.desc, onclick: () => nav(it.screen) });
  root.append(
    h('p', { class: 'muted small', style: 'margin:0 4px' }, `지금은 ${ROLE_LABEL[role]} 모드예요.`),
    groupList(mineItems.map(row), `${ROLE_LABEL[role]}에게 맞는 등록`),
    groupList(others.map(row), '다른 등록'),
    groupList([{ icon: '🔄', title: '역할 다시 고르기', sub: '시작 화면으로', onclick: () => nav('start') }], '설정'),
  );
}

window.addEventListener('hashchange', render);
store.subscribe(render);

// 디버그용
window.__solo = { store, nav };

Promise.allSettled(SCREEN_IDS.map(loadScreen)).then(() => {
  // 해시가 없으면: 역할을 고른 적 있으면 그 역할의 첫 화면, 없으면 시작 화면
  // (샌드박스에서 replaceState가 막혀도 parseHash가 같은 곳을 고른다)
  if (!location.hash || location.hash === '#/' || location.hash === '#') {
    try { history.replaceState(null, '', `#/${defaultRoute()}`); } catch { /* 무시 */ }
  }
  render();
});
