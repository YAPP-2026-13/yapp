// 거래(확정 이후 상태)와 시세
'use strict';
const express = require('express');
const flow = require('../flow');
const { rawAll, findById } = require('../db');
const { wrap, requireViewer, personIds, forbidden, notFound } = require('../util');

const router = express.Router();

function isParty(d, viewer) {
  return [d.requesterId, d.ownerId, ...personIds(d.workerId)].filter(Boolean).includes(viewer);
}

router.get('/deals', wrap((req, res) => {
  const viewer = requireViewer(req);
  res.json(rawAll('deals', 'SELECT * FROM deals ORDER BY rowid DESC').filter((d) => isParty(d, viewer)));
}));

router.get('/deals/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  const d = findById('deals', req.params.id);
  if (!d) throw notFound('거래');
  if (!isParty(d, viewer)) throw forbidden('not_party', '거래 당사자만 볼 수 있어요.');
  res.json(d);
}));

// body: { status: 'working' | 'done' | 'settled' | 'canceled', reason? }
router.post('/deals/:id/status', wrap((req, res) => {
  res.json(flow.setDealStatus(req.params.id, req.body || {}, requireViewer(req)));
}));

// 시세: 확정·완료 거래 집계 (최근 체결가·평균). 개별 제안 금액은 없음.
router.get('/market', wrap((req, res) => {
  res.json(flow.market());
}));

module.exports = router;
