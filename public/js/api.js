// SOLO EXCHANGE 서버(SQLite) 연결용 fetch 래퍼. 백엔드 워커 소유. 사용법: docs/API.md
//
// 불러오기만 해서는 아무 요청도 보내지 않는다. 정적 공개 링크(dist 한 파일)는 CSP 가 connect-src 'none' 이라
// 서버 없이 지금처럼 localStorage 로 돈다. 서버 모드는 http(s) 로 열고 주소에 ?server=1 이 있을 때만 켜진다
// (기억하지 않는다: 파라미터 없이 열면 언제나 목업. 해시 이동은 ?server=1 을 그대로 둔다).
// api.as('w1').applications.agree(id) 처럼 한 번만 다른 사용자 이름표로 부를 수 있다 (1인 시연의 '데모:' 버튼).
//
//   import { api, pullState } from './api.js';
//   if (api.enabled()) { api.setUser(store.get().me.id); await pullState(store); }
//   await api.requests.apply('r1', { proposedExtra: 30000, message: '...' });

let userId = null;

export function serverEnabled() {
  try {
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
    return new URLSearchParams(location.search).get('server') === '1';
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  constructor(status, data) {
    super((data && data.message) || `API ${status}`);
    this.status = status;
    this.code = data && data.error;
    this.data = data;
  }
}

async function call(who, method, path, body, headers = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who ? { 'X-User-Id': who } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}
const qs = (o = {}) => {
  const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return s ? `?${s}` : '';
};
const enc = encodeURIComponent;

// whoFn: 이 묶음이 쓸 X-User-Id 를 돌려주는 함수
function build(whoFn) {
  const get = (p, h) => call(whoFn(), 'GET', p, undefined, h);
  const post = (p, b, h) => call(whoFn(), 'POST', p, b === undefined ? {} : b, h);
  const patch = (p, b) => call(whoFn(), 'PATCH', p, b);
  return {
  enabled: serverEnabled,
  setUser(id) {
    userId = id || null;
  },
  get user() {
    return whoFn();
  },
  // 한 번만 다른 사용자로 부르기
  as: (id) => build(() => id),

  health: () => get('/health'),
  // store.js 상태 모양 그대로 (me, owner, requests, applications, workers, offers, standby, standbyOffers, emergencies, notifications, ui + deals, market, meta)
  state: (me = whoFn()) => get(`/state${qs({ me })}`),
  reset: () => post('/admin/reset'),
  market: () => get('/market'),

  requests: {
    list: (filters) => get(`/requests${qs(filters)}`), // region, category, urgent, negotiable, minBase, minExtra, minTotal, sort=total|hourly|deadline|distance, mine
    get: (id) => get(`/requests/${enc(id)}`),
    create: (data) => post('/requests', data),
    update: (id, data) => patch(`/requests/${enc(id)}`, data),
    share: (id) => post(`/requests/${enc(id)}/share`),
    cancel: (id, reason) => post(`/requests/${enc(id)}/cancel`, { reason }),
    applications: (id) => get(`/requests/${enc(id)}/applications`),
    apply: (id, { proposedExtra, message, workerId } = {}) => post(`/requests/${enc(id)}/applications`, { proposedExtra, message, workerId }),
    negotiations: (id) => get(`/requests/${enc(id)}/negotiations`),
    select: (id, applicationId) => post(`/requests/${enc(id)}/select`, { applicationId }),
    deposit: (id) => post(`/requests/${enc(id)}/deposit`),
    confirm: (id) => post(`/requests/${enc(id)}/confirm`),
    deal: (id) => get(`/requests/${enc(id)}/deal`),
  },

  applications: {
    list: (opts) => get(`/applications${qs(opts)}`), // { mine: 1 } | { incoming: 1 }
    get: (id) => get(`/applications/${enc(id)}`),
    rebid: (id, { proposedExtra, message } = {}) => patch(`/applications/${enc(id)}`, { proposedExtra, message }),
    counter: (id, amount, reason) => post(`/applications/${enc(id)}/counter`, { amount, reason }),
    acceptCounter: (id) => post(`/applications/${enc(id)}/accept-counter`), // 근무자: 역제안(없으면 최초 추가 보상)에 합의
    rejectCounter: (id) => post(`/applications/${enc(id)}/reject-counter`), // 근무자: 역제안 거절
    accept: (id) => post(`/applications/${enc(id)}/accept`), // 요청자: 근무자 희망 금액에 합의 (상한 안)
    withdraw: (id) => post(`/applications/${enc(id)}/withdraw`), // 근무자: 지원 철회 (지원서 삭제)
    requesterDecline: (id) => post(`/applications/${enc(id)}/requester-decline`), // 요청자: 이 지원자 거절
    agree: (id) => post(`/applications/${enc(id)}/agree`), // 선택된 근무자: 조건 동의 (예치까지 돼 있으면 확정)
    decline: (id) => post(`/applications/${enc(id)}/decline`), // 선택된 근무자: 최종 확정 거절
    negotiations: (id) => get(`/applications/${enc(id)}/negotiations`),
  },

  owner: {
    view: (token, code) => get(`/owner/${enc(token)}`, { 'X-Owner-Code': String(code ?? '') }),
    // approve: 승인할 지원 id 들, rejectAll: 전원 거절, reviewed: 이번에 본 지원 id 들(기본: 전부)
    decide: (token, code, { approve = [], rejectAll = false, reviewed } = {}) => post(`/owner/${enc(token)}/decisions`, { code, approve, rejectAll, reviewed }),
  },

  deals: {
    list: () => get('/deals'),
    get: (id) => get(`/deals/${enc(id)}`),
    setStatus: (id, status, reason) => post(`/deals/${enc(id)}/status`, { status, reason }), // working | done | settled | canceled
  },

  workers: {
    list: (filters) => get(`/workers${qs(filters)}`),
    get: (id) => get(`/workers/${enc(id)}`),
    create: (data) => post('/workers', data),
    update: (id, data) => patch(`/workers/${enc(id)}`, data),
  },

  offers: {
    list: () => get('/offers'),
    create: (data) => post('/offers', data), // { workerId, pay, hours, message }
    accept: (id) => post(`/offers/${enc(id)}/accept`),
    reject: (id) => post(`/offers/${enc(id)}/reject`),
  },

  standby: {
    list: () => get('/standby'),
    create: (data) => post('/standby', data),
    offer: (standbyId, data) => post(`/standby/${enc(standbyId)}/offers`, data), // { ownerShop, standbyPay, hourly, callRule }
    offers: (standbyId) => get(`/standby-offers${qs({ standbyId })}`),
    acceptOffer: (id) => post(`/standby-offers/${enc(id)}/accept`),
    rejectOffer: (id) => post(`/standby-offers/${enc(id)}/reject`),
  },

  emergencies: {
    list: () => get('/emergencies'),
    create: (data) => post('/emergencies', data),
    accept: (id, workerId) => post(`/emergencies/${enc(id)}/accept`, { workerId }),
    confirm: (id) => post(`/emergencies/${enc(id)}/confirm`),
  },

  notifications: {
    list: () => get('/notifications'),
    read: (id) => post(`/notifications/${enc(id)}/read`),
    readAll: () => post('/notifications/read-all'),
  },

  ai: (fn, payload) => post(`/ai/${enc(fn)}`, payload), // 키가 없으면 501 (ai.js 가 시뮬레이션으로 대신함)
  };
}

export const api = build(() => userId);

// 시각만 다른 응답은 같은 것으로 본다 (startSync 가 입력 중인 화면을 다시 그리지 않게)
let lastKey = '';
const keyOf = (s) => JSON.stringify({ ...s, meta: null, market: s.market ? { ...s.market, at: null } : null });

// 서버 상태로 store 를 바꾼다. 화면 상태(ui)와 서버에 없는 클라이언트 전용 칸은 지금 것을 유지한다.
// 바뀐 게 없으면 store.set 을 부르지 않는다 (force 로 강제).
export async function pullState(store, me, { force = false } = {}) {
  const s = await api.state(me || userId || store.get()?.me?.id);
  const key = keyOf(s);
  if (!force && key === lastKey) return s;
  lastKey = key;
  store.set((cur) => ({ ...(cur || {}), ...s, ui: (cur && cur.ui) || s.ui }));
  return s;
}

// 서버 동작 한 번 + 상태 다시 받기. 실패하면 ApiError(status, code, message)를 던진다.
//   await act(store, (a) => a.requests.select(r.id, pick));
export async function act(store, fn) {
  const out = await fn(api);
  await pullState(store, undefined, { force: true });
  return out;
}

// 다른 탭·다른 사람이 바꾼 내용을 주기적으로 받아온다. 멈출 때는 돌려받은 함수를 부른다.
export function startSync(store, intervalMs = 5000) {
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    try {
      await pullState(store);
    } catch (e) {
      console.warn('[api] 상태 받기 실패', e);
    }
    if (!stopped) setTimeout(tick, intervalMs);
  };
  setTimeout(tick, intervalMs);
  return () => {
    stopped = true;
  };
}

export default api;
