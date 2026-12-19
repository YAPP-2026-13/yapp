// 상태 저장소 (Claude 소유). 목업 + localStorage. 실제 서버 저장 없음.
//
// store.get()        전체 상태 객체
// store.set(fn)      fn(state)로 고친 뒤 저장하고 화면을 다시 그린다 (여러 번 불러도 한 번만 그림)
// store.reset()      목업 초기값으로
// store.role         'requester' | 'worker' | 'owner'   (store.setRole(r))
// 덧붙인 것(선택): store.uid('a'), store.notify(to, text), store.subscribe(fn)
//
// 다른 탭(예: 사업주 승인 링크)에서 바꾼 내용도 storage 이벤트로 다시 읽어 그린다.
// 서버 모드(http + 주소에 ?server=1)일 때만 맨 아래 server 어댑터가 /api 를 쓴다. 기본은 지금 그대로 목업. (docs/API.md)

import { api, serverEnabled } from './api.js';

// 서버 모드는 저장 칸을 따로 써서 목업 저장본을 덮지 않는다
const KEY = serverEnabled() ? 'solo-exchange:server-cache' : 'solo-exchange:v1';
const ROLE_KEY = 'solo-exchange:role';
const ROLES = ['requester', 'worker', 'owner'];

export const MIN_WAGE = 10320; // 2026년 최저시급

// PRD 7절 대타 거래 상태
export const DEAL_STEPS = [
  { key: 'recruiting', label: '모집 중' },
  { key: 'applied', label: '지원 및 보상 제안' },
  { key: 'pending_approval', label: '사업주 승인 대기' },
  { key: 'approved', label: '승인 완료' },
  { key: 'selected', label: '최종 근무자 선택' },
  { key: 'agreed_deposit', label: '조건 합의 및 예치' },
  { key: 'confirmed', label: '근무 확정' },
  { key: 'working', label: '근무 중' },
  { key: 'done', label: '근무 완료' },
  { key: 'settled', label: '정산 완료' },
];
export const DEAL_END = { canceled: '취소', expired: '만료' };

// PRD 7절 긴급 인력 상태
export const STANDBY_STEPS = [
  { key: 'available', label: '대기 가능' },
  { key: 'offered', label: '제안 접수' },
  { key: 'contracted', label: '대기 계약 확정' },
  { key: 'waiting', label: '대기 중' },
  { key: 'called', label: '호출 요청' },
  { key: 'accepted', label: '호출 수락' },
  { key: 'moving', label: '이동 중' },
  { key: 'working', label: '근무 중' },
  { key: 'done', label: '근무 완료' },
  { key: 'settled', label: '정산 완료' },
];

export const CATEGORIES = ['카페', '음식점', '판매', '행사', '편의점', '기타'];

// '18:00','22:00',30 → 3.5 (자정 넘김 처리)
export function workHours(start, end, breakMin = 0) {
  const toMin = (t) => {
    const [hh, mm] = String(t || '0:0').split(':').map(Number);
    return (hh || 0) * 60 + (mm || 0);
  };
  let diff = toMin(end) - toMin(start);
  if (diff <= 0) diff += 24 * 60;
  return Math.max(0, (diff - (Number(breakMin) || 0)) / 60);
}

export function hourlyOf(req) {
  const hrs = workHours(req.start, req.end, req.breakMin);
  return hrs > 0 ? Math.round((Number(req.basePay) || 0) / hrs) : 0;
}

export function totalOf(req, extra) {
  return (Number(req.basePay) || 0) + (Number(extra ?? req.extraPay) || 0);
}

