// 사업주 승인 링크: ownerToken + 간편 인증 코드(데모 1225)
'use strict';
const express = require('express');
const flow = require('../flow');
const { wrap } = require('../util');

const router = express.Router();
const codeOf = (req) => req.get('x-owner-code') ?? req.query.code ?? req.body?.code;

router.get('/owner/:token', wrap((req, res) => {
  res.json(flow.ownerView(req.params.token, codeOf(req)));
}));

// body: { code, approve: [applicationId...], rejectAll?: bool, reviewed?: [applicationId...] }
router.post('/owner/:token/decisions', wrap((req, res) => {
  res.json(flow.ownerDecide(req.params.token, { ...req.body, code: codeOf(req) }));
}));

module.exports = router;
