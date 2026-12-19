// 근무 가능 시간(workers)·직접 제안(offers)·대기 계약(standby)·긴급 호출(emergencies) 라우트
'use strict';
const express = require('express');
const { insert, update, findById, findAll, rawAll, tx } = require('../db');
const {
  MIN_WAGE, wrap, viewerOf, requireViewer, personIds, notify, nowIso, uid, int, text,
  bad, forbidden, notFound, conflict, isoInterval,
} = require('../util');
const flow = require('../flow');

const router = express.Router();

// ── 근무 가능 시간 등록 (PRD 4.4) ─────────────────────────
router.get('/workers', wrap((req, res) => {
  const viewer = viewerOf(req);
  const mine = personIds(viewer);
  let rows = findAll('workers', {}, 'rowid ASC').filter((w) => w.public || mine.includes(w.id) || mine.includes(w.userId));
  if (req.query.region) rows = rows.filter((w) => w.region === req.query.region);
  if (req.query.category) rows = rows.filter((w) => (w.categories || []).includes(req.query.category));
  if (req.query.mode) rows = rows.filter((w) => w.mode === req.query.mode || w.mode === 'both');
  res.json(rows);
}));

router.get('/workers/:id', wrap((req, res) => {
  const w = findById('workers', req.params.id);
  if (!w) throw notFound('근무자');
  if (!w.public && !personIds(viewerOf(req)).includes(w.id)) throw forbidden('private_profile', '비공개 프로필이에요.');
  res.json(w);
}));

function validateWorker(d, partial) {
  if (!partial || 'minHourly' in d) {
    const h = int(d.minHourly ?? MIN_WAGE, 'minHourly');
    if (h < MIN_WAGE) throw bad('below_min_wage', `희망 시급은 최저임금 ${MIN_WAGE.toLocaleString()}원 이상이어야 해요.`, { minHourly: MIN_WAGE });
    d.minHourly = h;
  }
  if ('slots' in d && !Array.isArray(d.slots)) throw bad('invalid_slots', "slots 는 ['2026-12-25T18', ...] 배열이에요.");
  if (!partial && (!Array.isArray(d.slots) || !d.slots.length)) throw bad('missing_field', '근무 가능 시간(slots)을 하나 이상 골라 주세요.', { field: 'slots' });
  if ('mode' in d && !['normal', 'standby', 'both'].includes(d.mode)) throw bad('invalid_mode', 'mode 는 normal | standby | both 예요.');
  return d;
}

router.post('/workers', wrap((req, res) => {
  const viewer = requireViewer(req);
  const d = validateWorker({ ...req.body }, false);
  const u = findById('users', viewer);
  const w = insert('workers', {
    categories: [], certs: [], minHours: 1, mode: 'normal', arriveMin: 30, public: true,
    ...d, id: d.id && !findById('workers', d.id) ? d.id : uid('w'), userId: viewer, name: d.name || u?.name || viewer, trust: u?.trust ?? 0,
  });
  res.status(201).json(w);
}));

router.patch('/workers/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  const w = findById('workers', req.params.id);
  if (!w) throw notFound('근무자');
  if (!personIds(viewer).includes(w.id) && w.userId !== viewer) throw forbidden('not_you', '본인 프로필만 고칠 수 있어요.');
  const { id, userId, trust, ...d } = req.body || {}; // eslint-disable-line no-unused-vars
  res.json(update('workers', w.id, validateWorker(d, true)));
}));

// ── 직접 근무 제안 (S15) ───────────────────────────────────
router.get('/offers', wrap((req, res) => {
  const viewer = requireViewer(req);
  const mine = personIds(viewer);
  res.json(findAll('offers', {}, 'rowid ASC').filter((o) => mine.includes(o.workerId) || o.fromId === viewer));
}));