// 요청 하나의 현재 단계 키. request.status와 지원 상태 중 더 앞선 쪽을 쓴다.
export function dealStage(req, state = store.get()) {
  if (!req) return 'recruiting';
  if (DEAL_END[req.status]) return req.status;
  const order = DEAL_STEPS.map((s) => s.key);
  const apps = state.applications.filter((a) => a.requestId === req.id);
  let derived = 'recruiting';
  if (apps.length) derived = 'applied';
  if (req.sharedAt || req.status === 'pending_approval') derived = 'pending_approval';
  if (apps.some((a) => a.ownerApproved === true)) derived = 'approved';
  const sel = apps.find((a) => a.selected);
  if (sel) derived = 'selected';
  if (sel && (sel.agreed || req.deposit?.paid)) derived = 'agreed_deposit';
  if (sel && sel.agreed && req.deposit?.paid) derived = 'confirmed';
  const a = order.indexOf(req.status);
  const b = order.indexOf(derived);
  return order[Math.max(a, b)] || 'recruiting';
}

// ── 추가 보상 금액 출처 하나 (QA #4) ──
// 지금 유효한 추가 보상 = 양쪽이 합의한 금액(agreedExtra)이 있으면 그것, 없으면 근무자의 마지막 제안(proposedExtra).
// 요청자 역제안(counterExtra)은 근무자가 받아들이기 전까지 '응답 대기'일 뿐 금액에 쓰지 않는다.
// 근무자가 역제안을 받아들이면(경매 A05 근무자 화면) acceptCounter(a)로 agreedExtra·proposedExtra를 함께 바꾼다.
export function extraOf(app) {
  if (!app) return 0;
  const v = app.agreedExtra ?? app.proposedExtra;
  return Math.max(0, Number(v) || 0);
}
export function acceptCounter(app, at = nowIso()) {
  if (app?.counterExtra == null) return;
  const amt = Math.max(0, Number(app.counterExtra) || 0);
  app.history = negotiationOf(app);
  app.history.push({ by: 'worker', kind: 'accept', amount: amt, at });
  app.proposedExtra = amt;
  app.agreedExtra = amt;
  app.counterExtra = null;
}
// 협상 내역 (피그마 S08 · A05). 저장된 history가 없으면 최초 조건·지원 제안·역제안으로 만든다.
// 항목: { by: 'requester'|'worker', kind: 'initial'|'offer'|'counter'|'accept', amount, reason, at }
export function negotiationOf(app, state = store.get()) {
  if (!app) return [];
  if (Array.isArray(app.history) && app.history.length) return app.history.map((x) => ({ ...x }));
  const r = (state.requests || []).find((x) => x.id === app.requestId);
  const list = [];
  if (r) list.push({ by: 'requester', kind: 'initial', amount: Number(r.extraPay) || 0, at: r.createdAt || '' });
  list.push({ by: 'worker', kind: 'offer', amount: Number(app.proposedExtra) || 0, reason: app.message || '', at: app.createdAt || '' });
  if (app.counterExtra != null) list.push({ by: 'requester', kind: 'counter', amount: Number(app.counterExtra) || 0, reason: app.counterMessage || '', at: app.counterAt || '' });
  return list;
}

// 내 근무자 id들 (Codex S06은 me.workerId 또는 me.id로 지원을 만든다)
export function myWorkerIds(state = store.get()) {
  return [state.me.id, state.me.workerId].filter(Boolean);
}

// 지원서의 workerId로 근무자 찾기. 없으면 me 또는 이름 없는 근무자로 대신한다.
export function workerOf(id, state = store.get()) {
  const w = state.workers.find((x) => x.id === id || x.userId === id);
  if (w) return w;
  if (myWorkerIds(state).includes(id)) return { ...state.me, id, categories: state.me.categories || [], certs: state.me.certs || [] };
  return { id, name: '이름 없는 근무자', region: '-', categories: [], certs: [], expYears: 0, trust: 0 };
}

