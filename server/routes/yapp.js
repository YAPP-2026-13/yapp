// 팀원 프런트(integrations/yapp, yapp.daeheekim.dev) 임시 연결용 얇은 API.
// 팀원 app.js 의 state(window.SEED() 모양)를 SQLite 표 yapp_state 에 JSON 한 덩어리로 저장한다.
//   GET  /api/yapp/state?as=<personaId>  → { rev, version, savedAt, savedBy, state }  (personaId 는 빼고 돌려준다)
//   PUT  /api/yapp/state?as=<personaId>  ← { rev, state }  rev 가 다르면 409 + 최신 state, version 이 다르면 409
//   POST /api/yapp/reset                 → data.js 의 SEED() 로 되돌림
// 비공개 입찰: 보는 사람(as)이 요청자·사업주(owner)·그 지원자 본인이 아니면 지원자의 offers 금액을 가린다.
// as 는 인증 없는 값이라 데모 수준의 비공개다.
'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { getDb } = require('../db');

const router = express.Router();
const DATA_JS = process.env.YAPP_DATA_JS || path.join(__dirname, '..', '..', 'integrations', 'yapp', 'data.js');

let ready = false;
function db() {
  const d = getDb();
  if (!ready) {
    d.exec(`CREATE TABLE IF NOT EXISTS yapp_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      rev INTEGER NOT NULL,
      version INTEGER NOT NULL,
      state TEXT NOT NULL,
      savedAt TEXT NOT NULL,
      savedBy TEXT
    )`);
    ready = true;
  }
  return d;
}

// data.js 를 브라우저처럼 실행해 SEED() 를 얻는다 (팀원이 data.js 를 바꾸면 서버를 다시 켠다).
let seedCache = null;
function seedState() {
  if (!seedCache) {
    const ctx = { window: {} };
    vm.runInNewContext(fs.readFileSync(DATA_JS, 'utf8'), ctx, { filename: DATA_JS });
    seedCache = JSON.stringify(ctx.window.SEED());
  }
  const s = JSON.parse(seedCache);
  delete s.personaId; // 역할은 브라우저마다 따로 (서버에 두지 않는다)
  return s;
}

function write(state, rev, by) {
  db().prepare(`INSERT INTO yapp_state (id, rev, version, state, savedAt, savedBy) VALUES (1, $rev, $version, $state, $savedAt, $by)
    ON CONFLICT(id) DO UPDATE SET rev = excluded.rev, version = excluded.version, state = excluded.state, savedAt = excluded.savedAt, savedBy = excluded.savedBy`)
    .run({ rev, version: Number(state.version) || 0, state: JSON.stringify(state), savedAt: new Date().toISOString(), by: by || null });
}

function read() {
  let row = db().prepare('SELECT rev, version, state, savedAt, savedBy FROM yapp_state WHERE id = 1').get();
  const seed = seedState();
  // 처음이거나 data.js 의 version 이 바뀌었으면 SEED 로 채운다 (팀원 app.js 의 load() 와 같은 규칙)
  if (!row || row.version !== seed.version) {
    write(seed, row ? row.rev + 1 : 1, 'seed');
    row = db().prepare('SELECT rev, version, state, savedAt, savedBy FROM yapp_state WHERE id = 1').get();
  }
  return { rev: row.rev, version: row.version, savedAt: row.savedAt, savedBy: row.savedBy, state: JSON.parse(row.state) };
}

const canSee = (viewer, shift, app) => viewer === 'owner' || viewer === shift.requesterId || viewer === app.workerId;