router.post('/offers', wrap((req, res) => {
  const viewer = requireViewer(req);
  const b = req.body || {};
  const workerId = text(b.workerId, 'workerId');
  const pay = int(b.pay, 'pay', { min: 1 });
  const hours = Number(b.hours);
  if (!(hours > 0)) throw bad('missing_field', 'hours(근무 시간)이 필요해요.', { field: 'hours' });
  const min = Math.ceil(MIN_WAGE * hours);
  if (pay < min) throw bad('below_min_wage', `제안 금액이 최저임금(${MIN_WAGE.toLocaleString()}원 × ${hours}시간 = ${min.toLocaleString()}원)보다 적어요.`, { minPay: min });
  const u = findById('users', viewer);
  const o = tx(() => {
    const row = insert('offers', {
      ...b, id: uid('o'), workerId, fromId: viewer, fromRole: b.fromRole || (u?.role === 'owner' ? 'owner' : 'requester'),
      fromName: b.fromName || u?.shop || u?.name || viewer, pay, hours, message: b.message || '', status: 'pending', createdAt: nowIso(),
    });
    notify(workerId, `새로운 근무 제안이 도착했어요. ${pay.toLocaleString()}원 (${row.fromName})`, 'offer', row.id);
    return row;
  });
  res.status(201).json(o);
}));

function decideOffer(status) {
  return wrap((req, res) => {
    const viewer = requireViewer(req);
    const o = findById('offers', req.params.id);
    if (!o) throw notFound('제안');
    if (!personIds(viewer).includes(o.workerId)) throw forbidden('not_worker', '제안받은 근무자만 답할 수 있어요.');
    if (o.status !== 'pending') throw conflict('already_decided', '이미 답한 제안이에요.');
    const out = tx(() => {
      const next = update('offers', o.id, { status, decidedAt: nowIso() });
      notify(o.fromId, `근무 제안이 ${status === 'accepted' ? '수락' : '거절'}됐어요. (${o.fromName || ''})`, `offer_${status}`, o.id);
      return next;
    });
    res.json(out);
  });
}
router.post('/offers/:id/accept', decideOffer('accepted'));
router.post('/offers/:id/reject', decideOffer('rejected'));

// ── 대기 계약 (PRD 5.1, 역경매) ───────────────────────────
router.get('/standby', wrap((req, res) => {
  res.json(findAll('standby', {}, 'rowid ASC'));
}));

router.post('/standby', wrap((req, res) => {
  const viewer = requireViewer(req);
  const b = req.body || {};
  const start = text(b.start, 'start');
  const end = text(b.end, 'end');
  const hourly = int(b.hourly ?? MIN_WAGE, 'hourly');
  if (hourly < MIN_WAGE) throw bad('below_min_wage', `희망 근무 시급은 최저임금 ${MIN_WAGE.toLocaleString()}원 이상이어야 해요.`);
  const interval = isoInterval(start, end);
  const workerId = b.workerId && personIds(viewer).includes(b.workerId) ? b.workerId : viewer;
  flow.assertNoOverlap(workerId, interval);
  const sb = insert('standby', { ...b, id: uid('sb'), workerId, start, end, hourly, standbyPay: int(b.standbyPay ?? 0, 'standbyPay'), status: 'available' });
  res.status(201).json(sb);
}));

router.get('/standby-offers', wrap((req, res) => {
  const q = req.query.standbyId ? { standbyId: req.query.standbyId } : {};
  res.json(findAll('standbyOffers', q, 'rowid ASC'));
}));

router.post('/standby/:id/offers', wrap((req, res) => {
  const viewer = requireViewer(req);
  const sb = findById('standby', req.params.id);
  if (!sb) throw notFound('대기 등록');
  if (['contracted', '대기 계약 확정'].includes(sb.status)) throw conflict('already_contracted', '이미 대기 계약이 확정됐어요.');
  const b = req.body || {};
  const hourly = int(b.hourly, 'hourly');
  if (hourly < MIN_WAGE) throw bad('below_min_wage', `실제 근무 시급은 최저임금 ${MIN_WAGE.toLocaleString()}원 이상이어야 해요.`);
  const u = findById('users', viewer);
  const so = tx(() => {
    const row = insert('standbyOffers', {
      ...b, id: uid('so'), standbyId: sb.id, ownerId: viewer, ownerShop: b.ownerShop || u?.shop || u?.name || viewer,
      standbyPay: int(b.standbyPay, 'standbyPay'), hourly, callRule: b.callRule || '', status: 'pending', createdAt: nowIso(),
    });
    if (['available', '대기 가능'].includes(sb.status)) update('standby', sb.id, { status: 'offered' });
    notify(sb.workerId, `대기 계약 제안이 도착했어요. 대기 보상 ${row.standbyPay.toLocaleString()}원 (${row.ownerShop})`, 'standby_offer', row.id);
    return row;
  });
  res.status(201).json(so);
}));