// 내 크리스마스 수익 (S01·S22·S24·S25 공통 계산)
// 내가 지원해 거절되지 않은 건의 총보상 + 수락한 제안 금액. items는 S22 정산 목록용.
export function myEarnings(state = store.get()) {
  const mine = myWorkerIds(state);
  const items = [];
  const apps = (state.applications || []).filter((a) => mine.includes(a.workerId) && a.ownerApproved !== false);
  for (const a of apps) {
    const r = (state.requests || []).find((x) => x.id === a.requestId);
    if (!r) continue;
    const base = Number(r.basePay) || 0;
    const total = totalOf(r, extraOf(a));
    items.push({ id: a.id, kind: 'app', date: r.date, shop: r.shop, base, extra: total - base, total, stage: dealStage(r, state) });
  }
  for (const o of (state.offers || []).filter((x) => mine.includes(x.workerId) && x.status === 'accepted')) {
    const pay = Number(o.pay) || 0;
    items.push({ id: o.id, kind: 'offer', date: String(o.createdAt || '').slice(0, 10), shop: o.fromName, base: pay, extra: 0, total: pay, stage: 'accepted' });
  }
  return { total: items.reduce((s, it) => s + it.total, 0), count: apps.length, items };
}

// 내 신뢰도 (S24 등에서 같은 값을 쓴다)
export function myTrust(state = store.get()) {
  return state.me?.trust ?? 0;
}

export function stageLabel(key) {
  return DEAL_STEPS.find((s) => s.key === key)?.label || DEAL_END[key] || key;
}

