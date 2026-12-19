// 공용 UI 헬퍼 (Claude 소유). 다른 화면은 이 모양을 믿고 써도 된다.
//
// h(tag, attrs, ...children) → Element
//   h('div', { class: 'card', onclick: () => nav('s03', { id: 'r1' }) }, '글자', h('b', null, won(75000)))
//   attrs: class, style(문자열 또는 객체), on<이벤트>(함수), html(innerHTML), value, checked, disabled,
//          dataset(객체), 그 밖은 setAttribute. 값이 false/null/undefined면 건너뛴다.
//   children: 문자열·숫자·Node·배열. null/false/undefined는 건너뛴다.
// won(75000) → '75,000원'
// nav('s07', { id: 'r1' }) → location.hash = '#/s07?id=r1'
// toast('저장했어요') / toast('최저임금보다 낮아요', 'error') / toast('확정!', 'success')
// esc(str) → innerHTML 템플릿에 넣을 때 쓰는 이스케이프

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === false || val === null || val === undefined) continue;
      if (key === 'class' || key === 'className') el.className = val;
      else if (key === 'style' && typeof val === 'object') Object.assign(el.style, val);
      else if (key === 'html') el.innerHTML = val;
      else if (key === 'dataset' && typeof val === 'object') Object.assign(el.dataset, val);
      else if (key.startsWith('on') && typeof val === 'function') el.addEventListener(key.slice(2).toLowerCase(), val);
      else if (key === 'value' || key === 'checked' || key === 'selected') el[key] = val;
      else if (val === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(val));
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === true) continue;
    if (Array.isArray(child)) appendChildren(el, child);
    else if (child instanceof Node) el.appendChild(child);
    else el.appendChild(document.createTextNode(String(child)));
  }
}

export function won(n) {
  const v = Math.round(Number(n) || 0);
  return `${v.toLocaleString('ko-KR')}원`;
}

export function nav(screen, params) {
  let qs = '';
  if (params) {
    const clean = {};
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) clean[k] = v;
    qs = new URLSearchParams(clean).toString();
  }
  location.hash = `#/${screen}${qs ? `?${qs}` : ''}`;
}

export function toast(msg, type = 'info', ms = 2400) {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  box.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 250);
  }, ms);
}

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// '2026-12-25' → '12월 25일(금)'
export function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return String(d);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${dt.getMonth() + 1}월 ${dt.getDate()}일(${days[dt.getDay()]})`;
}

// '2026-12-24T18:00' → '12/24 18:00'
export function fmtDateTime(dt) {
  if (!dt) return '';
  const s = String(dt);
  const [d, t = ''] = s.split('T');
  const [, m, day] = d.split('-');
  return `${Number(m)}/${Number(day)} ${t.slice(0, 5)}`.trim();
}

// 설정 앱식 묶음 목록 (Apple식). 다른 화면도 써도 된다.
// groupList([{ icon: '🎄', title: '대타 요청', sub: '설명', right: '3건', onclick: fn }], '묶음 제목')
export function groupList(items, groupTitle) {
  const rows = items.map((it) =>
    h(it.onclick ? 'button' : 'div', { class: `group-row${it.onclick ? ' chev' : ''}${it.icon ? '' : ' no-icon'}`, onclick: it.onclick },
      it.icon ? h('span', { class: 'gr-icon' }, it.icon) : null,
      h('span', { class: 'gr-main' }, h('div', { class: 'gr-title' }, it.title), it.sub ? h('div', { class: 'gr-sub' }, it.sub) : null),
      it.right != null ? h('span', { class: 'gr-right' }, it.right) : null,
    ));
  const box = h('div', { class: 'group' }, rows);
  return groupTitle ? h('div', null, h('div', { class: 'group-title' }, groupTitle), box) : box;
}

// AI 모듈(ai.js, Antigravity 소유)을 안전하게 불러온다. 없거나 깨졌으면 null → 버튼을 숨긴다.
let aiPromise = null;
export function loadAi() {
  if (!aiPromise) {
    aiPromise = import('./ai.js').then(
      (m) => (m && m.ai && typeof m.ai.draftPost === 'function' ? m.ai : null),
      (e) => { console.warn('[ui] ai.js 없음 — AI 버튼 숨김', e?.message || e); return null; },
    );
  }
  return aiPromise;
}

// 마감까지 남은 시간: '2026-12-24T22:00' → '5일' / '3시간 12분' / '마감' (지금 시각 기준)
export function fmtLeft(deadline, now = new Date()) {
  const t = new Date(String(deadline || ''));
  if (Number.isNaN(t.getTime())) return '';
  const min = Math.floor((t - now) / 60000);
  if (min <= 0) return '마감';
  if (min >= 48 * 60) return `${Math.floor(min / 1440)}일`;
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  return hh ? `${hh}시간${mm ? ` ${mm}분` : ''}` : `${mm}분`;
}

// 경력 연수: 0.5 → '6개월', 2 → '2년', 2.5 → '2년 6개월'
export function fmtExp(y) {
  const months = Math.round((Number(y) || 0) * 12);
  if (!months) return '신규';
  const yy = Math.floor(months / 12);
  const mm = months % 12;
  return yy ? `${yy}년${mm ? ` ${mm}개월` : ''}` : `${mm}개월`;
}

// 이름 가리기: '박하늘' → '박○○' (피그마 '김OO' 표기)
export function maskName(name) {
  const s = String(name || '');
  return s ? `${s[0]}○○` : '○○○';
}

// 피그마 WF/Person Row의 동그라미 자리
export function avatar(size = '') {
  return h('span', { class: `avatar${size ? ` ${size}` : ''}`, 'aria-hidden': 'true' });
}