// 남의 금액을 가린다. 화면이 curBonus()/lastBy() 로 마지막 offer 를 바로 읽으므로 offers 는 비우지 않고
// 공개 조건(s.bonus) 한 줄로 바꾼다.
function mask(state, viewer) {
  const out = JSON.parse(JSON.stringify(state));
  for (const s of out.shifts || []) {
    for (const a of s.applicants || []) {
      if (canSee(viewer, s, a) || !Array.isArray(a.offers)) continue;
      const last = a.offers[a.offers.length - 1] || {};
      a.offers = [{ by: 'worker', bonus: s.bonus, at: a.appliedAt || last.at || '', sealed: true }];
    }
  }
  // 알림 글에도 금액이 들어가므로(예: "추가 보상 33,000원") 남에게 간 알림의 금액은 가린다.
  for (const n of out.notifications || []) {
    if (n && n.to !== viewer && typeof n.text === 'string' && /\d원/.test(n.text)) {
      n.text = n.text.replace(/[\d,]+원/g, '(비공개)');
      n.sealed = true;
    }
  }
  return out;
}

// PUT 으로 돌아온 가린 값이 진짜 금액을 덮지 않게 저장된 값으로 되돌린다.
// 볼 수 없는 지원자: 저장된 offers 그대로. 볼 수 있는데 가린 값이 섞여 있으면(역할을 바꾼 직후) 저장된 offers 뒤에 새로 붙은 것만 더한다.
function unmask(incoming, stored, viewer) {
  const old = new Map((stored.shifts || []).map((s) => [s.id, s]));
  for (const s of incoming.shifts || []) {
    const os = old.get(s.id);
    for (const a of s.applicants || []) {
      const oa = os && (os.applicants || []).find((x) => x.id === a.id);
      const offers = Array.isArray(a.offers) ? a.offers : [];
      const sealed = offers.some((o) => o && o.sealed);
      if (oa && !canSee(viewer, os, oa)) a.offers = oa.offers;
      else if (oa && sealed) a.offers = [...oa.offers, ...offers.filter((o) => o && !o.sealed)];
      else if (sealed) a.offers = offers.map(({ sealed: _s, ...o }) => o);
    }
  }
  const oldN = new Map((stored.notifications || []).map((n) => [n && n.id, n]));
  if (Array.isArray(incoming.notifications)) incoming.notifications = incoming.notifications.map((n) => {
    const on = n && oldN.get(n.id);
    if (on && (n.sealed || n.to !== viewer)) return { ...on, read: n.to === viewer ? n.read : on.read };
    if (n && n.sealed) { const { sealed: _s, ...rest } = n; return rest; }
    return n;
  });
  return incoming;
}

const reply = (cur, viewer, extra = {}) => ({ ...extra, rev: cur.rev, version: cur.version, savedAt: cur.savedAt, savedBy: cur.savedBy, state: mask(cur.state, viewer) });
const viewerOf = (req) => String(req.query.as || '');

router.get('/yapp/state', (req, res) => {
  res.json(reply(read(), viewerOf(req)));
});

router.put('/yapp/state', (req, res) => {
  const viewer = viewerOf(req);
  const { rev, state } = req.body || {};
  if (!state || typeof state !== 'object' || !Array.isArray(state.shifts)) {
    return res.status(400).json({ error: 'bad_state', message: 'body 는 { rev, state } 이고 state.shifts 는 배열이어야 해요.' });
  }
  const cur = read();
  if (state.version !== cur.version) return res.status(409).json(reply(cur, viewer, { error: 'version_mismatch', expected: cur.version }));
  if (rev !== cur.rev) return res.status(409).json(reply(cur, viewer, { error: 'stale_rev' }));
  const next = JSON.parse(JSON.stringify(state));
  delete next.personaId;
  unmask(next, cur.state, viewer);
  if (JSON.stringify(next) === JSON.stringify(cur.state)) return res.json(reply(cur, viewer, { unchanged: true }));
  write(next, cur.rev + 1, viewer);
  res.json(reply(read(), viewer));
});

router.post('/yapp/reset', (req, res) => {
  const cur = read();
  write(seedState(), cur.rev + 1, 'reset');
  res.json(reply(read(), viewerOf(req)));
});

module.exports = router;
