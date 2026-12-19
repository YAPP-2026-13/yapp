// GET /api/state: store.js 상태 모양 그대로 한 번에. 알림·사용자·관리(리셋)·상태 확인.
'use strict';
const express = require('express');
const { findById, findAll, rawAll, update } = require('../db');
const { wrap, viewerOf, requireViewer, personIds, countRows, notFound, nowIso, MIN_WAGE } = require('../util');
const flow = require('../flow');
const seed = require('../seed');

const router = express.Router();

function userShape(u, workerIds) {
  if (!u) return null;
  const { role, shop, ...me } = u; // eslint-disable-line no-unused-vars
  const wid = workerIds.find((id) => id !== u.id);
  return wid ? { ...me, workerId: wid } : me;
}

function notificationsFor(ids) {
  if (!ids.length) return [];
  const params = Object.fromEntries(ids.map((id, i) => [`t${i}`, id]));
  return rawAll('notifications', `SELECT * FROM notifications WHERE "to" IN (${ids.map((_, i) => `$t${i}`).join(',')}) ORDER BY seq DESC, rowid DESC`, params)
    .map(({ seq, kind, refId, ...n }) => n); // eslint-disable-line no-unused-vars
}

// store.js 와 같은 키: me, owner, requests, applications, workers, offers, standby, standbyOffers, emergencies, notifications, ui
// 덧붙인 키: deals, market, meta
function buildState(meId, ownerId) {
  // 처음 보는 id 도 이름표로 받아 준다 (로그인 없는 데모)
  const meUser = findById('users', meId) || { id: meId, name: meId };
  const mine = personIds(meId);
  const owner = (ownerId && findById('users', ownerId)) || rawAll('users', "SELECT * FROM users WHERE role = 'owner' ORDER BY id ASC")[0] || null;
  const requests = flow.listRequests({}, meId);
  const myReqIds = new Set(requests.filter((r) => r.requesterId === meId).map((r) => r.id));
  // 비공개 입찰: 내 요청에 들어온 지원 + 내가 낸 지원만
  const applications = findAll('applications', {}, 'rowid ASC')
    .filter((a) => a.state !== 'closed_overlap') // 화면은 겹쳐서 닫힌 지원을 지운다 (a06)
    .filter((a) => myReqIds.has(a.requestId) || mine.includes(a.workerId))
    .map(flow.appView)
    .map(({ currentExtra, closed, ...a }) => (closed ? { ...a, closed } : a)); // eslint-disable-line no-unused-vars
  return {
    me: userShape(meUser, mine),
    owner: owner ? { id: owner.id, name: owner.name, shop: owner.shop } : null,
    requests,
    applications,
    workers: findAll('workers', {}, 'rowid ASC').filter((w) => w.public !== false || mine.includes(w.id)),
    offers: findAll('offers', {}, 'rowid ASC').filter((o) => mine.includes(o.workerId) || o.fromId === meId),
    standby: findAll('standby', {}, 'rowid ASC'),
    standbyOffers: findAll('standbyOffers', {}, 'rowid ASC'),
    emergencies: findAll('emergencies', {}, 'rowid ASC'),
    notifications: notificationsFor(mine),
    ui: seed.getDefaultUi(),
    deals: rawAll('deals', 'SELECT * FROM deals ORDER BY rowid DESC').filter((d) => d.requesterId === meId || mine.includes(d.workerId) || d.ownerId === meId).map((d) => flow.dealViewFor(d, meId)),
    market: flow.market(),
    meta: { source: 'server', at: nowIso(), minWage: MIN_WAGE },
  };
}

router.get('/state', wrap((req, res) => {
  res.json(buildState(req.query.me || viewerOf(req) || 'u1', req.query.owner));
}));

router.get('/me', wrap((req, res) => {
  const id = requireViewer(req);
  res.json(userShape(findById('users', id), personIds(id)));
}));

router.get('/users', wrap((req, res) => {
  res.json(findAll('users', {}, 'rowid ASC').map(({ id, name, role, shop }) => ({ id, name, role, ...(shop ? { shop } : {}) })));
}));

router.get('/notifications', wrap((req, res) => {
  res.json(notificationsFor(personIds(requireViewer(req))));
}));

router.post('/notifications/read-all', wrap((req, res) => {
  const ids = personIds(requireViewer(req));
  let n = 0;
  for (const id of ids) for (const row of findAll('notifications', { to: id, read: false })) { update('notifications', row.id, { read: true }); n += 1; }
  res.json({ updated: n });
}));

router.post('/notifications/:id/read', wrap((req, res) => {
  const ids = personIds(requireViewer(req));
  const n = findById('notifications', req.params.id);
  if (!n || !ids.includes(n.to)) throw notFound('알림');
  res.json(update('notifications', n.id, { read: true }));
}));

// 시연용 초기화: store.js 목업으로 다시 채운다
router.post('/admin/reset', wrap(async (req, res) => {
  res.json(await seed.reseed());
}));

router.get('/health', wrap((req, res) => {
  const counts = {};
  for (const t of ['users', 'shops', 'requests', 'applications', 'negotiations', 'workers', 'offers', 'standby', 'standbyOffers', 'emergencies', 'deals', 'notifications']) counts[t] = countRows(t);
  res.json({ ok: true, db: 'sqlite (node:sqlite)', counts, now: nowIso() });
}));

module.exports = { router, buildState };
