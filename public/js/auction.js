// 경매 공통 (경매 워커 소유): 피그마 와이어프레임 v0.2의 경매 컴포넌트와 협상 동작.
// 화면: a05w(근무자 보상 협상) · a06(최종 낙찰 확인) · a07(경매 결과 a 낙찰 / b 유찰 / c 거래 만료 / d 낙찰 실패)
// 비공개 입찰(피그마 A02·A03·A05): 근무자 화면에는 내 제안과 요청자 제안만 보인다. 다른 지원자 금액은 쓰지 않는다.
//
// 협상 내역은 store.js negotiationOf(app) 한 곳에서만 읽는다. 항목:
//   { by: 'requester'|'worker', kind: 'initial'|'offer'|'counter'|'accept'|'reject'|'withdraw', amount, reason, at }
// 금액 출처도 store.js extraOf(app) (= agreedExtra ?? proposedExtra). 요청자 역제안은 counterExtra(응답 대기).
//
// 다른 화면이 import해서 써도 되는 것:
//   bidCard({...})            피그마 WF/Bid Card (50:804) — 지원자 카드 (S07 지원자 목록 등, 요청자 화면용)
//   bidCardFor(app, req, st, { onNegotiate, onSelect })  지원서 하나로 bidCard를 만든다
//   offerCard / checkStep / infoRow / badge / placeholder / ctaBar / button
import { store, workHours, myWorkerIds, nowIso, DEAL_STEPS, negotiationOf, extraOf, acceptCounter, workerOf } from './store.js';
import { h, won } from './ui.js';

// ── CSS: index.html은 남의 파일이라 화면이 열릴 때 붙인다. 한 파일 빌드에서는 표식 link가 이미 있어 건너뛴다.
export function ensureAuctionCss() {
  if (document.querySelector('link[href*="auction.css"], style[data-source*="auction.css"]')) return;
  document.head.append(h('link', { rel: 'stylesheet', href: './css/auction.css' }));
}

// ── 숫자·날짜 ──
export const plus = (n) => `+${won(n)}`;
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

// '2026-12-25' → '12/25 (목)'
export function mdDay(d) {
  const dt = d ? new Date(`${String(d).slice(0, 10)}T00:00:00`) : null;
  if (!dt || Number.isNaN(dt.getTime())) return String(d || '');
  return `${dt.getMonth() + 1}/${dt.getDate()} (${DAYS[dt.getDay()]})`;
}
// '2026-12-24T22:00' → '12/24 (수) 22:00'
export function mdDayTime(s) {
  if (!s) return '';
  return `${mdDay(String(s).slice(0, 10))} ${String(s).slice(11, 16)}`.trim();
}
// '2026-12-24T15:10' → '12/24 15:10'
export function mdTime(s) {
  if (!s) return '';
  const [d, t = ''] = String(s).split('T');
  const [, m, day] = d.split('-');
  if (!m) return String(s);
  return `${Number(m)}/${Number(day)} ${t.slice(0, 5)}`.trim();
}

export function hoursText(hrs) {
  return `${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)}시간`;
}
export function breakText(min) {
  const m = Number(min) || 0;
  if (!m) return '없음';
  return m % 60 === 0 ? `${m / 60}시간` : `${m}분`;
}

// 배지용 남은 시간 → '마감 3시간 전' / '마감 2일 전'
export function leftChip(deadline, now = Date.now()) {
  const ms = Date.parse(deadline) - now;
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return '마감됨';
  const min = Math.floor(ms / 60000);
  if (min >= 1440) return `마감 ${Math.floor(min / 1440)}일 전`;
  if (min >= 60) return `마감 ${Math.floor(min / 60)}시간 전`;
  return `마감 ${Math.max(1, min)}분 전`;
}
export const isPast = (s, now = Date.now()) => Number.isFinite(Date.parse(s)) && Date.parse(s) <= now;

// 30초마다 글자만 바꾸는 span. 화면이 바뀌어 떨어져 나가면 스스로 멈춘다. (store.set을 부르지 않는다)
export function live(fn, attrs) {
  const el = h('span', attrs || null, fn());
  const t = setInterval(() => {
    if (!el.isConnected) return clearInterval(t);
    el.textContent = fn();
  }, 30000);
  return el;
}

