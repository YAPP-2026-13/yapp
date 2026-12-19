/* SOLO EXCHANGE — 크리스마스 노동거래소 (해커톤 MVP 프로토타입)
 * 빌드 없는 바닐라 JS SPA. 상태는 localStorage에 저장, 실제 결제·서버 없음. */
(() => {
  const KEY = 'solo-exchange-state';
  const DEMO_NOW = new Date('2026-12-19T12:00:00');
  const AREAS = ['성수', '홍대', '강남', '잠실', '신촌'];
  const CATS = ['카페', '음식점', '판매', '행사'];
  const STAGES = [
    ['recruiting', '모집 중'], ['offered', '지원·보상 제안'], ['pending_owner', '사업주 승인 대기'], ['approved', '승인 완료'],
    ['selected', '최종 근무자 선택'], ['escrowed', '조건 합의·예치'], ['confirmed', '근무 확정'], ['working', '근무 중'],
    ['done', '근무 완료'], ['settled', '정산 완료'],
  ];
  const stageIdx = (s) => STAGES.findIndex(([k]) => k === s);
  const stageName = (s) => (s === 'canceled' ? '취소' : (STAGES.find(([k]) => k === s) || [, s])[1]);

  // ---------- state ----------
  let state = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.version === SEED().version) return s;
    } catch (e) { /* ignore */ }
    return SEED();
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); sync.push(); }
  // 서버 동기화 (선택): /api/yapp/state 가 답하면 SQLite 와 맞추고, 없거나 꺼져 있으면 localStorage 만 쓴다.
  // personaId(역할)는 브라우저마다 따로 두고 서버로 보내지 않는다. 시트·입력 중에는 서버 값으로 바꾸지 않는다.
  const sync = (() => {
    const API = '/api/yapp/state', REV = KEY + ':rev';
    let rev = Number(localStorage.getItem(REV)) || 0, seenAs = null, gen = 0, off = false, busy = false, again = false;
    const ok = (b) => b && typeof b.rev === 'number' && b.state && b.state.version === SEED().version && Array.isArray(b.state.shifts);
    const uiBusy = () => !!(document.querySelector('#sheet-root .sheet, #view form') || document.activeElement?.matches?.('input, textarea, select'));
    async function call(method, body) {
      const r = await fetch(`${API}?as=${encodeURIComponent(state.personaId)}`, { method, cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, b: await r.json().catch(() => null) };
    }
    function adopt(b, as) {
      rev = b.rev; seenAs = as; localStorage.setItem(REV, String(rev));
      state = { ...b.state, personaId: state.personaId };
      localStorage.setItem(KEY, JSON.stringify(state));
      render();
    }
    async function pull() {
      if (off || busy || uiBusy()) return;
      const g = gen, as = state.personaId;
      try {
        const { status, b } = await call('GET');
        if (status !== 200 || !ok(b)) { off = true; return; }
        if (g === gen && !busy && !uiBusy() && as === state.personaId && (b.rev !== rev || seenAs !== as)) adopt(b, as);
      } catch (e) { off = true; }
    }
    async function push() {
      if (off) return;
      if (busy) { again = true; return; }
      busy = true; again = false; gen++;
      const as = state.personaId;
      try {
        const { personaId, ...body } = state;
        const { status, b } = await call('PUT', { rev, state: body });
        if (status === 200 && ok(b)) {
          rev = b.rev; localStorage.setItem(REV, String(rev));
          if (!again && !uiBusy() && as === state.personaId) adopt(b, as); // 역할을 바꿨으면 그 역할 기준 값으로
        } else if (status === 409 && ok(b)) { again = false; adopt(b, as); toast('다른 화면에서 먼저 바뀌어 최신 상태로 맞췄어요'); }
        else off = true;
      } catch (e) { off = true; }
      busy = false;
      if (again) push();
    }
    setTimeout(pull, 0);
    setInterval(pull, 5000);
    window.addEventListener('focus', pull);
    window.addEventListener('hashchange', () => setTimeout(pull, 0));
    return { push, pull };
  })();
  const me = () => state.users[state.personaId];
  const ui = { tab: 'shifts', area: null, cat: null, urgentOnly: false, negoOnly: false, sort: 'total' };

  // ---------- utils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);
  const nowIso = () => new Date(DEMO_NOW.getTime() + (Date.now() % 3600000)).toISOString().slice(0, 16);
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const workHours = (s) => Math.max(0.5, (toMin(s.end) - toMin(s.start) - (+s.breakMin || 0)) / 60);
  const curBonus = (a) => a.offers[a.offers.length - 1].bonus;
  const lastBy = (a) => a.offers[a.offers.length - 1].by;
  const total = (s, bonus = s.bonus) => s.basePay + bonus;
  const hourly = (s, bonus) => total(s, bonus) / workHours(s);
  const dateLabel = (d) => { const x = new Date(d + 'T00:00'); return `${x.getMonth() + 1}/${x.getDate()}(${'일월화수목금토'[x.getDay()]})`; };
  const mask = (name) => (name.length <= 2 ? name[0] + '*' : name[0] + '*'.repeat(name.length - 2) + name.slice(-1));
  const timeAgo = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function dday(deadline) {
    const ms = new Date(deadline) - DEMO_NOW;
    if (ms <= 0) return { text: '마감', hot: true };
    const h = Math.floor(ms / 3600000);
    if (h < 48) return { text: `마감 ${h}시간 전`, hot: true };
    return { text: `마감 D-${Math.ceil(ms / 86400000)}`, hot: false };
  }
  const shiftById = (id) => state.shifts.find((s) => s.id === id);
  const isMine = (s) => s.requesterId === state.personaId;
  const myApplicant = (s) => s.applicants.find((a) => a.workerId === state.personaId);

  // ---------- notifications ----------
  function notify(to, text) {
    [].concat(to).forEach((t) => state.notifications.unshift({ id: uid('n'), to: t, text, at: nowIso(), read: false }));
  }
  function toast(text) {
    const el = $('#toast');
    el.textContent = text; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2600);
  }
  function commit(msg) { save(); render(); if (msg) toast(msg); }

  // ---------- sheet ----------
  function openSheet(html, onMount) {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-bg" data-close><div class="sheet" role="dialog"><div class="grab"></div>${html}</div></div>`;
    root.querySelector('.sheet-bg').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) closeSheet(); });
    onMount && onMount(root.querySelector('.sheet'));
  }
  function closeSheet() { $('#sheet-root').innerHTML = ''; }

  // ---------- header / ticker ----------
  function renderChrome(route) {
    const sel = $('#persona');
    const opts = [['minji', '박민지 · 요청자'], ['junho', '이준호 · 근무자'], ['owner', '사장님 · 사업주']];
    sel.innerHTML = opts.map(([v, l]) => `<option value="${v}" ${v === state.personaId ? 'selected' : ''}>${l}</option>`).join('');
    const unread = state.notifications.some((n) => n.to === state.personaId && !n.read);
    $('#bell-dot').hidden = !unread;
    document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === route));
    $('#app').classList.toggle('external', route === 'owner');

    const open = state.shifts.filter((s) => stageIdx(s.status) < stageIdx('confirmed'));
    const avg = open.reduce((t, s) => t + total(s, s.applicants.length ? Math.max(s.bonus, ...s.applicants.map(curBonus)) : s.bonus), 0) / (open.length || 1);
    const hist = [...state.priceHistory, Math.round(avg / 1000)];
    const prev = hist[hist.length - 2];
    const chg = ((hist[hist.length - 1] - prev) / prev) * 100;
    const min = Math.min(...hist) - 2, max = Math.max(...hist) + 2;
    const pts = hist.map((v, i) => `${(i / (hist.length - 1)) * 200},${34 - ((v - min) / (max - min)) * 30 - 2}`).join(' ');
    $('#ticker').innerHTML = `
      <div class="tk-main"><span class="tk-label">12/24–25 대타 평균 제안 총보상</span>
        <span class="tk-val num">${won(avg)}<span class="tk-chg">${chg >= 0 ? '▲' : '▼'} ${Math.abs(chg).toFixed(1)}%</span></span></div>
      <svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="0,34 ${pts} 200,34" fill="rgba(255,138,155,.12)" stroke="none"/>
        <polyline points="${pts}" fill="none" stroke="#ff8a9b" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>
      <div class="tk-note">제안가 기준<br/>가상 데이터</div>`;
  }

  // ---------- components ----------
  function shiftCard(s) {
    const d = dday(s.deadline);
    const best = s.applicants.length ? Math.max(...s.applicants.map(curBonus)) : null;
    return `<a class="card" href="#/shift/${s.id}">
      <div class="card-top"><div class="grow"><div class="store">${esc(s.store)}</div>
        <div class="meta">${dateLabel(s.date)} ${s.start}–${s.end} · ${esc(s.area)} ${s.distanceKm}km</div></div>
        <span class="dday ${d.hot ? '' : 'calm'}">${d.text}</span></div>
      <div class="tags"><span class="tag">${esc(s.category)}</span>
        ${s.urgent ? '<span class="tag red">긴급</span>' : ''}
        ${s.negotiable ? '<span class="tag gold">보상 협상 가능</span>' : '<span class="tag gray">고정 보상</span>'}
        <span class="tag gray">지원 ${s.applicants.length}명</span>
        ${s.status !== 'recruiting' && s.status !== 'offered' ? `<span class="tag red">${stageName(s.status)}</span>` : ''}</div>
      <div class="price-row"><div class="price-break">기본 급여 <b class="num">${won(s.basePay)}</b><br/>
        추가 보상 <span class="plus num">+${won(s.bonus)}</span>${best && best !== s.bonus ? ` <span class="num">(최고 제안 ${won(best)})</span>` : ''}</div>
        <div class="total"><div class="lbl">총보상</div><div class="val num">${won(total(s))}</div>
        <div class="hr num">시급 환산 ${won(hourly(s, s.bonus))}</div></div></div></a>`;
  }
  function workerCard(w) {
    return `<a class="card" href="#/worker/${w.id}"><div class="row"><div class="avatar">${esc(w.name[0])}</div>
      <div class="grow"><div class="store">${esc(w.name)} <span class="star">★ ${w.rating}</span></div>
      <div class="meta">${esc(w.exp)} · ${esc(w.area)}</div></div>
      <div class="total"><div class="lbl">희망 시급</div><div class="val num" style="font-size:17px">${won(w.wantHourly)}</div></div></div>
      <div class="tags">${w.slots.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}
        ${w.categories.map((c) => `<span class="tag gray">${esc(c)}</span>`).join('')}
        <span class="tag gold">${esc(w.mode)}</span></div></a>`;
  }
  function progress(s) {
    const i = stageIdx(s.status);
    return `<div class="steps">${STAGES.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <div class="step-label">${stageName(s.status)} <span>· ${i + 1}/${STAGES.length}단계${STAGES[i + 1] ? ` → 다음: ${STAGES[i + 1][1]}` : ''}</span></div>`;
  }
  function appStatus(s, a) {
    if (s.selectedApplicantId === a.id) return '<span class="status sel">최종 선택</span>';
    if (a.ownerApproved === true) return '<span class="status ok">승인</span>';
    if (a.ownerApproved === false) return '<span class="status no">거절</span>';
    return `<span class="status wait">${s.shared ? '승인 대기' : '미요청'}</span>`;
  }
  const offerLog = (a) => `<div class="offer-log">${a.offers.map((o) => `<div><span class="who">${o.by === 'worker' ? '지원자' : '요청자'}</span>추가 보상 <b class="num">${won(o.bonus)}</b> <span style="color:var(--ink-3)">${timeAgo(o.at)}</span></div>`).join('')}</div>`;

  // ---------- views ----------
  function viewHome() {
    if (state.personaId === 'owner') return viewOwnerHome();
    let list = state.shifts.filter((s) => s.status !== 'canceled');
    if (ui.area) list = list.filter((s) => s.area === ui.area);
    if (ui.cat) list = list.filter((s) => s.category === ui.cat);
    if (ui.urgentOnly) list = list.filter((s) => s.urgent);
    if (ui.negoOnly) list = list.filter((s) => s.negotiable);
    const sorters = {
      total: (a, b) => total(b) - total(a),
      hourly: (a, b) => hourly(b, b.bonus) - hourly(a, a.bonus),
      deadline: (a, b) => new Date(a.deadline) - new Date(b.deadline),
      near: (a, b) => a.distanceKm - b.distanceKm,
    };
    list.sort(sorters[ui.sort]);
    const chip = (key, val, label, cls = '') => `<button class="chip ${cls} ${ui[key] === val ? 'on' : ''}" data-chip="${key}" data-val="${esc(val)}">${label}</button>`;
    const body = {
      shifts: `<div class="chips">${chip('urgentOnly', true, '🔥 긴급', 'hot')}${chip('negoOnly', true, '협상 가능')}
          ${AREAS.map((a) => chip('area', a, a)).join('')}</div>
        <div class="chips" style="padding-top:2px">${CATS.map((c) => chip('cat', c, c)).join('')}</div>
        <div class="sortbar"><span>대타 ${list.length}건</span>
          <select id="sort">${[['total', '높은 총보상순'], ['hourly', '시급순'], ['deadline', '마감 임박순'], ['near', '가까운순']].map(([v, l]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${list.map(shiftCard).join('') || '<div class="empty"><b>🎄</b>조건에 맞는 대타가 없어요</div>'}`,
      workers: `<p class="page-sub" style="margin:12px 0">크리스마스에 일할 수 있는 사람들이에요. 직접 근무를 제안할 수 있어요.</p>${state.workers.map(workerCard).join('')}`,
      urgent: `<div class="note warn" style="margin:12px 0">P1 미리보기 · 사업주의 긴급 호출 요청이에요. 수락 후 사업주 확정 시 거래가 성립해요.</div>
        ${state.urgent.map((e) => `<div class="card urgent-card"><div class="card-top"><div><div class="store"><span class="pulse"></span>${esc(e.store)}</div>
          <div class="meta">${esc(e.start)} 시작 · ${e.hours}시간 · ${esc(e.task)} · 도착 ${esc(e.arrival)}</div></div><span class="dday">응답 ${esc(e.respondBy)}</span></div>
          <div class="price-row"><div class="price-break">기본 <b class="num">${won(e.basePay)}</b><br/>긴급 추가 <span class="plus num">+${won(e.urgentBonus)}</span></div>
          <div class="total"><div class="lbl">총보상</div><div class="val num">${won(e.basePay + e.urgentBonus)}</div></div></div>
          <div class="btn-row" style="margin-top:12px">${e.accepted ? '<button class="btn ghost" disabled>수락함 · 사업주 확정 대기</button>' : `<button class="btn ghost sm" data-act="urgent-pass" data-id="${e.id}">패스</button><button class="btn red" data-act="urgent-accept" data-id="${e.id}">지금 갈 수 있어요</button>`}</div></div>`).join('')}`,
    }[ui.tab];
    return `<div class="seg">${[['shifts', '대타 목록', state.shifts.length], ['workers', '근무 가능 인력', state.workers.length], ['urgent', '긴급 요청', state.urgent.length]]
      .map(([k, l, n]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}">${l}<span class="cnt">${n}</span></button>`).join('')}</div>${body}
      <div class="footer-reset"><button data-act="reset">데모 데이터 초기화</button></div>`;
  }

  function viewOwnerHome() {
    const shared = state.shifts.filter((s) => s.shared);
    return `<h1 class="page">사업주 모드</h1><p class="page-sub">사업주는 앱 설치 없이 요청자가 보낸 승인 링크로 들어와요. 데모에선 받은 링크를 여기 모아뒀어요.</p>
      ${shared.length ? shared.map((s) => `<a class="card" href="#/owner/${s.ownerToken}"><div class="card-top"><div><div class="store">${esc(s.store)}</div>
        <div class="meta">${dateLabel(s.date)} ${s.start}–${s.end} · 지원자 ${s.applicants.length}명</div></div>${appStatusBadge(s)}</div></a>`).join('')
        : '<div class="empty"><b>📭</b>아직 받은 승인 요청 링크가 없어요.<br/>박민지로 전환해 지원자 목록에서 "승인 링크 공유"를 눌러보세요.</div>'}
      <div class="section-title">근무 가능 인력 (P2 사업주 인력 탐색 미리보기)</div>${state.workers.map(workerCard).join('')}`;
  }
  const appStatusBadge = (s) => {
    const pend = s.applicants.filter((a) => a.ownerApproved === null).length;
    return pend ? `<span class="status wait">검토 ${pend}명</span>` : '<span class="status ok">검토 완료</span>';
  };

  function viewShift(id) {
    const s = shiftById(id);
    if (!s) return '<div class="empty"><b>🤔</b>없는 대타예요</div>';
    const d = dday(s.deadline);
    const mine = isMine(s);
    const my = myApplicant(s);
    const best = s.applicants.length ? Math.max(...s.applicants.map(curBonus)) : null;
    let head = `<button class="back" data-act="back">← 뒤로</button>
      <div class="hero"><div class="store">${esc(s.store)}</div><div class="meta">${esc(s.address)} · ${s.distanceKm}km</div>
        <div class="tags"><span class="tag">${esc(s.category)}</span>${s.urgent ? '<span class="tag red">긴급</span>' : ''}<span class="tag">${d.text}</span><span class="tag">지원 ${s.applicants.length}명</span></div>
        <div class="calc"><div class="calc-line"><span>기본 급여<small>사업주 지급</small></span><span class="num">${won(s.basePay)}</span></div>
          <div class="calc-line"><span>추가 보상<small>요청자 지급 · 예치</small></span><span class="num">+ ${won(s.bonus)}</span></div>
          <div class="calc-line sum"><span>총보상</span><span class="num">${won(total(s))}</span></div>
          <div class="calc-line"><span>실근무 ${workHours(s)}시간 · 시급 환산</span><span class="num">${won(hourly(s, s.bonus))}</span></div>
          ${best !== null ? `<div class="calc-line"><span>현재 최고 추가 보상 제안</span><span class="num">${won(best)}</span></div>` : ''}</div></div>`;
    const info = `<div class="section-title">근무 정보</div><div class="card"><dl class="kv">
      <dt>근무 일시</dt><dd>${dateLabel(s.date)} ${s.start}–${s.end} (휴게 ${s.breakMin}분)</dd>
      <dt>업무</dt><dd>${esc(s.task)}</dd><dt>필요 경험</dt><dd>${esc(s.exp)}</dd>
      <dt>보상 협상</dt><dd>${s.negotiable ? '추가 보상 제안 허용' : '최초 조건만 수락 가능'}</dd>
      <dt>모집 마감</dt><dd>${timeAgo(s.deadline)}</dd>${s.etc ? `<dt>기타</dt><dd>${esc(s.etc)}</dd>` : ''}</dl>
      <div class="note">기본 급여는 사업주가 지급하는 법정·계약상 임금이에요. 경매 대상은 추가 보상과 근무 조건뿐이에요.</div></div>`;

    if (mine) return head + `<div class="section-title">거래 진행</div><div class="card">${progress(s)}</div>` + requesterPanel(s) + info;

    let cta = '';
    if (state.personaId === 'owner') cta = `<div class="sticky-cta"><a class="btn" href="#/owner/${s.ownerToken}">사업주 승인 페이지로</a></div>`;
    else if (my) {
      cta = `<div class="section-title">내 지원</div><div class="card"><div class="card-top"><b>내 제안</b>${appStatus(s, my)}</div>${offerLog(my)}
        ${lastBy(my) === 'requester' && !s.selectedApplicantId ? `<div class="note warn">요청자가 ${won(curBonus(my))}로 역제안했어요.</div>
          <div class="btn-row" style="margin-top:10px"><button class="btn ghost" data-act="rebid" data-id="${s.id}">재제안</button><button class="btn" data-act="accept-counter" data-id="${s.id}">역제안 수락</button></div>` : ''}
        ${s.selectedApplicantId === my.id ? workerConfirmBlock(s) : s.selectedApplicantId ? '<div class="note">다른 지원자가 최종 선택됐어요.</div>'
          : `<div class="btn-row" style="margin-top:10px"><button class="btn ghost" data-act="withdraw" data-id="${s.id}">지원 취소</button>${s.negotiable ? `<button class="btn ghost" data-act="rebid" data-id="${s.id}">보상 재제안</button>` : ''}</div>`}</div>`;
    } else if (stageIdx(s.status) >= stageIdx('selected')) cta = '<div class="note">모집이 마감된 대타예요.</div>';
    else cta = `<div class="sticky-cta"><button class="btn red" data-act="apply" data-id="${s.id}">${s.negotiable ? '지원하고 보상 제안하기' : '이 조건으로 지원하기'}</button></div>`;
    return head + info + cta;
  }

  function workerConfirmBlock(s) {
    const a = s.applicants.find((x) => x.id === s.selectedApplicantId);
    if (s.status === 'selected') return '<div class="note warn">🎉 대타 근무자로 선택됐어요! 요청자가 추가 보상을 예치하면 동의할 수 있어요.</div>';
    if (s.status === 'escrowed') return `<div class="note warn">요청자가 추가 보상 ${won(curBonus(a))}을 예치했어요. 조건을 확인하고 동의하면 근무가 확정돼요.</div>
      <div style="margin-top:10px"><a class="btn red" href="#/confirm/${s.id}">조건 확인하고 동의하기</a></div>`;
    return `<div class="note">${stageName(s.status)} · <a href="#/confirm/${s.id}" style="text-decoration:underline">거래 내역 보기</a></div>`;
  }

  function requesterPanel(s) {
    const apps = s.applicants;
    const shareUrl = `${location.href.split('#')[0]}#/owner/${s.ownerToken}`;
    const approved = apps.filter((a) => a.ownerApproved === true);
    let actions = '';
    const st = stageIdx(s.status);
    if (st <= stageIdx('approved')) {
      actions += `<div class="section-title">사업주 승인 링크 <span style="font-weight:500;color:var(--ink-3)">S09</span></div><div class="card">
        <p style="margin:0 0 10px;font-size:13px;color:var(--ink-2)">사장님께 링크를 보내면 앱 설치 없이 지원자를 복수 승인할 수 있어요. 새 지원자도 같은 링크에서 확인돼요.</p>
        <div class="link-box"><input class="input" readonly value="${esc(shareUrl)}" id="share-url"/><button class="btn sm" data-act="share" data-id="${s.id}">${s.shared ? '다시 복사' : '복사·요청'}</button></div>
        ${s.shared ? '<div class="hint">✓ 승인 요청을 보냈어요. 사업주로 전환해서 승인해보세요.</div>' : ''}</div>`;
    }
    if (st >= stageIdx('approved') && st < stageIdx('selected') && approved.length) {
      actions += `<div class="sticky-cta"><button class="btn red" data-act="select" data-id="${s.id}">승인된 ${approved.length}명 중 최종 선택하기</button></div>`;
    }
    if (st >= stageIdx('selected')) actions += `<div class="sticky-cta"><a class="btn ${s.status === 'selected' ? 'red' : ''}" href="#/confirm/${s.id}">${s.status === 'selected' ? '조건 합의 · 추가 보상 예치하기' : '거래 확정 페이지 보기'}</a></div>`;
    return `<div class="section-title">지원자 비교 <span style="font-weight:500;color:var(--ink-3)">${apps.length}명 · 지원자 간 정보는 서로 비공개</span></div>
      <div class="card" style="padding:6px 12px">${apps.length ? `<table class="cmp"><thead><tr><th>지원자</th><th>경력</th><th style="text-align:right">추가 보상</th><th>승인</th></tr></thead><tbody>
        ${apps.map((a) => `<tr data-act="applicant" data-id="${s.id}" data-aid="${a.id}" style="cursor:pointer"><td><b>${esc(a.name)}</b><div class="star">★ ${a.rating}</div></td>
          <td style="color:var(--ink-2)">${esc(a.exp)}</td><td style="text-align:right" class="num"><b>${won(curBonus(a))}</b>
          <div style="font-size:11px;color:${curBonus(a) > s.bonus ? 'var(--up)' : 'var(--ink-3)'}">${curBonus(a) > s.bonus ? '▲' + won(curBonus(a) - s.bonus) : '최초 조건'}${lastBy(a) === 'requester' ? ' · 역제안' : ''}</div></td>
          <td>${appStatus(s, a)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty"><b>⏳</b>아직 지원자가 없어요</div>'}</div>
      <div class="hint">행을 누르면 지원자 상세 · 역제안을 할 수 있어요. 낙찰은 최저가 자동 선정 없이 직접 선택해요.</div>${actions}`;
  }

  function sheetApplicant(s, a) {
    const canCounter = s.negotiable && !s.selectedApplicantId;
    openSheet(`<div class="row"><div class="avatar">${esc(a.name[0])}</div><div class="grow"><h3>${esc(a.name)}</h3><div class="meta">${esc(a.exp)} · <span class="star">★ ${a.rating}</span></div></div>${appStatus(s, a)}</div>
      ${a.message ? `<div class="note">“${esc(a.message)}”</div>` : ''}
      <div class="section-title">제안 이력</div>${offerLog(a)}
      <div class="section-title">이 지원자로 확정 시</div><div class="card"><dl class="kv"><dt>기본 급여</dt><dd class="num">${won(s.basePay)}</dd><dt>추가 보상</dt><dd class="num">${won(curBonus(a))} (내가 예치)</dd><dt>총보상</dt><dd class="num">${won(total(s, curBonus(a)))}</dd></dl></div>
      ${canCounter ? `<div class="section-title">역제안</div><div class="row"><input class="input num" id="counter" type="number" step="1000" value="${Math.max(s.bonus, curBonus(a) - 5000)}"/><button class="btn sm" data-sheet-act="counter">보내기</button></div>` : ''}
      <button class="btn ghost" style="margin-top:14px" data-close>닫기</button>`, (el) => {
      el.addEventListener('click', (e) => {
        if (e.target.dataset.sheetAct === 'counter') {
          const v = +$('#counter', el).value;
          if (!v || v < 0) return toast('금액을 확인해주세요');
          a.offers.push({ by: 'requester', bonus: v, at: nowIso() });
          notify(a.workerId, `새로운 보상이 제안됐어요. (${s.store} · ${won(v)})`);
          closeSheet(); commit(`${a.name}님께 역제안 ${won(v)}을 보냈어요`);
        }
        if (e.target.hasAttribute('data-close')) closeSheet();
      });
    });
  }

  function sheetBid(s, mode) {
    const my = myApplicant(s);
    const start = my ? curBonus(my) : s.bonus;
    const maxB = Math.max(s.bonus * 3, s.bonus + 60000);
    openSheet(`<h3>${mode === 'apply' ? '대타 지원' : '보상 재제안'}</h3><p class="page-sub">${esc(s.store)} · ${dateLabel(s.date)} ${s.start}–${s.end}</p>
      ${s.negotiable ? `<div class="bid"><div style="text-align:center;font-size:12px;color:var(--ink-3)">희망 추가 보상</div>
        <div class="bid-val num" id="bid-val"></div><div class="bid-delta" id="bid-delta"></div>
        <input type="range" id="bid" min="${s.bonus}" max="${maxB}" step="1000" value="${start}"/>
        <div class="bid-scale num"><span>최초 ${won(s.bonus)}</span><span>${won(maxB)}</span></div>
        <div class="note" id="bid-total" style="margin-top:12px"></div></div>`
        : `<div class="note">이 대타는 보상 협상이 없어요. 추가 보상 ${won(s.bonus)} 조건으로 지원해요.</div>`}
      ${mode === 'apply' ? `<div class="field" style="margin-top:14px"><label>한마디 <span class="opt">선택</span></label><textarea id="bid-msg" placeholder="관련 경험이나 도착 가능 시간을 적어주세요"></textarea></div>` : ''}
      <div class="btn-row" style="margin-top:14px"><button class="btn ghost" data-close>취소</button><button class="btn red" data-sheet-act="submit">${mode === 'apply' ? '지원하기' : '재제안 보내기'}</button></div>
      <div class="hint">재제안은 최종 확정 전까지 가능해요. 다른 지원자는 내 제안을 볼 수 없어요.</div>`, (el) => {
      const upd = () => {
        const v = +($('#bid', el)?.value ?? s.bonus);
        if (!$('#bid-val', el)) return;
        $('#bid-val', el).textContent = won(v);
        const dd = $('#bid-delta', el);
        dd.className = 'bid-delta ' + (v > s.bonus ? 'up' : 'same');
        dd.textContent = v > s.bonus ? `▲ 최초 조건보다 ${won(v - s.bonus)}` : '최초 조건 그대로 수락';
        $('#bid-total', el).innerHTML = `기본 ${won(s.basePay)} + 추가 ${won(v)} = <b class="num" style="color:var(--ink)">총 ${won(total(s, v))}</b> · 시급 환산 ${won(hourly(s, v))}`;
      };
      $('#bid', el)?.addEventListener('input', upd); upd();
      el.addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-close')) return closeSheet();
        if (e.target.dataset.sheetAct !== 'submit') return;
        const v = +($('#bid', el)?.value ?? s.bonus);
        const u = me();
        if (mode === 'apply') {
          s.applicants.push({ id: uid('a'), workerId: u.id, name: u.name, exp: u.exp, rating: u.rating, message: $('#bid-msg', el).value.trim(),
            offers: [{ by: 'worker', bonus: v, at: nowIso() }], ownerApproved: null, appliedAt: nowIso() });
          if (s.status === 'recruiting') s.status = 'offered';
          notify(s.requesterId, `새로운 대타 지원자가 있어요. (${u.name} · 추가 보상 ${won(v)})`);
          if (s.shared) notify('owner', `대타 승인 요청이 도착했어요. (${s.store} · 신규 지원자)`);
          closeSheet(); commit('지원 완료! 요청자에게 알림을 보냈어요');
        } else {
          myApplicant(s).offers.push({ by: 'worker', bonus: v, at: nowIso() });
          notify(s.requesterId, `새로운 보상이 제안됐어요. (${u.name} · ${won(v)})`);
          closeSheet(); commit('재제안을 보냈어요');
        }
      });
    });
  }

  function sheetSelect(s) {
    const approved = s.applicants.filter((a) => a.ownerApproved === true);
    openSheet(`<h3>최종 근무자 선택</h3><p class="page-sub">사장님이 승인한 지원자 중 한 명을 골라주세요. 근무자가 조건에 동의해야 확정돼요.</p>
      ${approved.map((a, i) => `<label class="check-row"><input type="radio" name="pick" value="${a.id}" ${i === 0 ? 'checked' : ''}/>
        <div class="grow"><b>${esc(a.name)}</b> <span class="star">★ ${a.rating}</span><div class="meta">${esc(a.exp)}</div></div>
        <div class="total"><div class="lbl">추가 보상</div><b class="num">${won(curBonus(a))}</b></div></label>`).join('')}
      <div class="btn-row" style="margin-top:14px"><button class="btn ghost" data-close>취소</button><button class="btn red" data-sheet-act="pick">선택하기</button></div>`, (el) => {
      el.addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-close')) return closeSheet();
        if (e.target.dataset.sheetAct !== 'pick') return;
        const aid = el.querySelector('input[name=pick]:checked').value;
        const a = s.applicants.find((x) => x.id === aid);
        s.selectedApplicantId = aid; s.status = 'selected';
        notify(a.workerId, `대타 근무자로 선택됐어요. (${s.store})`);
        closeSheet(); commit(`${a.name}님을 최종 선택했어요. 이제 추가 보상을 예치해주세요`);
        location.hash = `#/confirm/${s.id}`;
      });
    });
  }

  function viewConfirm(id) {
    const s = shiftById(id);
    if (!s || !s.selectedApplicantId) return '<div class="empty"><b>🤔</b>확정할 거래가 없어요</div>';
    const a = s.applicants.find((x) => x.id === s.selectedApplicantId);
    const b = curBonus(a);
    const mine = isMine(s), iAmWorker = a.workerId === state.personaId;
    const st = stageIdx(s.status);
    const flow = (k) => (st >= stageIdx(k) ? 'on' : '');
    let cta = '';
    if (mine && s.status === 'selected') cta = `<button class="btn red" data-act="escrow" data-id="${s.id}">추가 보상 ${won(b)} 예치하기 (모의)</button>`;
    else if (mine && s.status === 'escrowed') cta = '<button class="btn ghost" disabled>근무자 동의 대기 중</button>';
    else if (iAmWorker && s.status === 'escrowed') cta = `<label class="check-row" style="border:0"><input type="checkbox" id="agree"/><span style="font-size:13px">근무 일시·업무·보상 조건을 확인했고 이에 동의합니다.</span></label><button class="btn red" data-act="agree" data-id="${s.id}">동의하고 근무 확정</button>`;
    else if (iAmWorker && s.status === 'selected') cta = '<button class="btn ghost" disabled>요청자 예치 대기 중</button>';
    else if (s.status === 'confirmed') cta = `<button class="btn" data-act="advance" data-id="${s.id}">근무 시작 (출근 인증 · 데모)</button>`;
    else if (s.status === 'working') cta = `<button class="btn" data-act="advance" data-id="${s.id}">근무 완료 확인 (사업주·근무자 · 데모)</button>`;
    else if (s.status === 'done') cta = `<button class="btn gold" data-act="advance" data-id="${s.id}">추가 보상 지급 · 정산 (데모)</button>`;
    else if (s.status === 'settled') cta = '<div class="note" style="text-align:center;font-size:14px">🎄 정산 완료! 누군가의 휴일이 누군가의 수익이 됐어요.</div>';
    return `<button class="back" data-act="back">← 뒤로</button><h1 class="page">거래 확정</h1><p class="page-sub">${esc(s.store)} · ${dateLabel(s.date)} ${s.start}–${s.end}</p>
      <div class="card">${progress(s)}</div>
      <div class="section-title">계약 조건</div><div class="card"><dl class="kv">
        <dt>대타 요청자</dt><dd>${esc(state.users[s.requesterId]?.name || '요청자')}</dd><dt>근무자</dt><dd>${esc(a.name)} ★ ${a.rating}</dd>
        <dt>사업주 승인</dt><dd>✓ 승인 완료</dd><dt>업무</dt><dd>${esc(s.task)}</dd>
        <dt>기본 급여</dt><dd class="num">${won(s.basePay)} <span style="color:var(--ink-3);font-weight:500">· 사업주 → 근무자</span></dd>
        <dt>추가 보상</dt><dd class="num">${won(b)} <span style="color:var(--ink-3);font-weight:500">· 요청자 → 근무자</span></dd>
        <dt>총보상</dt><dd class="num" style="font-size:17px">${won(total(s, b))}</dd></dl></div>
      <div class="section-title">추가 보상 예치 (모의)</div><div class="escrow-box">
        <div class="escrow-flow"><div class="${flow('escrowed')}">요청자<br/>결제</div><span class="arrow">→</span><div class="${flow('escrowed')}">플랫폼<br/>예치</div><span class="arrow">→</span><div class="${flow('done')}">근무 완료<br/>확인</div><span class="arrow">→</span><div class="${flow('settled')}">근무자<br/>지급</div></div>
        <div class="note">MVP는 예치·동의만 시뮬레이션하며 실제 결제는 일어나지 않아요. 사업주 승인 취소 시 예치금은 전액 환불돼요.</div></div>
      <div class="sticky-cta">${cta}</div>`;
  }

  function viewOwner(token) {
    const s = state.shifts.find((x) => x.ownerToken === token);
    if (!s) return '<div class="empty"><b>🔗</b>유효하지 않은 링크예요</div>';
    const authed = sessionStorage.getItem('owner-auth-' + token);
    const head = `<div class="ext-banner">🔗 외부 공유 페이지 · ${esc(state.users[s.requesterId]?.name || '요청자')}님이 보낸 대타 승인 요청</div>
      <h1 class="page">${esc(s.store)}</h1><p class="page-sub">${dateLabel(s.date)} ${s.start}–${s.end} · ${esc(s.task)}</p>`;
    if (!authed) {
      return head + `<div class="card"><b>간편 인증</b><p style="font-size:13px;color:var(--ink-2)">사업장 확인을 위해 등록된 연락처 뒷자리 4자리를 입력해주세요.</p>
        <div class="row"><input class="input num" id="owner-pin" inputmode="numeric" maxlength="4" placeholder="데모: 아무 숫자 4자리"/><button class="btn sm" data-act="owner-auth" data-id="${token}">확인</button></div></div>`;
    }
    const decided = stageIdx(s.status) >= stageIdx('selected');
    const sel = s.applicants.find((a) => a.id === s.selectedApplicantId);
    return head + `<div class="card"><dl class="kv"><dt>기본 급여</dt><dd class="num">${won(s.basePay)} (사업주 지급)</dd><dt>필요 경험</dt><dd>${esc(s.exp)}</dd><dt>진행 상태</dt><dd>${stageName(s.status)}</dd></dl></div>
      <div class="section-title">지원자 ${s.applicants.length}명 <span style="font-weight:500;color:var(--ink-3)">승인에 필요한 최소 정보만 보여요</span></div>
      <div class="card" style="padding:4px 14px">${s.applicants.map((a) => `<label class="check-row"><input type="checkbox" class="own-chk" value="${a.id}" ${a.ownerApproved ? 'checked' : ''} ${decided ? 'disabled' : ''}/>
        <div class="grow"><b>${esc(mask(a.name))}</b> <span class="star">★ ${a.rating}</span><div class="meta">${esc(a.exp)}</div></div>${appStatus(s, a)}</label>`).join('') || '<div class="empty">아직 지원자가 없어요</div>'}</div>
      ${decided ? `<div class="note" style="margin-top:12px">✓ 최종 근무자: <b>${esc(sel ? mask(sel.name) : '-')}</b> · ${stageName(s.status)}</div>`
        : `<div class="sticky-cta"><div class="btn-row"><button class="btn ghost" data-act="owner-reject" data-id="${s.id}">전체 거절</button><button class="btn" data-act="owner-approve" data-id="${s.id}">선택한 지원자 승인</button></div>
        <div class="hint" style="text-align:center">여러 명을 승인할 수 있어요. 최종 선택은 요청자가 승인된 인원 중에서 해요.</div></div>`}`;
  }

  function viewRegister() {
    return `<h1 class="page">무엇을 등록할까요?</h1><p class="page-sub">같은 계정으로 요청자·근무자 역할을 오갈 수 있어요.</p>
      <div class="menu-grid"><a class="menu-item primary" href="#/new/shift"><span class="ic">🎅</span><div><b>대타 요청</b><small>크리스마스 근무를 넘기고 휴일 확보</small></div></a>
        <a class="menu-item" href="#/new/avail"><span class="ic">🕒</span><div><b>근무 가능 시간</b><small>시간을 올리고 제안 받기</small></div></a>
        <div class="menu-item disabled"><span class="ic">🛎</span><div><b>대기 가능 시간</b><small>P1 · 사전 대기 계약</small></div></div>
        <div class="menu-item disabled"><span class="ic">🚨</span><div><b>긴급 요청</b><small>P1 · 사업주 즉시 호출</small></div></div></div>`;
  }

  function viewNewShift() {
    const toggles = (name, items, checked) => `<div class="toggle-group">${items.map((v) => `<label><input type="radio" name="${name}" value="${v}" ${v === checked ? 'checked' : ''}/><span>${v}</span></label>`).join('')}</div>`;
    return `<button class="back" data-act="back">← 뒤로</button><h1 class="page">대타 요청 등록</h1><p class="page-sub">근무 일자는 12월 24–25일로 고정돼요.</p>
      <form id="f-shift">
        <div class="field"><label>사업장명<span class="req">*</span></label><input class="input" name="store" required placeholder="예) 스노우볼 커피 성수점"/></div>
        <div class="grid2"><div class="field"><label>지역<span class="req">*</span></label><select name="area">${AREAS.map((a) => `<option>${a}</option>`).join('')}</select></div>
          <div class="field"><label>주소<span class="req">*</span></label><input class="input" name="address" required placeholder="도로명 주소"/></div></div>
        <div class="field"><label>업종<span class="req">*</span></label>${toggles('category', CATS, '카페')}</div>
        <div class="field"><label>근무 일자</label>${toggles('date', ['2026-12-24', '2026-12-25'], '2026-12-25').replaceAll('>2026-12-24<', '>12/24 (목)<').replaceAll('>2026-12-25<', '>12/25 (금)<')}</div>
        <div class="grid3"><div class="field"><label>시작<span class="req">*</span></label><input class="input" type="time" name="start" value="10:00" required/></div>
          <div class="field"><label>종료<span class="req">*</span></label><input class="input" type="time" name="end" value="18:00" required/></div>
          <div class="field"><label>휴게(분)</label><input class="input num" type="number" name="breakMin" value="60" min="0" step="10"/></div></div>
        <div class="field"><label>업무 내용<span class="req">*</span></label><input class="input" name="task" required placeholder="예) 음료 제조, 홀 정리"/></div>
        <div class="field"><label>필요 경험<span class="req">*</span></label><input class="input" name="exp" required placeholder="예) 바리스타 6개월 이상"/></div>
        <div class="grid2"><div class="field"><label>기본 급여<span class="req">*</span></label><input class="input num" type="number" name="basePay" value="75000" step="1000" required/><div class="hint">사업주 지급 · 사업주와 합의된 금액</div></div>
          <div class="field"><label>추가 보상<span class="opt">요청자 지급</span></label><input class="input num" type="number" name="bonus" value="20000" step="1000"/><div class="hint">확정 시 예치돼요</div></div></div>
        <div class="field"><label>보상 협상<span class="req">*</span></label>${toggles('negotiable', ['제안 허용', '고정'], '제안 허용')}</div>
        <div class="field"><label>모집 마감<span class="req">*</span></label><input class="input" type="datetime-local" name="deadline" value="2026-12-23T18:00" required/></div>
        <div class="field"><label>기타<span class="opt">선택</span></label><textarea name="etc" placeholder="복장, 준비물, 유의사항"></textarea></div>
        <label class="check-row" style="border:0;padding-top:0"><input type="checkbox" name="ownerOk" required/><span style="font-size:13px">기본 급여는 사업주와 협의된 금액이에요. (미협의 급여는 확정 정보로 표시되지 않아요)</span></label>
        <div class="sticky-cta"><button class="btn red" type="submit">대타 요청 올리기</button></div></form>`;
  }

  function viewNewAvail() {
    const mine = state.workers.find((w) => w.id === state.personaId);
    const hours = Array.from({ length: 16 }, (_, i) => i + 8);
    const chk = (name, items, sel = []) => `<div class="toggle-group">${items.map((v) => `<label><input type="checkbox" name="${name}" value="${v}" ${sel.includes(v) ? 'checked' : ''}/><span>${v}</span></label>`).join('')}</div>`;
    const rad = (name, items, sel) => `<div class="toggle-group">${items.map((v) => `<label><input type="radio" name="${name}" value="${v}" ${v === sel ? 'checked' : ''}/><span>${v}</span></label>`).join('')}</div>`;
    return `<button class="back" data-act="back">← 뒤로</button><h1 class="page">근무 가능 시간 등록</h1><p class="page-sub">등록하면 기본 필터로 쓰이고, 공개 시 알바생·사업주가 직접 제안할 수 있어요.</p>
      <form id="f-avail">
        <div class="field"><label>12/24 가능 시간<span class="opt">시간 단위 다중 선택</span></label>${chk('h24', hours.map((h) => `${h}시`), ['14시', '15시', '16시', '17시', '18시'])}</div>
        <div class="field"><label>12/25 가능 시간</label>${chk('h25', hours.map((h) => `${h}시`), ['9시', '10시', '11시', '12시', '13시', '14시', '15시', '16시', '17시', '18시'])}</div>
        <div class="field"><label>최소 근무 시간</label>${rad('minHours', ['1시간', '2시간', '4시간', '6시간'], '4시간')}</div>
        <div class="grid2"><div class="field"><label>활동 지역</label><select name="area">${AREAS.map((a) => `<option>${a}</option>`).join('')}</select></div>
          <div class="field"><label>이동 거리</label><select name="dist"><option>3km</option><option selected>5km</option><option>10km</option></select></div></div>
        <div class="field"><label>업무 유형</label>${chk('cats', CATS, mine ? mine.categories : ['카페'])}</div>
        <div class="field"><label>업무 경험</label><input class="input" name="exp" value="${esc(me().exp || '')}" placeholder="예) 카페 1년"/></div>
        <div class="field"><label>희망 보상 (최소 시급)</label><input class="input num" type="number" name="wantHourly" value="${mine ? mine.wantHourly : 13000}" step="500"/></div>
        <div class="field"><label>근무 방식</label>${rad('mode', ['일반', '대기', '모두 가능'], '모두 가능')}</div>
        <div class="field"><label>긴급 대응 · 호출 후 도착</label>${rad('arrival', ['15분', '30분', '1시간', '불가'], '30분')}</div>
        <div class="sticky-cta"><button class="btn" type="submit">공개하고 제안 받기</button></div></form>`;
  }

  function viewWorker(id) {
    const w = state.workers.find((x) => x.id === id);
    if (!w) return '<div class="empty">없는 근무자예요</div>';
    const isMe = w.id === state.personaId;
    return `<button class="back" data-act="back">← 뒤로</button>
      <div class="hero"><div class="row"><div class="avatar" style="background:rgba(255,255,255,.15);color:#fff">${esc(w.name[0])}</div><div><div class="store">${esc(w.name)}</div><div class="meta">★ ${w.rating} · ${esc(w.exp)}</div></div></div>
        <div class="calc"><div class="calc-line"><span>희망 최소 시급</span><span class="num">${won(w.wantHourly)}</span></div><div class="calc-line"><span>최소 근무</span><span>${w.minHours}시간</span></div></div></div>
      <div class="section-title">근무 조건</div><div class="card"><dl class="kv"><dt>가능 시간</dt><dd>${w.slots.map(esc).join(', ')}</dd><dt>활동 지역</dt><dd>${esc(w.area)}</dd>
        <dt>업무 유형</dt><dd>${w.categories.map(esc).join(', ')}</dd><dt>근무 방식</dt><dd>${esc(w.mode)}</dd><dt>긴급 도착</dt><dd>${esc(w.arrival)}</dd></dl></div>
      ${w.offers.length ? `<div class="section-title">받은 제안 ${w.offers.length}건</div>${w.offers.map((o) => `<div class="card"><b>${esc(o.store)}</b><div class="meta">${esc(o.when)} · ${esc(o.fromName)}</div><div class="meta num">시급 ${won(o.hourly)} · ${o.status}</div></div>`).join('')}` : ''}
      ${isMe ? '' : `<div class="sticky-cta"><button class="btn red" data-act="offer" data-id="${w.id}">근무 제안하기</button></div>`}`;
  }

  function sheetOffer(w) {
    const myShifts = state.shifts.filter((s) => isMine(s) && stageIdx(s.status) < stageIdx('selected'));
    openSheet(`<h3>${esc(w.name)}님께 근무 제안</h3><p class="page-sub">희망 시급 ${won(w.wantHourly)} 이상이면 수락 확률이 높아요.</p>
      <div class="field"><label>근무처</label>${myShifts.length ? `<select id="o-shift">${myShifts.map((s) => `<option value="${s.id}">${esc(s.store)} · ${dateLabel(s.date)} ${s.start}–${s.end}</option>`).join('')}</select>` : `<input class="input" id="o-store" value="${esc(state.personaId === 'owner' ? '스노우볼 커피 성수점' : '')}" placeholder="사업장명"/>`}</div>
      <div class="field"><label>일시</label><input class="input" id="o-when" value="12/25 10:00–18:00"/></div>
      <div class="field"><label>제안 시급</label><input class="input num" id="o-hourly" type="number" step="500" value="${w.wantHourly + 1000}"/></div>
      <div class="btn-row"><button class="btn ghost" data-close>취소</button><button class="btn red" data-sheet-act="send">제안 보내기</button></div>`, (el) => {
      el.addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-close')) return closeSheet();
        if (e.target.dataset.sheetAct !== 'send') return;
        const sid = $('#o-shift', el)?.value; const s = sid && shiftById(sid);
        const o = { id: uid('o'), fromId: state.personaId, fromName: me().name, shiftId: sid || null, store: s ? s.store : ($('#o-store', el).value || '근무처'),
          when: s ? `${dateLabel(s.date)} ${s.start}–${s.end}` : $('#o-when', el).value, hourly: +$('#o-hourly', el).value, status: '응답 대기' };
        w.offers.push(o);
        notify(w.id, `${o.fromName}님이 근무를 제안했어요. (${o.store} · 시급 ${won(o.hourly)})`);
        closeSheet(); commit(`${w.name}님께 제안을 보냈어요`);
      });
    });
  }

  function viewMe() {
    const pid = state.personaId;
    if (pid === 'owner') return viewOwnerHome();
    const reg = state.shifts.filter((s) => s.requesterId === pid);
    const applied = state.shifts.filter((s) => s.applicants.some((a) => a.workerId === pid));
    const meW = state.workers.find((w) => w.id === pid);
    const offers = meW ? meW.offers : [];
    const confirmed = [...reg, ...applied].filter((s) => stageIdx(s.status) >= stageIdx('confirmed') && (isMine(s) || s.applicants.find((a) => a.id === s.selectedApplicantId)?.workerId === pid));
    const tradeCard = (s, extra = '') => `<a class="card" href="#/${stageIdx(s.status) >= stageIdx('selected') ? 'confirm' : 'shift'}/${s.id}"><div class="card-top"><div class="grow"><div class="store">${esc(s.store)}</div>
      <div class="meta">${dateLabel(s.date)} ${s.start}–${s.end} · 지원 ${s.applicants.length}명</div></div></div>${progress(s)}${extra}</a>`;
    const appliedExtra = (s) => {
      const a = myApplicant(s);
      const note = s.selectedApplicantId === a.id ? (s.status === 'escrowed' ? '⚡ 예치 완료 · 동의가 필요해요' : s.status === 'selected' ? '🎉 최종 선택됨 · 예치 대기' : '')
        : s.selectedApplicantId ? '다른 지원자가 선택됨' : lastBy(a) === 'requester' ? `⚡ 역제안 도착 ${won(curBonus(a))}` : `내 제안 ${won(curBonus(a))} · ${a.ownerApproved === true ? '사장님 승인' : a.ownerApproved === false ? '거절됨' : '승인 대기'}`;
      return `<div class="meta" style="margin-top:6px;font-weight:700;color:var(--ink-2)">${note}</div>`;
    };
    return `<h1 class="page">내 거래</h1><p class="page-sub">${esc(me().name)} · 등록한 대타, 지원한 대타, 받은 제안을 한곳에서 관리해요.</p>
      <div class="section-title">등록한 대타 ${reg.length}</div>${reg.map((s) => tradeCard(s)).join('') || '<div class="empty">등록한 대타가 없어요 · <a href="#/new/shift" style="text-decoration:underline">대타 요청하기</a></div>'}
      <div class="section-title">지원한 대타 ${applied.length}</div>${applied.map((s) => tradeCard(s, appliedExtra(s))).join('') || '<div class="empty">지원한 대타가 없어요</div>'}
      <div class="section-title">받은 제안 ${offers.length}</div>${offers.map((o) => `<div class="card"><div class="card-top"><div><div class="store">${esc(o.store)}</div><div class="meta">${esc(o.when)} · ${esc(o.fromName)} · 시급 <b class="num">${won(o.hourly)}</b></div></div><span class="status ${o.status === '수락' ? 'ok' : o.status === '거절' ? 'no' : 'wait'}">${o.status}</span></div>
        ${o.status === '응답 대기' ? `<div class="btn-row" style="margin-top:10px"><button class="btn ghost sm" data-act="offer-res" data-id="${o.id}" data-v="거절">거절</button><button class="btn sm" data-act="offer-res" data-id="${o.id}" data-v="수락">수락</button></div>` : ''}</div>`).join('') || `<div class="empty">받은 제안이 없어요${meW ? '' : ' · <a href="#/new/avail" style="text-decoration:underline">근무 가능 시간 등록</a>'}</div>`}
      <div class="section-title">확정 근무 ${confirmed.length}</div>${confirmed.map((s) => tradeCard(s)).join('') || '<div class="empty">확정된 근무가 없어요</div>'}
      <div class="footer-reset"><button data-act="reset">데모 데이터 초기화</button></div>`;
  }

  function sheetNotifications() {
    const list = state.notifications.filter((n) => n.to === state.personaId);
    openSheet(`<h3>알림</h3>${list.map((n) => `<div class="noti ${n.read ? '' : 'unread'}"><div><b>${esc(n.text)}</b><time>${timeAgo(n.at)}</time></div></div>`).join('') || '<div class="empty">알림이 없어요</div>'}
      <button class="btn ghost" style="margin-top:14px" data-close>닫기</button>`, (el) => el.addEventListener('click', (e) => e.target.hasAttribute('data-close') && closeSheet()));
    list.forEach((n) => (n.read = true)); save(); renderChrome(currentRoute().name);
  }

  // ---------- router ----------
  function currentRoute() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const [a, b] = parts;
    if (!a) return { name: 'home', html: viewHome };
    if (a === 'shift') return { name: 'home', html: () => viewShift(b) };
    if (a === 'worker') return { name: 'home', html: () => viewWorker(b) };
    if (a === 'register') return { name: 'register', html: viewRegister };
    if (a === 'new' && b === 'shift') return { name: 'register', html: viewNewShift };
    if (a === 'new' && b === 'avail') return { name: 'register', html: viewNewAvail };
    if (a === 'me') return { name: 'me', html: viewMe };
    if (a === 'confirm') return { name: 'me', html: () => viewConfirm(b) };
    if (a === 'owner') return { name: 'owner', html: () => viewOwner(b) };
    return { name: 'home', html: viewHome };
  }
  let lastHash = null;
  function render() {
    const r = currentRoute();
    renderChrome(r.name);
    const y = window.scrollY;
    $('#view').innerHTML = r.html();
    if (location.hash === lastHash) window.scrollTo(0, y); else window.scrollTo(0, 0);
    lastHash = location.hash;
  }

  // ---------- actions ----------
  const actions = {
    back: () => (history.length > 1 ? history.back() : (location.hash = '#/')),
    reset: () => { if (confirm('데모 데이터를 처음 상태로 되돌릴까요?')) { state = SEED(); sessionStorage.clear(); commit('초기화했어요'); location.hash = '#/'; } },
    apply: (el) => {
      if (state.personaId === 'minji') toast('데모: 상단에서 "이준호 · 근무자"로 전환하면 지원 흐름을 볼 수 있어요');
      sheetBid(shiftById(el.dataset.id), 'apply');
    },
    rebid: (el) => sheetBid(shiftById(el.dataset.id), 'rebid'),
    'accept-counter': (el) => {
      const s = shiftById(el.dataset.id); const a = myApplicant(s);
      a.offers.push({ by: 'worker', bonus: curBonus(a), at: nowIso() });
      notify(s.requesterId, `${a.name}님이 역제안 ${won(curBonus(a))}을 수락했어요.`);
      commit('역제안을 수락했어요');
    },
    withdraw: (el) => {
      const s = shiftById(el.dataset.id);
      s.applicants = s.applicants.filter((a) => a.workerId !== state.personaId);
      if (!s.applicants.length && s.status === 'offered') s.status = 'recruiting';
      commit('지원을 취소했어요');
    },
    applicant: (el) => { const s = shiftById(el.dataset.id); sheetApplicant(s, s.applicants.find((a) => a.id === el.dataset.aid)); },
    share: (el) => {
      const s = shiftById(el.dataset.id);
      const url = $('#share-url').value;
      navigator.clipboard?.writeText(url).catch(() => {});
      if (!s.shared) {
        s.shared = true;
        if (stageIdx(s.status) < stageIdx('pending_owner') && s.applicants.length) s.status = 'pending_owner';
        notify('owner', `대타 승인 요청이 도착했어요. (${s.store})`);
      }
      commit('승인 링크를 복사했어요. 사장님께 보내주세요');
    },
    'owner-auth': (el) => {
      const pin = $('#owner-pin').value;
      if (!/^\d{4}$/.test(pin)) return toast('숫자 4자리를 입력해주세요');
      sessionStorage.setItem('owner-auth-' + el.dataset.id, '1'); render();
    },
    'owner-approve': (el) => {
      const s = shiftById(el.dataset.id);
      const ids = [...document.querySelectorAll('.own-chk:checked')].map((c) => c.value);
      if (!ids.length) return toast('승인할 지원자를 선택해주세요');
      s.applicants.forEach((a) => { a.ownerApproved = ids.includes(a.id) ? true : a.ownerApproved === true ? true : a.ownerApproved; });
      s.status = 'approved';
      const approved = s.applicants.filter((a) => ids.includes(a.id));
      notify(s.requesterId, `사장님이 근무를 승인했어요. (${s.store} · ${approved.length}명)`);
      approved.forEach((a) => notify(a.workerId, `사장님이 근무를 승인했어요. (${s.store})`));
      commit(`${approved.length}명을 승인했어요`);
    },
    'owner-reject': (el) => {
      if (!confirm('모든 지원자를 거절할까요?')) return;
      const s = shiftById(el.dataset.id);
      s.applicants.forEach((a) => { if (a.ownerApproved !== true) a.ownerApproved = false; });
      if (!s.applicants.some((a) => a.ownerApproved)) s.status = s.applicants.length ? 'offered' : 'recruiting';
      notify(s.requesterId, `사장님이 지원자를 거절했어요. (${s.store})`);
      commit('지원자를 거절했어요');
    },
    select: (el) => sheetSelect(shiftById(el.dataset.id)),
    escrow: (el) => {
      const s = shiftById(el.dataset.id); const a = s.applicants.find((x) => x.id === s.selectedApplicantId);
      openSheet(`<h3>추가 보상 예치 (모의 결제)</h3><p class="page-sub">실제 결제는 일어나지 않아요.</p>
        <div class="escrow-box"><dl class="kv"><dt>결제 금액</dt><dd class="num" style="font-size:20px">${won(curBonus(a))}</dd><dt>수령인</dt><dd>${esc(a.name)} (근무 완료 후 지급)</dd><dt>결제수단</dt><dd>🎄 데모 카드 ****1225</dd></dl></div>
        <div class="btn-row" style="margin-top:14px"><button class="btn ghost" data-close>취소</button><button class="btn red" data-sheet-act="pay">예치하기</button></div>`, (sh) => {
        sh.addEventListener('click', (e) => {
          if (e.target.hasAttribute('data-close')) return closeSheet();
          if (e.target.dataset.sheetAct !== 'pay') return;
          s.status = 'escrowed'; s.escrow = true;
          notify(a.workerId, `추가 보상 ${won(curBonus(a))}이 예치됐어요. 조건에 동의해주세요. (${s.store})`);
          closeSheet(); commit('예치 완료! 근무자 동의를 기다리고 있어요');
        });
      });
    },
    agree: (el) => {
      if (!$('#agree').checked) return toast('조건 동의에 체크해주세요');
      const s = shiftById(el.dataset.id);
      s.status = 'confirmed'; s.workerAgreed = true;
      notify([s.requesterId, 'owner', state.personaId], `크리스마스 근무가 확정됐어요. (${s.store})`);
      commit('🎄 크리스마스 근무가 확정됐어요');
    },
    advance: (el) => {
      const s = shiftById(el.dataset.id); const a = s.applicants.find((x) => x.id === s.selectedApplicantId);
      const next = { confirmed: 'working', working: 'done', done: 'settled' }[s.status];
      if (!next) return;
      s.status = next;
      if (next === 'working') notify(a.workerId, '근무 시작까지 1시간 남았어요.');
      if (next === 'settled') notify(a.workerId, `추가 보상이 지급됐어요. (${won(curBonus(a))})`);
      commit(stageName(next));
    },
    offer: (el) => sheetOffer(state.workers.find((w) => w.id === el.dataset.id)),
    'offer-res': (el) => {
      const w = state.workers.find((x) => x.id === state.personaId);
      const o = w.offers.find((x) => x.id === el.dataset.id);
      o.status = el.dataset.v;
      notify(o.fromId, `${w.name}님이 근무 제안을 ${o.status}했어요. (${o.store})`);
      commit(`제안을 ${o.status}했어요`);
    },
    'urgent-accept': (el) => { const e = state.urgent.find((x) => x.id === el.dataset.id); e.accepted = true; commit('수락했어요! 사업주 확정을 기다려요'); },
    'urgent-pass': (el) => { state.urgent = state.urgent.filter((x) => x.id !== el.dataset.id); commit(); },
  };

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg button[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; return render(); }
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      const k = chip.dataset.chip; const v = chip.dataset.val === 'true' ? true : chip.dataset.val;
      ui[k] = ui[k] === v ? (typeof v === 'boolean' ? false : null) : v;
      return render();
    }
    const act = e.target.closest('#view [data-act]');
    if (act && actions[act.dataset.act]) { e.preventDefault(); actions[act.dataset.act](act); }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'sort') { ui.sort = e.target.value; render(); } });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (e.target.id === 'f-shift') {
      const s = {
        id: uid('s'), requesterId: state.personaId, store: f.get('store'), address: f.get('address'), area: f.get('area'), category: f.get('category'),
        date: f.get('date'), start: f.get('start'), end: f.get('end'), breakMin: +f.get('breakMin') || 0, task: f.get('task'), exp: f.get('exp'),
        basePay: +f.get('basePay'), bonus: +f.get('bonus') || 0, negotiable: f.get('negotiable') === '제안 허용', deadline: f.get('deadline'), etc: f.get('etc'),
        distanceKm: +(Math.random() * 5 + 0.5).toFixed(1), urgent: false, status: 'recruiting', ownerToken: uid('own-'), applicants: [],
        selectedApplicantId: null, escrow: false, workerAgreed: false,
      };
      state.shifts.unshift(s);
      commit('대타 요청을 올렸어요');
      location.hash = `#/shift/${s.id}`;
    }
    if (e.target.id === 'f-avail') {
      const slot = (k, d) => { const hs = f.getAll(k).map((h) => parseInt(h, 10)).sort((a, b) => a - b); return hs.length ? `${d} ${hs[0]}-${hs[hs.length - 1] + 1}` : null; };
      const w = state.workers.find((x) => x.id === state.personaId) || { id: state.personaId, name: me().name, offers: [], rating: me().rating || 4.5 };
      Object.assign(w, {
        area: `${f.get('area')} · ${f.get('dist')}`, categories: f.getAll('cats'), exp: f.get('exp'), slots: [slot('h24', '12/24'), slot('h25', '12/25')].filter(Boolean),
        minHours: parseInt(f.get('minHours'), 10), wantHourly: +f.get('wantHourly'), mode: f.get('mode'), arrival: f.get('arrival'),
      });
      if (!state.workers.includes(w)) state.workers.unshift(w);
      commit('근무 가능 시간을 공개했어요');
      location.hash = `#/worker/${w.id}`;
    }
  });
  $('#persona').addEventListener('change', (e) => {
    state.personaId = e.target.value; save();
    const u = me();
    toast(`${u.name}(${u.role})로 전환했어요`);
    if (location.hash.startsWith('#/owner')) location.hash = '#/'; else render();
  });
  $('#bell').addEventListener('click', sheetNotifications);
  window.addEventListener('hashchange', () => { closeSheet(); render(); });
  render();
})();