const isRejected = (s) => ['rejected', 'auto_rejected', '거절', '자동 거절'].includes(s);
const isAccepted = (s) => ['accepted', '대기 계약 확정'].includes(s);

// 하나를 수락하면 같은 대기 등록의 나머지 제안은 자동 거절
router.post('/standby-offers/:id/accept', wrap((req, res) => {
  const viewer = requireViewer(req);
  const so = findById('standbyOffers', req.params.id);
  if (!so) throw notFound('대기 제안');
  const sb = findById('standby', so.standbyId);
  if (!personIds(viewer).includes(sb.workerId)) throw forbidden('not_worker', '대기 등록한 근무자만 수락할 수 있어요.');
  if (isAccepted(so.status) || isRejected(so.status)) throw conflict('already_decided', '이미 답한 제안이에요.');
  const interval = isoInterval(sb.start, sb.end);
  flow.assertNoOverlap(sb.workerId, interval);
  const out = tx(() => {
    const at = nowIso();
    update('standbyOffers', so.id, { status: 'accepted', decidedAt: at });
    const autoRejected = [];
    for (const other of findAll('standbyOffers', { standbyId: sb.id })) {
      if (other.id === so.id || isRejected(other.status) || isAccepted(other.status)) continue;
      update('standbyOffers', other.id, { status: 'auto_rejected', decidedAt: at });
      autoRejected.push(other.id);
      notify(other.ownerId || 'owner', `근무자가 다른 대기 계약을 골라 제안이 자동 거절됐어요. (${other.ownerShop})`, 'standby_auto_rejected', other.id);
    }
    update('standby', sb.id, { status: 'contracted' });
    const deal = insert('deals', {
      id: uid('d'), kind: 'standby', refId: so.id, workerId: sb.workerId, ownerId: so.ownerId, shop: so.ownerShop,
      basePay: so.standbyPay, extraPay: 0, total: so.standbyPay, ...interval, status: 'contracted', escrowStatus: 'none', confirmedAt: at, createdAt: at, updatedAt: at,
    });
    notify(sb.workerId, `대기 계약이 확정됐어요. 호출이 없어도 대기 보상 ${so.standbyPay.toLocaleString()}원을 받아요. (${so.ownerShop})`, 'standby_contracted', deal.id);
    notify(so.ownerId || 'owner', `대기 계약이 확정됐어요. (${so.ownerShop})`, 'standby_contracted', deal.id);
    return { offer: findById('standbyOffers', so.id), autoRejected, deal };
  });
  res.json(out);
}));

router.post('/standby-offers/:id/reject', wrap((req, res) => {
  const viewer = requireViewer(req);
  const so = findById('standbyOffers', req.params.id);
  if (!so) throw notFound('대기 제안');
  const sb = findById('standby', so.standbyId);
  if (!personIds(viewer).includes(sb.workerId)) throw forbidden('not_worker', '대기 등록한 근무자만 거절할 수 있어요.');
  const next = tx(() => {
    const row = update('standbyOffers', so.id, { status: 'rejected', decidedAt: nowIso() });
    notify(so.ownerId || 'owner', `대기 계약 제안이 거절됐어요. (${so.ownerShop})`, 'standby_rejected', so.id);
    return row;
  });
  res.json(next);
}));

// ── 긴급 호출 (PRD 5.2) ───────────────────────────────────
router.get('/emergencies', wrap((req, res) => {
  res.json(findAll('emergencies', {}, 'rowid ASC'));
}));

