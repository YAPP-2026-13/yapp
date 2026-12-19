// 지원서(입찰) 라우트: 재제안·역제안·역제안 수락·근무자 동의. 모두 비공개.
'use strict';
const express = require('express');
const flow = require('../flow');
const { rawAll } = require('../db');
const { wrap, requireViewer, personIds } = require('../util');

const router = express.Router();

// ?mine=1 내가 낸 지원, ?incoming=1 내 요청에 들어온 지원 (기본: 둘 다)
router.get('/applications', wrap((req, res) => {
  const viewer = requireViewer(req);
  const mine = personIds(viewer);
  const all = rawAll('applications', 'SELECT * FROM applications ORDER BY rowid ASC');
  const myReqs = new Set(rawAll('requests', 'SELECT id, requesterId FROM requests').filter((r) => r.requesterId === viewer).map((r) => r.id));
  const wantMine = req.query.incoming ? false : true;
  const wantIncoming = req.query.mine ? false : true;
  res.json(all.filter((a) => (wantMine && mine.includes(a.workerId)) || (wantIncoming && myReqs.has(a.requestId))).map(flow.appView));
}));

// 사장님(요청자·지원 본인이 아닌 매장 사업주)에게는 금액을 빼고 이름을 가린 모양 (flow.ownerSafeApp)
router.get('/applications/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  res.json(flow.appViewFor(flow.getApplication(req.params.id, viewer), viewer));
}));

// 근무자 재제안 (확정 전·마감 전까지). 금액이 바뀌면 사업주 승인은 대기로.
router.patch('/applications/:id', wrap((req, res) => {
  const viewer = requireViewer(req);
  const a = flow.getApplication(req.params.id, viewer);
  res.json(flow.apply(a.requestId, { ...req.body, workerId: a.workerId }, viewer));
}));

router.get('/applications/:id/negotiations', wrap((req, res) => {
  const viewer = requireViewer(req);
  res.json(flow.appViewFor(flow.getApplication(req.params.id, viewer), viewer).history);
}));

router.post('/applications/:id/counter', wrap((req, res) => {
  res.json(flow.counter(req.params.id, req.body || {}, requireViewer(req)));
}));

router.post('/applications/:id/accept-counter', wrap((req, res) => {
  res.json(flow.acceptCounter(req.params.id, requireViewer(req)));
}));

// 근무자가 역제안 거절 (내 마지막 제안은 그대로)
router.post('/applications/:id/reject-counter', wrap((req, res) => {
  res.json(flow.rejectCounter(req.params.id, requireViewer(req)));
}));

// 요청자가 근무자 희망 금액에 합의 (상한 안)
router.post('/applications/:id/accept', wrap((req, res) => {
  res.json(flow.requesterAccept(req.params.id, requireViewer(req)));
}));

// 근무자 지원 철회 (지원서 삭제)
router.post('/applications/:id/withdraw', wrap((req, res) => {
  res.json(flow.withdraw(req.params.id, requireViewer(req)));
}));
router.delete('/applications/:id', wrap((req, res) => {
  res.json(flow.withdraw(req.params.id, requireViewer(req)));
}));

// 요청자가 이 지원자 거절
router.post('/applications/:id/requester-decline', wrap((req, res) => {
  res.json(flow.requesterDecline(req.params.id, requireViewer(req)));
}));

// 선택된 근무자가 최종 확정 거절
router.post('/applications/:id/decline', wrap((req, res) => {
  res.json(flow.decline(req.params.id, requireViewer(req)));
}));

router.post('/applications/:id/agree', wrap((req, res) => {
  res.json(flow.agree(req.params.id, requireViewer(req)));
}));

module.exports = router;
