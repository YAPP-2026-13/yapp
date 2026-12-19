// 시드: public/js/store.js 의 목업 상태를 그대로 DB 에 넣는다.
// store.js 는 브라우저 모듈이라 window·localStorage 를 잠깐 흉내 내고 불러온다.
// 불러오기에 실패하면(누가 store.js 에 DOM 코드를 넣는 등) server/seed-data.json 사본을 쓴다.
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { insert, tx, clearAll } = require('./db');
const { requestInterval } = require('./util');

const STORE_JS = path.join(__dirname, '..', 'public', 'js', 'store.js');
const SNAPSHOT = path.join(__dirname, 'seed-data.json');

async function loadMockState() {
  const had = { window: 'window' in globalThis, localStorage: 'localStorage' in globalThis };
  const memory = new Map();
  try {
    if (!had.window) globalThis.window = { addEventListener() {}, removeEventListener() {} };
    if (!had.localStorage) {
      globalThis.localStorage = {
        getItem: (k) => (memory.has(k) ? memory.get(k) : null),
        setItem: (k, v) => memory.set(k, String(v)),
        removeItem: (k) => memory.delete(k),
      };
    }
    // 같은 프로세스에서 다시 불러도 새로 읽도록 쿼리를 붙인다 (POST /api/admin/reset)
    const mod = await import(`${pathToFileURL(STORE_JS).href}?t=${Date.now()}`);
    const state = JSON.parse(JSON.stringify(mod.store.reset()));
    return { state, source: 'public/js/store.js' };
  } catch (e) {
    const state = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
    return { state, source: 'server/seed-data.json', warning: e.message };
  } finally {
    if (!had.window) delete globalThis.window;
    if (!had.localStorage) delete globalThis.localStorage;
  }
}