function seed() {
  return {
    me: {
      id: 'u1',
      name: '김솔로',
      region: '마포구',
      radiusKm: 5,
      categories: ['카페', '판매'],
      expYears: 1.5,
      certs: ['식품위생교육'],
      trust: 4.7,
      intro: '크리스마스엔 일하는 게 더 좋아요. 카페·판매 경력 1년 반.',
    },
    // 사업주 역할로 볼 때 쓰는 가상 매장
    owner: { id: 'own1', name: '이사장', shop: '크리스마스 로스터리 카페' },
    requests: [
      {
        id: 'r1', shop: '크리스마스 로스터리 카페', address: '서울 마포구 합정동 123-4', region: '마포구', distanceKm: 1.2,
        category: '카페', date: '2026-12-25', start: '18:00', end: '22:00', breakMin: 30,
        tasks: '음료 제조, 포스 결제, 마감 청소', needExp: '카페 경력 3개월 이상',
        basePay: 75000, extraPay: 20000, maxExtra: 35000, negotiable: true, deadline: '2026-12-24T18:00', confirmBy: '2026-12-25T08:00', instantConfirm: false,
        notes: '검정 상의 착용, 앞치마 제공', status: 'recruiting', ownerToken: 'own-r1',
        requesterId: 'u1', requesterName: '김솔로', createdAt: '2026-12-18T10:00',
      },
      {
        id: 'r2', shop: '홍대 파스타 키친', address: '서울 마포구 서교동 45-6', region: '마포구', distanceKm: 0.8,
        category: '음식점', date: '2026-12-25', start: '11:00', end: '17:00', breakMin: 60,
        tasks: '홀 서빙, 테이블 정리', needExp: '서빙 경험 있으면 좋음',
        basePay: 65000, extraPay: 15000, negotiable: false, deadline: '2026-12-23T12:00',
        notes: '운동화 필수', status: 'confirmed', ownerToken: 'own-r2',
        requesterId: 'u1', requesterName: '김솔로', createdAt: '2026-12-16T09:00', sharedAt: '2026-12-16T12:00',
        deposit: { paid: true, amount: 15000, at: '2026-12-17T15:00' },
      },
      {
        id: 'r3', shop: '연남 케이크 하우스', address: '서울 마포구 연남동 22-1', region: '마포구', distanceKm: 1.9,
        category: '판매', date: '2026-12-25', start: '10:00', end: '16:00', breakMin: 30,
        tasks: '케이크 픽업 응대, 포장', needExp: '판매 경험',
        basePay: 70000, extraPay: 30000, negotiable: true, deadline: '2026-12-23T12:00',
        notes: '대기 줄이 길어요. 체력 필요', status: 'recruiting', ownerToken: 'own-r3',
        requesterId: 'u2', requesterName: '박지민', createdAt: '2026-12-17T20:00',
      },
      {
        id: 'r4', shop: '성수 크리스마스 팝업', address: '서울 성동구 성수동 77', region: '성동구', distanceKm: 6.5,
        category: '행사', date: '2026-12-25', start: '13:00', end: '21:00', breakMin: 60,
        tasks: '입장 안내, 굿즈 판매', needExp: '행사 스태프 경험',
        basePay: 91000, extraPay: 25000, negotiable: true, deadline: '2026-12-22T20:00',
        notes: '유니폼 제공', urgent: true, status: 'recruiting', ownerToken: 'own-r4',
        requesterId: 'u3', requesterName: '최하준', createdAt: '2026-12-18T14:00',
      },
      {
        id: 'r5', shop: '신촌 24시 편의점', address: '서울 서대문구 창천동 10', region: '서대문구', distanceKm: 2.8,
        category: '편의점', date: '2026-12-25', start: '22:00', end: '06:00', breakMin: 60,
        tasks: '계산, 진열, 야간 정리', needExp: '편의점 경험 필수',
        basePay: 84000, extraPay: 40000, negotiable: true, deadline: '2026-12-24T12:00',
        notes: '야간 근무(크리스마스 밤)', urgent: true, status: 'recruiting', ownerToken: 'own-r5',
        requesterId: 'u4', requesterName: '정서윤', createdAt: '2026-12-18T22:00',
      },
      {
        id: 'r6', shop: '이태원 브런치 바', address: '서울 용산구 이태원동 5', region: '용산구', distanceKm: 5.1,
        category: '음식점', date: '2026-12-25', start: '09:00', end: '15:00', breakMin: 30,
        tasks: '주방 보조, 설거지', needExp: '무관',
        basePay: 66000, extraPay: 10000, negotiable: true, deadline: '2026-12-24T09:00',
        notes: '', status: 'recruiting', ownerToken: 'own-r6',
        requesterId: 'u5', requesterName: '한도현', createdAt: '2026-12-19T08:00',
      },
    ],
    applications: [
      { id: 'a1', requestId: 'r1', workerId: 'w1', proposedExtra: 30000, message: '바리스타 2급 있어요. 연말 카페 마감까지 해 봤습니다.', ownerApproved: true, selected: false, agreed: false, createdAt: '2026-12-18T11:20' },
      { id: 'a2', requestId: 'r1', workerId: 'w5', proposedExtra: 20000, message: '처음 조건 그대로 좋아요!', ownerApproved: null, selected: false, agreed: false, createdAt: '2026-12-18T13:05' },
      { id: 'a3', requestId: 'r1', workerId: 'w6', proposedExtra: 25000, message: '카페 2년, 행사 경험도 있어요.', ownerApproved: true, selected: false, agreed: false, createdAt: '2026-12-18T15:40' },
      { id: 'a4', requestId: 'r1', workerId: 'w2', proposedExtra: 15000, message: '카페는 처음이지만 빨리 배워요.', ownerApproved: false, selected: false, agreed: false, createdAt: '2026-12-18T19:10' },
      { id: 'a5', requestId: 'r2', workerId: 'w4', proposedExtra: 15000, message: '음식점 4년차입니다.', ownerApproved: true, selected: true, agreed: true, createdAt: '2026-12-16T10:00' },
      { id: 'a6', requestId: 'r2', workerId: 'w1', proposedExtra: 15000, message: '홀 서빙 가능해요.', ownerApproved: true, selected: false, agreed: false, createdAt: '2026-12-16T11:00' },
      { id: 'a7', requestId: 'r3', workerId: 'u1', proposedExtra: 35000, message: '판매 경력 있어요. 줄 응대 자신 있습니다.', ownerApproved: true, selected: false, agreed: false, createdAt: '2026-12-18T09:30' },
      { id: 'a8', requestId: 'r4', workerId: 'w3', proposedExtra: 25000, message: '행사 스태프 3년.', ownerApproved: null, selected: false, agreed: false, createdAt: '2026-12-18T16:00' },
      { id: 'a9', requestId: 'r5', workerId: 'w2', proposedExtra: 45000, message: '편의점 야간 1년 했어요.', ownerApproved: null, selected: false, agreed: false, createdAt: '2026-12-19T07:00' },
    ],
    workers: [
      { id: 'w1', name: '박하늘', region: '마포구', radiusKm: 3, categories: ['카페', '음식점'], expYears: 2.5, certs: ['바리스타 2급'], slots: ['2026-12-25T16', '2026-12-25T17', '2026-12-25T18', '2026-12-25T19', '2026-12-25T20', '2026-12-25T21'], minHours: 3, minHourly: 12000, mode: 'both', arriveMin: 30, trust: 4.9, public: true, intro: '연말 카페 근무 경험 많아요.' },
      { id: 'w2', name: '이도윤', region: '서대문구', radiusKm: 5, categories: ['편의점', '판매'], expYears: 1, certs: [], slots: ['2026-12-25T22', '2026-12-25T23', '2026-12-26T00', '2026-12-26T01'], minHours: 4, minHourly: 11000, mode: 'normal', arriveMin: 60, trust: 4.6, public: true, intro: '야간 근무 괜찮아요.' },
      { id: 'w3', name: '최유나', region: '성동구', radiusKm: 8, categories: ['행사', '판매'], expYears: 3, certs: ['식품위생교육'], slots: ['2026-12-25T10', '2026-12-25T11', '2026-12-25T12', '2026-12-25T13', '2026-12-25T14', '2026-12-25T15', '2026-12-25T16', '2026-12-25T17'], minHours: 4, minHourly: 13000, mode: 'standby', arriveMin: 30, trust: 4.8, public: true, intro: '행사 스태프 3년, 대기 계약 선호.' },
      { id: 'w4', name: '정민재', region: '용산구', radiusKm: 4, categories: ['음식점'], expYears: 4, certs: ['한식조리기능사'], slots: ['2026-12-25T09', '2026-12-25T10', '2026-12-25T11', '2026-12-25T12', '2026-12-25T13', '2026-12-25T14'], minHours: 4, minHourly: 13000, mode: 'both', arriveMin: 30, trust: 4.7, public: true, intro: '주방·홀 모두 가능.' },
      { id: 'w5', name: '한지우', region: '마포구', radiusKm: 2, categories: ['카페'], expYears: 0.5, certs: [], slots: ['2026-12-25T18', '2026-12-25T19', '2026-12-25T20', '2026-12-25T21'], minHours: 2, minHourly: 10320, mode: 'normal', arriveMin: 15, trust: 4.3, public: true, intro: '집이 합정이에요.' },
      { id: 'w6', name: '오세린', region: '강남구', radiusKm: 10, categories: ['카페', '행사'], expYears: 2, certs: ['바리스타 1급'], slots: ['2026-12-24T18', '2026-12-24T19', '2026-12-25T18', '2026-12-25T19', '2026-12-25T20', '2026-12-25T21'], minHours: 3, minHourly: 12500, mode: 'both', arriveMin: 60, trust: 4.5, public: true, intro: '카페 2년, 행사 진행도 해요.' },
    ],
    offers: [
      { id: 'o1', workerId: 'u1', fromId: 'own2', fromRole: 'owner', fromName: '망원 베이글 하우스', pay: 90000, hours: 6, message: '25일 오전 오픈 같이 해요!', status: 'pending', createdAt: '2026-12-18T18:00' },
      { id: 'o2', workerId: 'w1', fromId: 'u1', fromRole: 'requester', fromName: '김솔로', pay: 95000, hours: 3.5, message: '25일 저녁 카페 대타 가능하실까요?', status: 'pending', createdAt: '2026-12-19T09:00' },
    ],
    standby: [
      { id: 'sb1', workerId: 'w3', start: '2026-12-25T10:00', end: '2026-12-25T18:00', region: '성동구', arriveMin: 30, standbyPay: 20000, hourly: 13000, maxHours: 6, status: '대기 가능' },
    ],
    standbyOffers: [
      { id: 'so1', standbyId: 'sb1', ownerShop: '성수 크리스마스 팝업', standbyPay: 25000, hourly: 14000, callRule: '호출 후 30분 안에 도착', status: 'pending' },
    ],
    emergencies: [
      { id: 'e1', shop: '합정 치킨 하우스', address: '서울 마포구 합정동 9', region: '마포구', task: '홀 서빙, 포장 응대', start: '2026-12-25T19:00', end: '2026-12-25T23:00', arriveMin: 30, respondMin: 10, basePay: 52000, urgentExtra: 20000, status: 'open' },
      { id: 'e2', shop: '을지로 와인바', address: '서울 중구 을지로3가 3', region: '중구', task: '바 보조, 설거지', start: '2026-12-24T20:00', end: '2026-12-25T00:00', arriveMin: 60, respondMin: 15, basePay: 52000, urgentExtra: 30000, status: 'open' },
    ],
    notifications: [
      { id: 'n1', to: 'u1', text: '새로운 대타 지원자가 있어요. (크리스마스 로스터리 카페)', at: '2026-12-18T19:10', read: false },
      { id: 'n2', to: 'u1', text: '사장님이 근무를 승인했어요. (연남 케이크 하우스)', at: '2026-12-18T21:00', read: false },
      { id: 'n3', to: 'u1', text: '크리스마스 근무가 확정됐어요. (홍대 파스타 키친)', at: '2026-12-17T15:00', read: true },
      { id: 'n4', to: 'u1', text: '새로운 근무 제안이 도착했어요. (망원 베이글 하우스)', at: '2026-12-18T18:00', read: false },
    ],
    // 화면 상태(홈 탭·정렬·필터). 다른 화면은 쓰지 않아도 된다.
    ui: {
      homeTab: 'requests',
      sort: 'deadline',
      filters: { region: '', category: '', time: '', minBase: 0, minExtra: 0, minTotal: 0, minExp: 0, urgentOnly: false, negotiableOnly: false },
    },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.requests) && Array.isArray(s.applications)) return fill(s);
    }
  } catch (e) {
    console.warn('[store] 저장된 상태를 못 읽어 초기값으로 시작', e);
  }
  return seed();
}

