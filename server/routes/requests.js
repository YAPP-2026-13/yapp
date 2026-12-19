// 대타 요청·지원·선택·예치·확정 라우트 (규칙은 server/flow.js)
'use strict';
const express = require('express');
const flow = require('../flow');
const { wrap, viewerOf, requireViewer, forbidden, personIds } = require('../util');

const router = express.Router();

router.get('/requests', wrap((req, res) => {
  res.json(flow.listRequests(req.query, viewerOf(req)));
}));

router.post('/requests', wrap((req, res) => {
  const r = flow.createRequest(req.body || {}, requireViewer(req));
  res.status(201).json(flow.publicRequest(r, r.requesterId));
}));

router.get('/requests/:id', wrap((req, res) => {
  res.json(flow.publicRequest(flow.getRequestRaw(req.params.id), viewerOf(req)));
}));

router.patch('/requests/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  const { request, reapproval } = flow.updateRequest(req.params.id, req.body || {}, viewer);
  res.json({ request: flow.publicRequest(request, viewer), reapproval });
}));

router.post('/requests/:id/share', wrap((req, res) => {
  res.json(flow.share(req.params.id, requireViewer(req)));
}));

router.post('/requests/:id/cancel', wrap((req, res) => {
  const viewer = requireViewer(req);
  res.json(flow.publicRequest(flow.cancelRequest(req.params.id, viewer, req.body?.reason), viewer));
}));

// 지원 목록: 요청자·매장 사업주는 전부, 근무자는 자기 것만 (비공개 입찰)
router.get('/requests/:id/applications', wrap((req, res) => {
  res.json(flow.applicationsFor(req.params.id, requireViewer(req)));
}));

router.post('/requests/:id/applications', wrap((req, res) => {
  res.status(201).json(flow.apply(req.params.id, req.body || {}, requireViewer(req)));
}));

// 협상 내역: 보이는 지원서의 것만
router.get('/requests/:id/negotiations', wrap((req, res) => {
  res.json(flow.applicationsFor(req.params.id, requireViewer(req)).map((a) => ({ applicationId: a.id, workerId: a.workerId, history: a.history })));
}));

router.post('/requests/:id/select', wrap((req, res) => {
  res.json(flow.select(req.params.id, req.body || {}, requireViewer(req)));
}));

router.post('/requests/:id/deposit', wrap((req, res) => {
  res.json(flow.deposit(req.params.id, requireViewer(req)));
}));

router.post('/requests/:id/confirm', wrap((req, res) => {
  res.json(flow.confirm(req.params.id, requireViewer(req)));
}));

router.get('/requests/:id/deal', wrap((req, res) => {
  const viewer = requireViewer(req);
  const r = flow.getRequestRaw(req.params.id);
  const d = flow.dealFor(r.id);
  if (!d) return res.json(null);
  if (!flow.isRequester(r, viewer) && !flow.isShopOwner(r, viewer) && !personIds(viewer).includes(d.workerId)) throw forbidden('not_party', '거래 당사자만 볼 수 있어요.');
  return res.json(d);
}));

module.exports = router;