function seedDatabase(state) {
  return tx(() => {
    clearAll();
    const users = new Map();
    const addUser = (u) => {
      if (!u?.id || users.has(u.id)) return;
      users.set(u.id, u);
      insert('users', u);
    };
    const shops = new Map();
    const addShop = (name, more = {}) => {
      if (!name) return null;
      if (shops.has(name)) return shops.get(name);
      const id = `shop${shops.size + 1}`;
      shops.set(name, id);
      insert('shops', { id, name, ...more });
      return id;
    };

    const me = state.me || {};
    addUser({ ...me, role: 'requester' });
    if (state.owner) addUser({ id: state.owner.id, name: state.owner.name, role: 'owner', shop: state.owner.shop });
    for (const w of state.workers || []) {
      if (!w.userId) addUser({ id: w.id, name: w.name, role: 'worker', region: w.region, categories: w.categories, expYears: w.expYears, certs: w.certs, trust: w.trust, intro: w.intro });
    }
    for (const r of state.requests || []) addUser({ id: r.requesterId, name: r.requesterName || r.requesterId, role: 'requester', region: r.region });
    for (const o of state.offers || []) if (o.fromId) addUser({ id: o.fromId, name: o.fromName || o.fromId, role: o.fromRole === 'owner' ? 'owner' : 'requester', shop: o.fromRole === 'owner' ? o.fromName : undefined });

    (state.requests || []).forEach((r, i) => {
      const shopId = addShop(r.shop, { address: r.address, region: r.region, category: r.category, ownerId: state.owner?.shop === r.shop ? state.owner.id : undefined });
      const { deposit, ...row } = r;
      insert('requests', { ownerCode: '1225', ...row, shopId, ord: i });
    });
    for (const e of state.emergencies || []) addShop(e.shop, { address: e.address, region: e.region });
    for (const o of state.offers || []) if (o.fromRole === 'owner') addShop(o.fromName, { ownerId: o.fromId });
    for (const so of state.standbyOffers || []) addShop(so.ownerShop);

    const reqById = new Map((state.requests || []).map((r) => [r.id, r]));
    for (const a of state.applications || []) {
      const { history, ...row } = a;
      insert('applications', row);
      const r = reqById.get(a.requestId);
      const list = Array.isArray(history) && history.length ? history : [
        r && { by: 'requester', kind: 'initial', amount: Number(r.extraPay) || 0, at: r.createdAt || '' },
        { by: 'worker', kind: 'offer', amount: Number(a.proposedExtra) || 0, reason: a.message || '', at: a.createdAt || '' },
        a.counterExtra != null && { by: 'requester', kind: 'counter', amount: Number(a.counterExtra) || 0, reason: a.counterMessage || '', at: a.counterAt || '' },
      ].filter(Boolean);
      list.forEach((h, j) => insert('negotiations', {
        id: `${a.id}-h${j}`, requestId: a.requestId, applicationId: a.id, fromRole: h.by, kind: h.kind || 'offer',
        userId: h.by === 'worker' ? a.workerId : r?.requesterId, amount: Number(h.amount) || 0, reason: h.reason, at: h.at || '',
      }));
      // 선택된 지원이 있으면 거래 행을 만든다 (예치 = request.deposit)
      if (a.selected && r) {
        const extra = a.agreedExtra ?? a.proposedExtra ?? r.extraPay ?? 0;
        const paid = !!r.deposit?.paid;
        const confirmedLike = ['confirmed', 'working', 'done', 'settled'].includes(r.status);
        insert('deals', {
          id: `d-${r.id}`, kind: 'substitute', refId: r.id, applicationId: a.id, workerId: a.workerId, requesterId: r.requesterId,
          ownerId: state.owner?.shop === r.shop ? state.owner.id : undefined, shop: r.shop, category: r.category,
          basePay: r.basePay, extraPay: extra, total: (Number(r.basePay) || 0) + extra, ...requestInterval(r),
          status: confirmedLike || ['selected', 'agreed_deposit'].includes(r.status) ? r.status : 'selected',
          escrowStatus: paid ? (r.status === 'settled' ? 'released' : 'held') : 'none',
          escrowAmount: paid ? Number(r.deposit.amount) || extra : 0, escrowAt: r.deposit?.at,
          workerAgreedAt: a.agreed ? (r.deposit?.at || a.createdAt) : undefined,
          confirmedAt: confirmedLike ? (r.deposit?.at || r.createdAt) : undefined,
          createdAt: a.createdAt, updatedAt: r.deposit?.at || a.createdAt,
        });
      }
    }
    for (const w of state.workers || []) insert('workers', w);
    for (const o of state.offers || []) insert('offers', o);
    for (const s of state.standby || []) insert('standby', s);
    for (const so of state.standbyOffers || []) insert('standbyOffers', so);
    for (const e of state.emergencies || []) insert('emergencies', e);
    (state.notifications || []).forEach((n, i) => insert('notifications', { ...n, seq: -i }));

    const counts = {};
    for (const k of ['requests', 'applications', 'workers', 'offers', 'standby', 'standbyOffers', 'emergencies', 'notifications']) counts[k] = (state[k] || []).length;
    counts.users = users.size;
    counts.shops = shops.size;
    return counts;
  });
}

// 화면 상태(ui)는 DB 에 넣지 않고 /api/state 에 기본값으로 붙인다
let defaultUi = null;
function getDefaultUi() {
  return defaultUi ? JSON.parse(JSON.stringify(defaultUi)) : { homeTab: 'requests', sort: 'total', filters: {} };
}

async function reseed({ snapshot = false } = {}) {
  const { state, source, warning } = await loadMockState();
  defaultUi = state.ui || null;
  if (snapshot && source === 'public/js/store.js') fs.writeFileSync(SNAPSHOT, `${JSON.stringify(state, null, 2)}\n`);
  const counts = seedDatabase(state);
  return { source, warning, counts };
}

// 서버가 시작할 때 ui 기본값만 미리 읽어 둔다 (DB 는 건드리지 않음)
async function warmDefaults() {
  try {
    const { state } = await loadMockState();
    defaultUi = state.ui || null;
  } catch { /* 기본값 사용 */ }
}

module.exports = { loadMockState, seedDatabase, reseed, getDefaultUi, warmDefaults };