// 예전 저장본에 빠진 칸이 있으면 초기값으로 채운다.
function fill(s) {
  const base = seed();
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  if (!s.ui.filters) s.ui.filters = base.ui.filters;
  return s;
}

let state = load();
const listeners = new Set();
let pending = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[store] 저장 실패', e);
  }
}

function emit() {
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    for (const fn of listeners) {
      try {
        fn(state);
      } catch (e) {
        console.error('[store] 구독 함수 오류', e);
      }
    }
  });
}

export const store = {
  get() {
    return state;
  },
  set(fn) {
    const r = fn(state);
    if (r && typeof r === 'object' && r !== state && Array.isArray(r.requests)) state = r;
    save();
    emit();
    return state;
  },
  reset() {
    if (SERVER) {
      server.run((a) => a.reset());
      return state;
    }
    state = seed();
    save();
    emit();
    return state;
  },
  get role() {
    const r = localStorage.getItem(ROLE_KEY);
    return ROLES.includes(r) ? r : 'requester';
  },
  setRole(r) {
    if (!ROLES.includes(r)) return;
    localStorage.setItem(ROLE_KEY, r);
    emit();
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  uid(prefix = 'id') {
    return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  },
  // 알림 하나 추가 (set 안에서 불러도, 밖에서 불러도 된다)
  notify(to, text, s = state) {
    s.notifications.unshift({ id: store.uid('n'), to, text, at: nowIso(), read: false });
    if (s === state) {
      save();
      emit();
    }
  },
};

export function nowIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// 다른 탭에서 바뀌면 다시 읽는다 (사업주 링크를 새 탭으로 열었을 때).
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === ROLE_KEY || e.key === null) {
    state = load();
    emit();
  }
});

