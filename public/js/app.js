// 앱 셸 (Claude 소유): 해시 라우터, 상단 역할 전환, 하단 탭.
// 화면 25개(s01~s25, s25는 노동 시세판)와 시작 화면(start)을 모두 불러오되, 한 파일이 깨져도 앱 전체가 멈추지 않게 하나씩 따로 import한다.
import { store } from './store.js';
import { h, nav, toast, groupList } from './ui.js';
import './api.js'; // 서버(SQLite) 연결 래퍼 (백엔드 워커 소유). 불러오기만으로는 요청 없음, ?server=1 일 때만 서버 모드

// start = 역할 고르는 시작 화면 (#/start)
// 테마: <html data-theme="...">이 기본값(없으면 v1 초록), 주소에 ?theme=noir 가 있으면 우선
(function applyTheme() {
  const q = new URLSearchParams(location.search).get('theme') || new URLSearchParams(location.hash.split('?')[1] || '').get('theme');
  if (q) document.documentElement.dataset.theme = q;
})();

// a05w(근무자 보상 협상)·a06(최종 낙찰 확인)·a07(경매 결과 ?v=a|b|c|d) = 경매 워커 소유, c01~c02 = 채팅.
// 파일이 아직 없으면 '준비 중' 스텁을 보여 준다(열 때만 불러오므로 시작은 깨지지 않는다).
const STUB_IDS = ['a05w', 'a06', 'a07', 'c01', 'c02'];
const CHAT_IDS = ['c01', 'c02'];
const SCREEN_IDS = [...Array.from({ length: 25 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`), 'start', ...STUB_IDS];
const modules = {}; // id → { mod } | { error }

const ROLE_LABEL = { requester: '요청자', worker: '근무자', owner: '사업주' };
// 피그마 WF/Bottom Nav: 홈 · 채팅 · 내 거래 · 마이 (선 아이콘). 탭 첫 화면에서만 보인다.
const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  chat: '<path d="M12 4c4.7 0 8 3 8 7s-3.3 7-8 7c-.9 0-1.8-.1-2.6-.3L5 19.5l1.1-3.6C4.8 14.6 4 13 4 11c0-4 3.3-7 8-7z"/>',
  deals: '<rect x="5" y="4.5" width="14" height="16" rx="1.5"/><path d="M9 3.5h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
  my: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.2c1.3-2 3.2-3 5.5-3s4.2 1 5.5 3"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.5M4.5 5.5l3-2.5M19.5 5.5l-3-2.5"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
};
function icon(name) {
  const box = h('span', { class: 'svg-icon', 'aria-hidden': 'true' });
  box.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return box;
}
const TABS = [
  { id: 'home', label: '홈', icon: 'home', screen: 's01', match: ['s01', 's23', 's25', 'reg'] },
  { id: 'chat', label: '채팅', icon: 'chat', screen: 'c01', match: ['c01'] },
  { id: 'deals', label: '내 거래', icon: 'deals', screen: 's13', match: ['s13'] },
  { id: 'my', label: '마이', icon: 'my', screen: 's24', match: ['s24'] },
];
const TAB_ROOTS = new Set(['s01', 'c01', 's13', 's24', 's23', 's25', 'reg']);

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
    // 채팅(c01·c02)은 아직 맡은 사람이 없어 파일을 찾지 않고 바로 스텁 (404 콘솔 오류 없음)
    const entry = CHAT_IDS.includes(name) ? { error: 'chat stub' } : modules[name];
    if (!entry) {
      title = '불러오는 중';
      root.append(h('div', { class: 'empty' }, '화면을 불러오는 중…'));
      loadScreen(name).then(() => render());
    } else if (entry.error && STUB_IDS.includes(name)) {
      title = name.startsWith('c') ? '채팅' : '경매';
      root.append(stubCard(name));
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

  document.body.dataset.route = name; // CSS에서 화면별 배경
  document.body.dataset.tabbar = TAB_ROOTS.has(name) ? 'on' : 'off'; // 탭 없는 화면은 --tabbar-h: 0
  renderTopbar(name, title);
  renderPagehead(name);
  renderTabbar(name);
  document.title = `${title ? `${title} · ` : ''}SOLO EXCHANGE`;
  if (isNewRoute) window.scrollTo(0, 0);
}

// 아직 파일이 없는 경매(a01~a07)·채팅(c01~c02) 화면. 데모가 막히지 않게 내 거래로 보낸다.
function stubCard(name) {
  const chat = name.startsWith('c');
  return h('div', { class: 'stub' },
    h('div', { class: 'stub-id' }, name.toUpperCase()),
    h('div', { class: 'stub-title' }, chat ? '채팅' : '경매 화면'),
    h('p', { class: 'muted' }, chat ? '거래가 성사된 거래자끼리만 채팅할 수 있어요. 준비 중인 화면이에요.' : '준비 중인 화면이에요.'),
    h('button', { class: 'btn', onclick: () => nav('s13') }, '내 거래로'),
  );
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

// 피그마 WF/App Bar: 탭 첫 화면 = 제목(홈은 SOLO EXCHANGE) + 알림 아이콘, 그 밖 = ← + 제목.
// 역할 전환·초기화는 시작 화면(#/start, 로고 길게 누르기)으로 옮겼다.
function renderTopbar(name, title) {
  const bar = document.getElementById('topbar');
  const st = store.get();
  const unread = st.notifications.filter((n) => n.to === st.me.id && !n.read).length;
  bar.innerHTML = '';
  bar.style.display = name === 'start' ? 'none' : '';
  const root = TAB_ROOTS.has(name);
  appendAll(bar,
    h(
      'div',
      { class: 'topbar-row' },
      root ? null : h('button', { class: 'icon-btn back', 'aria-label': '뒤로', onclick: () => (history.length > 1 ? history.back() : nav('s01')) }, icon('back')),
      name === 's01' ? brand() : h('div', { class: 'topbar-title' }, title),
      root ? h(
        'button',
        {
          class: 'icon-btn bell',
          'aria-label': `알림 ${unread}개`,
          title: '알림 모두 읽음',
          onclick: () => {
            if (!unread) return toast('새 알림이 없어요');
            const latest = st.notifications.find((n) => n.to === st.me.id && !n.read);
            store.set((s) => s.notifications.forEach((n) => { if (n.to === s.me.id) n.read = true; }));
            toast(`${latest.text}${unread > 1 ? ` 외 ${unread - 1}개` : ''}`);
          },
        },
        icon('alarm'),
        unread ? h('span', { class: 'badge' }, unread) : null,
      ) : null,
    ),
  );
}

// iOS식 큰 제목: 탭 첫 화면에서만
// 피그마는 큰 제목 없이 앱 바 제목만 쓴다 (v1·v2 테마도 같은 구조)
const LARGE_TITLES = {};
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
    class: 'brand topbar-title',
    title: '길게 누르면 역할 다시 고르기',
    onpointerdown: () => { long = false; timer = setTimeout(() => { long = true; nav('start'); }, 600); },
    onpointerup: () => clearTimeout(timer),
    onpointerleave: () => clearTimeout(timer),
    oncontextmenu: (e) => e.preventDefault(),
    onclick: () => { if (!long) nav('s01'); },
  }, 'SOLO EXCHANGE');
  return el;
}

function renderTabbar(name) {
  const bar = document.getElementById('tabbar');
  bar.innerHTML = '';
  bar.style.display = TAB_ROOTS.has(name) ? '' : 'none';
  for (const tab of TABS) {
    const active = tab.match.includes(name);
    bar.append(
      h(
        'button',
        { class: `tab${active ? ' active' : ''}`, onclick: () => nav(tab.screen) },
        icon(tab.icon),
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

// 경매·채팅 스텁 화면은 열 때만 불러온다 (아직 없는 파일을 처음부터 요청하지 않게)
Promise.allSettled(SCREEN_IDS.filter((id) => !STUB_IDS.includes(id)).map(loadScreen)).then(() => {
  // 해시가 없으면: 역할을 고른 적 있으면 그 역할의 첫 화면, 없으면 시작 화면
  // (샌드박스에서 replaceState가 막혀도 parseHash가 같은 곳을 고른다)
  if (!location.hash || location.hash === '#/' || location.hash === '#') {
    try { history.replaceState(null, '', `#/${defaultRoute()}`); } catch { /* 무시 */ }
  }
  render();
});