router.post('/emergencies', wrap((req, res) => {
  const viewer = requireViewer(req);
  const b = req.body || {};
  const shop = text(b.shop, 'shop');
  const start = text(b.start, 'start');
  const end = text(b.end, 'end');
  const basePay = int(b.basePay, 'basePay', { min: 1 });
  const interval = isoInterval(start, end);
  const hours = (new Date(interval.endAt) - new Date(interval.startAt)) / 3600000;
  const min = Math.ceil(MIN_WAGE * hours);
  if (basePay < min) throw bad('below_min_wage', `기본 급여가 최저임금(${MIN_WAGE.toLocaleString()}원 × ${hours}시간 = ${min.toLocaleString()}원)보다 적어요.`, { minBasePay: min });
  const e = tx(() => {
    const row = insert('emergencies', { ...b, id: uid('e'), shop, start, end, basePay, urgentExtra: int(b.urgentExtra ?? 0, 'urgentExtra'), status: 'open', ownerId: viewer, createdAt: nowIso() });
    // 사전 대기 계약 인력 먼저, 그다음 공개 근무자에게 호출
    const contracted = rawAll('deals', "SELECT * FROM deals WHERE kind = 'standby' AND status = 'contracted'").map((d) => d.workerId);
    const pool = [...new Set([...contracted, ...findAll('workers', {}).filter((w) => w.public && w.mode !== 'standby_only').map((w) => w.id)])];
    for (const w of pool) notify(w, `지금 근무 가능한가요? ${shop} 긴급 호출 (기본 ${basePay.toLocaleString()}원 + 긴급 ${row.urgentExtra.toLocaleString()}원)`, 'emergency_call', row.id);
    return { ...row, notified: pool.length };
  });
  res.status(201).json(e);
}));

router.post('/emergencies/:id/accept', wrap((req, res) => {
  const viewer = requireViewer(req);
  const e = findById('emergencies', req.params.id);
  if (!e) throw notFound('긴급 요청');
  if (!['open', '호출 요청'].includes(e.status)) throw conflict('closed', '이미 다른 사람이 수락했거나 끝난 호출이에요.');
  const workerId = req.body?.workerId && personIds(viewer).includes(req.body.workerId) ? req.body.workerId : viewer;
  flow.assertNoOverlap(workerId, isoInterval(e.start, e.end));
  const out = tx(() => {
    const row = update('emergencies', e.id, { status: 'accepted', workerId, acceptedAt: nowIso() });
    notify(e.ownerId || 'owner', `긴급 호출이 수락됐어요. 확정해 주세요. (${e.shop})`, 'emergency_accepted', e.id);
    return row;
  });
  res.json(out);
}));

// 근무자 수락 + 사업주 확정 → 거래 성립
router.post('/emergencies/:id/confirm', wrap((req, res) => {
  requireViewer(req);
  const e = findById('emergencies', req.params.id);
  if (!e) throw notFound('긴급 요청');
  if (e.status !== 'accepted' || !e.workerId) throw conflict('not_accepted', '근무자가 수락한 뒤에 확정할 수 있어요.');
  const interval = isoInterval(e.start, e.end);
  flow.assertNoOverlap(e.workerId, interval);
  const out = tx(() => {
    const at = nowIso();
    update('emergencies', e.id, { status: 'confirmed', confirmedAt: at });
    const deal = insert('deals', {
      id: uid('d'), kind: 'emergency', refId: e.id, workerId: e.workerId, ownerId: e.ownerId, shop: e.shop,
      basePay: e.basePay, extraPay: e.urgentExtra, total: e.basePay + e.urgentExtra, ...interval, status: 'confirmed', confirmedAt: at, createdAt: at, updatedAt: at,
    });
    notify(e.workerId, `긴급 근무가 확정됐어요. ${e.arriveMin || 30}분 안에 도착해 주세요. (${e.shop})`, 'emergency_confirmed', deal.id);
    return { emergency: findById('emergencies', e.id), deal };
  });
  res.json(out);
}));

module.exports = router;