// ── 서버 모드 어댑터 (?server=1, http 일 때만) ─────────────────
// 상태는 GET /api/state 로 받고(store.js 모양 그대로), 화면 동작은 server.run(a => a.requests.apply(...))로
// API 를 부른 뒤 상태를 다시 받는다. 규칙 검사·상태 변경·알림은 서버가 한다.
export const SERVER = serverEnabled();
// 입력 화면에서는 주기적으로 다시 받지 않는다 (입력 중인 폼이 다시 그려지지 않게)
const NO_SYNC = new Set(['s04', 's05', 's06', 's08', 's10', 's11', 's12', 's15', 's16', 's17', 's19', 'a05w', 'a06']);
// 서버 영어 상태 → 화면이 쓰는 한국어 라벨 (대기·긴급 화면)
const LABELS = {
  standby: { available: '대기 가능', offered: '제안 접수', contracted: '대기 계약 확정' },
  standbyOffers: { pending: '제안 접수', accepted: '대기 계약 확정', auto_rejected: '자동 거절', rejected: '거절' },
};
function normalize(s) {
  for (const [k, map] of Object.entries(LABELS)) {
    if (Array.isArray(s[k])) s[k] = s[k].map((x) => (map[x.status] ? { ...x, status: map[x.status], serverStatus: x.status } : x));
  }
  return s;
}
let lastKey = '';
async function pull(force = false) {
  const s = normalize(await api.state(state.me?.id || 'u1'));
  const key = JSON.stringify({ ...s, meta: null, market: s.market ? { ...s.market, at: null } : null });
  if (!force && key === lastKey) return state;
  lastKey = key;
  state = { ...state, ...s, ui: state.ui || s.ui };
  save();
  emit();
  return state;
}
const routeName = () => (location.hash.match(/^#\/([^?]+)/) || [])[1] || '';

export const server = {
  on: SERVER,
  api,
  pull: () => pull(true),
  // fn(api) 실행 → 상태 다시 받기. 실패하면 onError(서버의 한국어 메시지)를 부르고 null 을 돌려준다.
  async run(fn, onError) {
    try {
      const out = await fn(api);
      await pull(true);
      return out ?? true;
    } catch (e) {
      console.warn('[server]', e);
      if (onError) onError(e?.message || '서버에 연결하지 못했어요.');
      return null;
    }
  },
  // 1인 시연 '데모:' 버튼 — 요청자 대신 응답: 상한(요청자만 보는 maxExtra) 안이면 합의, 넘으면 중간값 역제안
  demoRequesterReply(app, r, onError) {
    return server.run(async (a) => {
      const as = a.as(r.requesterId);
      const full = await as.requests.get(r.id);
      const ask = Number(app.proposedExtra) || 0;
      const cap = Number(full.maxExtra ?? (Number(full.extraPay) || 0) + 10000);
      if (ask <= cap) {
        await as.applications.accept(app.id);
        return 'accept';
      }
      const prev = Number(app.counterExtra ?? full.extraPay) || 0;
      const counter = Math.min(cap, Math.round((prev + ask) / 2 / 1000) * 1000);
      await as.applications.counter(app.id, counter, '마감 청소까지 부탁드려요.');
      return 'counter';
    }, onError);
  },
  // 사장님 승인 흉내: 요청자 이름표로 승인 링크 토큰을 받아 승인한다
  demoOwnerApprove(r, appIds, onError) {
    return server.run(async (a) => {
      const full = await a.as(r.requesterId).requests.get(r.id);
      return a.owner.decide(full.ownerToken, '1225', { approve: appIds, reviewed: appIds });
    }, onError);
  },
};

// 지원자 수: 서버 모드에서는 남의 요청에 들어온 지원서가 오지 않으므로(비공개 입찰) 서버가 센 값을 쓴다
export function applicantCount(r, st = state) {
  if (!r) return 0;
  return r.applicantCount ?? (st.applications || []).filter((a) => a.requestId === r.id).length;
}

if (SERVER) {
  api.setUser(state.me?.id || 'u1');
  pull(true).catch((e) => console.warn('[server] 상태를 받지 못했어요', e));
  setInterval(() => {
    if (document.hidden || NO_SYNC.has(routeName())) return;
    pull(false).catch(() => {});
  }, 4000);
}

export default store;
