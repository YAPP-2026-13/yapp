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
  res.json(rawAll('deals', 'SELECT * FROM deals ORDER BY rowid DESC').filter((d) => isParty(d, viewer)).map((d) => flow.dealViewFor(d, viewer)));
}));

router.get('/deals/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  const d = findById('deals', req.params.id);
  if (!d) throw notFound('거래');
  if (!isParty(d, viewer)) throw forbidden('not_party', '거래 당사자만 볼 수 있어요.');
  res.json(flow.dealViewFor(d, viewer)); // 사장님에게는 대타 거래의 추가 보상·예치금을 뺀다
}));

// body: { status: 'working' | 'done' | 'settled' | 'canceled', reason? }
router.post('/deals/:id/status', wrap((req, res) => {
  const viewer = requireViewer(req);
  res.json(flow.dealViewFor(flow.setDealStatus(req.params.id, req.body || {}, viewer), viewer));
}));

// 시세: 확정·완료 거래 집계 (최근 체결가·평균). 개별 제안 금액은 없음.
router.get('/market', wrap((req, res) => {
  res.json(flow.market());
}));

module.exports = router;