// '박하늘' → '박OO' (피그마 표기)
export function maskName(name) {
  const s = [...String(name || '지원자')];
  return `${s[0]}OO`;
}
// '서울 성동구 성수동 77' → '성수동'
export function dongOf(req) {
  const m = String(req?.address || '').match(/(\S+동)(\d+가)?(\s|$)/);
  return m ? m[1] : req?.region || '';
}

// ── 경매 필드 ──
// 경매 마감 = deadline, 근무 확정 기한 = confirmBy(없으면 근무 시작 2시간 전), 최대 추가 보상 = maxExtra(요청자만 봄), 즉시 확정 = instantConfirm
export function confirmByOf(req) {
  if (req?.confirmBy) return req.confirmBy;
  const t = Date.parse(`${req?.date || '2026-12-25'}T${req?.start || '10:00'}`);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t - 2 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ── 협상 내역 (store.negotiationOf 한 곳에서 읽는다) ──
export function thread(app, st = store.get()) {
  return negotiationOf(app, st);
}
const PRICE_KINDS = ['initial', 'offer', 'counter'];
export const priceEntries = (list) => list.filter((e) => PRICE_KINDS.includes(e.kind));
// 근무자가 '수락하기'로 받는 요청자 제안: 응답 대기 중인 역제안(counterExtra), 없으면 최초 추가 보상.
// (거절한 역제안은 다시 고르지 않는다)
export function lastRequesterOffer(app, list) {
  if (app?.counterExtra != null) return { by: 'requester', kind: 'counter', amount: Number(app.counterExtra) || 0 };
  return list.find((e) => e.by === 'requester' && e.kind === 'initial') || null;
}
// 협상 상태(근무자 기준): agreed 합의 · withdrawn 철회 · waiting_me 요청자 제안에 내 응답 대기 · waiting_them 요청자 응답 대기
export function negoState(app, list) {
  if (app?.withdrawn) return 'withdrawn';
  if (app?.agreedExtra != null) return 'agreed';
  if (app?.counterExtra != null) return 'waiting_me';
  const last = list[list.length - 1];
  if (last?.kind === 'accept') return 'agreed';
  return 'waiting_them';
}

// 협상 내역에 한 줄 더한다 (store.set 안에서 부른다). 저장본이 없으면 지금 보이는 내역을 먼저 옮긴다.
function push(app, s, entry) {
  app.history = negotiationOf(app, s);
  app.history.push({ at: nowIso(), ...entry });
}

// ── 근무자 제안 금액 검사 (서버 checkExtraAmount와 같은 규칙) ──
// 화면에서는 0원 이상 · 1,000원 단위 · 기본 급여 이하만 막는다. 요청자 상한(maxExtra)은 근무자에게 비공개라
// 금액을 보여 주지 않고, 넘으면 OVER_CAP_MSG 하나로만 알린다. 최초 추가 보상(extraPay) 그대로는 언제나 된다.
export const OVER_CAP_MSG = '요청자가 정한 범위를 넘었어요. 더 낮은 금액으로 제안해 주세요.';
export function workerAmountError(r, v) {
  if (!Number.isInteger(v) || v < 0) return '0원 이상으로 입력해 주세요.';
  if (v === Number(r?.extraPay)) return '';
  if (v % 1000) return '1,000원 단위로 제안해 주세요.';
  if (v > (Number(r?.basePay) || 0)) return `추가 보상은 기본 급여(${won(r.basePay)}) 이하로 제안해 주세요.`;
  return '';
}
// 목업 모드: 서버처럼 비공개 상한을 넘는지 (금액은 화면에 쓰지 않는다)
export function overSealedCap(r, v) {
  return r?.maxExtra != null && v !== Number(r.extraPay) && v > Number(r.maxExtra);
}
// 서버 오류 → 근무자에게 보일 문구. over_max_extra는 상한 금액 없이 OVER_CAP_MSG로.
export function workerErrorText(e) {
  if (e?.code === 'over_max_extra') return OVER_CAP_MSG;
  return e?.message || '서버에 연결하지 못했어요.';
}

// 근무자: 다시 제안 (새 제안을 보내면 이전 제안·역제안은 만료)
export function workerPropose(s, appId, amount, reason) {
  const a = s.applications.find((x) => x.id === appId);
  if (!a) return;
  push(a, s, { by: 'worker', kind: 'offer', amount, reason: reason || '' });
  a.proposedExtra = amount;
  a.counterExtra = null;
  delete a.agreedExtra;
  if (reason) a.message = reason;
  const r = s.requests.find((x) => x.id === a.requestId);
  if (r) store.notify(r.requesterId, `새로운 보상이 제안됐어요. (${r.shop})`, s);
}
// 근무자: 요청자 제안(역제안, 없으면 최초 추가 보상) 수락 → 합의
export function workerAccept(s, appId) {
  const a = s.applications.find((x) => x.id === appId);
  const r = a && s.requests.find((x) => x.id === a.requestId);
  if (!a || !r) return 0;
  if (a.counterExtra != null) {
    acceptCounter(a); // 응답 대기 중인 역제안 수락 (store.js 공용)
  } else {
    // 역제안이 없으면 요청자의 최초 추가 보상(또는 마지막 요청자 제안)으로 합의
    const offer = lastRequesterOffer(a, negotiationOf(a, s));
    const v = Math.max(0, Number(offer?.amount ?? r.extraPay) || 0);
    push(a, s, { by: 'worker', kind: 'accept', amount: v });
    a.proposedExtra = v;
    a.agreedExtra = v;
  }
  const amt = extraOf(a);
  store.notify(r.requesterId, `지원자가 추가 보상 ${won(amt)}에 합의했어요. (${r.shop})`, s);
  return amt;
}
// 근무자: 요청자 역제안 거절 (내 마지막 제안은 그대로 유효)
export function workerReject(s, appId) {
  const a = s.applications.find((x) => x.id === appId);
  const r = a && s.requests.find((x) => x.id === a.requestId);
  if (!a || !r) return;
  push(a, s, { by: 'worker', kind: 'reject', amount: Number(a.counterExtra) || 0 });
  a.counterExtra = null;
  store.notify(r.requesterId, `지원자가 역제안을 거절했어요. (${r.shop})`, s);
}
// 근무자: 지원 철회 — 지원서를 지운다 (S07·S10·S11·S13·수익 계산이 따로 걸러 내지 않아도 되게)
export function workerWithdraw(s, appId) {
  const a = s.applications.find((x) => x.id === appId);
  const r = a && s.requests.find((x) => x.id === a.requestId);
  if (!a || !r) return;
  s.applications = s.applications.filter((x) => x.id !== appId);
  store.notify(r.requesterId, `지원자가 지원을 철회했어요. (${r.shop})`, s);
}

// 데모(시연용): 상대가 없는 1인 시연에서 요청자 응답을 흉내 낸다.
// 내 제안이 요청자 상한(maxExtra, 없으면 최초 추가 보상 +10,000원) 안이면 수락, 넘으면 중간값으로 역제안.
export function demoRequesterReply(s, appId) {
  const a = s.applications.find((x) => x.id === appId);
  const r = a && s.requests.find((x) => x.id === a.requestId);
  if (!a || !r) return '';
  const ask = Number(a.proposedExtra) || 0;
  const cap = Number(r.maxExtra ?? (Number(r.extraPay) || 0) + 10000);
  if (ask <= cap) {
    push(a, s, { by: 'requester', kind: 'accept', amount: ask });
    a.agreedExtra = ask;
    a.counterExtra = null;
    store.notify(a.workerId, `대타 요청자가 추가 보상 ${won(ask)}에 합의했어요. (${r.shop})`, s);
    return 'accept';
  }
  const prev = lastRequesterOffer(a, negotiationOf(a, s));
  const counter = Math.min(cap, Math.round(((Number(prev?.amount) || Number(r.extraPay) || 0) + ask) / 2 / 1000) * 1000);
  push(a, s, { by: 'requester', kind: 'counter', amount: counter, reason: '마감 청소까지 부탁드려요.' });
  a.counterExtra = counter;
  a.counterMessage = '마감 청소까지 부탁드려요.';
  a.counterAt = nowIso();
  store.notify(a.workerId, `새로운 보상이 제안됐어요. (${r.shop})`, s);
  return 'counter';
}

// 내 지원서 찾기 (요청 id로)
export function myAppOf(reqId, st = store.get()) {
  const mine = myWorkerIds(st);
  return st.applications.find((a) => a.requestId === reqId && mine.includes(a.workerId)) || null;
}
export const isMine = (app, st = store.get()) => !!app && myWorkerIds(st).includes(app.workerId);

// 요청 상태가 '근무 확정' 이후인지
const CONFIRMED_KEYS = DEAL_STEPS.slice(DEAL_STEPS.findIndex((x) => x.key === 'confirmed')).map((x) => x.key);
export const isConfirmed = (req) => CONFIRMED_KEYS.includes(req?.status);

// 두 근무 시간이 겹치는지 (자정 넘김 처리)
export function overlaps(r1, r2) {
  const span = (r) => {
    const s = Date.parse(`${r.date}T${r.start}`);
    let e = Date.parse(`${r.date}T${r.end}`);
    if (e <= s) e += 24 * 3600 * 1000;
    return [s, e];
  };
  const [s1, e1] = span(r1);
  const [s2, e2] = span(r2);
  return s1 < e2 && s2 < e1;
}
// 이 요청과 시간이 겹치는 내 확정(선택+동의) 근무가 있으면 그 요청을 돌려준다
export function overlapOf(req, st = store.get()) {
  const mine = myWorkerIds(st);
  for (const a of st.applications) {
    if (!mine.includes(a.workerId) || a.requestId === req.id || !a.selected || !a.agreed) continue;
    const r = st.requests.find((x) => x.id === a.requestId);
    if (!r || ['canceled', 'expired'].includes(r.status)) continue;
    if (overlaps(req, r)) return r;
  }
  return null;
}

// 시간당 환산: 총보상 ÷ 실근무 시간, 100원 단위
export function hourlyText(req, extra) {
  const hrs = workHours(req.start, req.end, req.breakMin);
  const total = (Number(req.basePay) || 0) + (Number(extra) || 0);
  const per = hrs > 0 ? Math.round(total / hrs / 100) * 100 : 0;
  return `약 ${won(per)} (휴게 제외 ${hoursText(hrs)})`;
}

// ── 피그마 WF 컴포넌트 ──
// 화면 바깥 틀: 피그마 색을 이 틀 안에서만 쓴다
export function screen(root, ...children) {
  ensureAuctionCss();
  const box = h('div', { class: 'au' }, children);
  root.append(box);
  return box;
}
// WF/Badge: tone = 'strong'(검정) | 'outline'(테두리) | 'neutral'(회색)
export function badge(text, tone = 'neutral') {
  return h('span', { class: `au-badge au-badge-${tone}` }, text);
}
// WF/Info Row
export function infoRow(label, value) {
  return h('div', { class: 'au-row' }, h('span', { class: 'au-row-label' }, label), h('span', { class: 'au-row-value' }, value));
}
// WF/Placeholder (일러스트·사진 자리)
export function placeholder(text, cls = '') {
  return h('div', { class: `au-ph ${cls}`.trim() }, text);
}
// WF/Section Title
export function sectionTitle(text) {
  return h('h2', { class: 'au-sec' }, text);
}
// WF/Check Step: state = 'done' | 'current' | 'pending'
export function checkStep(state, title, sub) {
  return h('div', { class: `au-step au-step-${state}` },
    h('span', { class: 'au-step-icon', 'aria-hidden': 'true' }),
    h('div', { class: 'au-step-text' }, h('div', { class: 'au-step-title' }, title), sub ? h('div', { class: 'au-step-sub' }, sub) : null),
  );
}
// WF/Offer Card: from = 'me' | 'other'
export function offerCard({ from, who, at, status, title, amount, message }) {
  return h('div', { class: `au-offer au-offer-${from}` },
    h('div', { class: 'au-offer-head' }, h('span', { class: 'au-offer-who' }, at ? `${who} · ${at}` : who), status ? badge(status, 'outline') : null),
    h('div', { class: 'au-offer-title' }, title),
    amount != null ? h('div', { class: 'au-offer-amount' }, plus(amount)) : null,
    message ? h('div', { class: 'au-offer-msg' }, message) : null,
  );
}
// CTA Bar: 위에 안내 한 줄 + 버튼들. 화면 아래 고정(fixed)이라, 바깥 틀이 바 높이만큼 자리를 비운다.
export function ctaBar(note, ...buttons) {
  const list = buttons.flat().filter(Boolean);
  const bar = h('div', { class: 'au au-cta' },
    note ? h('p', { class: 'au-cta-note' }, note) : null,
    h('div', { class: `au-cta-row au-cta-${list.length}` }, list),
  );
  const wrap = h('div', { class: 'au-cta-wrap' }, bar);
  requestAnimationFrame(() => { if (wrap.isConnected) wrap.style.height = `${bar.offsetHeight}px`; });
  return wrap;
}
// WF/Button: kind = 'primary' | 'secondary' | 'text'
export function button(label, onclick, kind = 'secondary', attrs = {}) {
  return h('button', { type: 'button', class: `au-btn au-btn-${kind}`, onclick, ...attrs }, label);
}

// WF/Bid Card (50:804): 지원자 한 명 카드. approved=true면 '사장님 승인' 배지와 '선택하기', 아니면 '승인 대기'와 '승인 후 선택'(비활성).
export function bidCard({ name, meta, approved, amount, amountLabel = '희망 추가 보상', sub, onNegotiate, onSelect, selectLabel }) {
  return h('div', { class: 'au au-card au-bid' },
    h('div', { class: 'au-bid-head' },
      h('span', { class: 'au-avatar', 'aria-hidden': 'true' }),
      h('div', { class: 'au-bid-who' }, h('div', { class: 'au-bid-name' }, name), meta ? h('div', { class: 'au-bid-meta' }, meta) : null),
      approved ? badge('사장님 승인', 'strong') : badge('승인 대기', 'outline'),
    ),
    h('div', { class: 'au-bid-amount' }, h('span', null, amountLabel), h('strong', null, plus(amount))),
    sub ? h('div', { class: 'au-bid-sub' }, sub) : null,
    h('div', { class: 'au-bid-actions' },
      button('보상 협상', onNegotiate, 'secondary'),
      approved
        ? button(selectLabel || '선택하기', onSelect, 'primary')
        : button('승인 후 선택', null, 'secondary', { disabled: true }),
    ),
  );
}

// 지원서 하나로 bidCard 만들기 (요청자 화면용 — 요청자는 모든 제안 금액을 볼 수 있다)
export function bidCardFor(app, req, st = store.get(), handlers = {}) {
  ensureAuctionCss();
  const w = workerOf(app.workerId, st);
  const list = negotiationOf(app, st);
  const rounds = priceEntries(list).length - 1;
  const exp = w.expYears ? (w.expYears < 1 ? `${Math.round(w.expYears * 12)}개월` : `${w.expYears}년`) : '신규';
  const meta = [`${(w.categories || [])[0] || '경력'} ${exp}`, ...(w.certs || []).slice(0, 1), w.trust ? `신뢰도 ${w.trust}` : null].filter(Boolean).join(' · ');
  let sub = `${mdTime(app.createdAt)} 지원`;
  if (app.agreedExtra != null) sub = `보상 합의 완료 · ${plus(app.agreedExtra)}`;
  else if (app.counterExtra != null) sub = `보상 협상 중 · 제안 ${rounds}회 · 지원자 응답 대기`;
  else if (rounds > 1) sub = `보상 협상 중 · 제안 ${rounds}회 · 내 응답 대기`;
  if (app.ownerApproved === true) sub += ' · 사장님 승인 완료';
  return bidCard({
    name: maskName(w.name),
    meta,
    approved: app.ownerApproved === true,
    amount: extraOf(app),
    sub,
    onNegotiate: handlers.onNegotiate,
    onSelect: handlers.onSelect,
  });
}
