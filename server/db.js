// SQLite 연결과 행 변환 (Node 24 내장 node:sqlite, 네이티브 빌드 없음).
// 열에 없는 칸은 extra(JSON)에 담고, 읽을 때 다시 펼쳐 store.js 모양 객체로 돌려준다.
'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const DEFAULT_FILE = path.join(ROOT, 'data', 'solo.db');
const SCHEMA = path.join(__dirname, 'schema.sql');

// 표별 변환 규칙: json = JSON 배열/객체 열, bool = 0/1 ↔ true/false, tri = NULL/1/0 ↔ null/true/false (null 도 내보냄)
const SPEC = {
  users: { json: ['categories', 'certs'] },
  shops: {},
  requests: { bool: ['negotiable', 'urgent', 'instantConfirm'] },
  applications: { bool: ['selected', 'agreed'], tri: ['ownerApproved'] },
  negotiations: {},
  workers: { json: ['categories', 'certs', 'slots'], bool: ['public'] },
  offers: {},
  standby: {},
  standbyOffers: {},
  emergencies: {},
  deals: {},
  notifications: { bool: ['read'] },
};
const TABLES = Object.keys(SPEC);

let db = null;
const columns = {};

function q(id) {
  return `"${String(id).replace(/"/g, '""')}"`;
}

function openDb(file = process.env.SOLO_DB || DEFAULT_FILE) {
  if (db) return db;
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  try { db.exec('PRAGMA journal_mode = WAL;'); } catch { /* 메모리 DB 등 */ }
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  for (const t of TABLES) {
    columns[t] = new Set(db.prepare(`PRAGMA table_info(${q(t)})`).all().map((c) => c.name));
  }
  return db;
}

function getDb() {
  return db || openDb();
}

// 바인딩 가능한 값으로 (node:sqlite 는 boolean·undefined 를 못 묶는다)
function bindable(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'bigint' || typeof v === 'string') return v;
  return JSON.stringify(v);
}

function toRow(table, obj) {
  const spec = SPEC[table];
  const cols = columns[table];
  const row = {};
  const extra = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'extra') continue;
    if (!cols.has(k)) {
      if (v !== undefined) extra[k] = v;
      continue;
    }
    if (spec.json?.includes(k)) row[k] = v == null ? null : JSON.stringify(v);
    else if (spec.tri?.includes(k)) row[k] = v == null ? null : v ? 1 : 0;
    else if (spec.bool?.includes(k)) row[k] = v == null ? null : v ? 1 : 0;
    else row[k] = bindable(v);
  }
  if (cols.has('extra') && Object.keys(extra).length) row.extra = JSON.stringify(extra);
  return row;
}

function fromRow(table, row) {
  if (!row) return null;
  const spec = SPEC[table];
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'extra') continue;
    if (spec.tri?.includes(k)) { out[k] = v == null ? null : !!v; continue; }
    if (v == null) continue; // store.js 목업처럼 없는 칸은 빼고 돌려준다
    if (spec.json?.includes(k)) {
      try { out[k] = JSON.parse(v); } catch { out[k] = v; }
    } else if (spec.bool?.includes(k)) out[k] = !!v;
    else out[k] = v;
  }
  if (row.extra) {
    try {
      const extra = JSON.parse(row.extra);
      for (const [k, v] of Object.entries(extra)) if (!(k in out)) out[k] = v;
    } catch { /* 깨진 extra 는 무시 */ }
  }
  return out;
}

function insert(table, obj) {
  const row = toRow(table, obj);
  const keys = Object.keys(row);
  const sql = `INSERT INTO ${q(table)} (${keys.map(q).join(', ')}) VALUES (${keys.map((k) => `$${k}`).join(', ')})`;
  getDb().prepare(sql).run(row);
  return findById(table, obj.id);
}

// patch 의 열 밖 칸은 기존 extra 와 합친다
function update(table, id, patch) {
  const current = getDb().prepare(`SELECT extra FROM ${q(table)} WHERE id = $id`).get({ id });
  if (!current) return null;
  const row = toRow(table, patch);
  if (row.extra || Object.keys(patch).some((k) => !columns[table].has(k))) {
    let extra = {};
    try { extra = current.extra ? JSON.parse(current.extra) : {}; } catch { extra = {}; }
    const add = row.extra ? JSON.parse(row.extra) : {};
    row.extra = JSON.stringify({ ...extra, ...add });
  }
  const keys = Object.keys(row);
  if (!keys.length) return findById(table, id);
  const sql = `UPDATE ${q(table)} SET ${keys.map((k) => `${q(k)} = $${k}`).join(', ')} WHERE id = $__id`;
  getDb().prepare(sql).run({ ...row, __id: id });
  return findById(table, id);
}

function findById(table, id) {
  return fromRow(table, getDb().prepare(`SELECT * FROM ${q(table)} WHERE id = $id`).get({ id }));
}

// where: { col: value } 같음 조건만. 더 복잡한 건 rawAll 로.
function findAll(table, where = {}, orderBy = '') {
  const keys = Object.keys(where);
  const cond = keys.length ? ` WHERE ${keys.map((k) => `${q(k)} = $${k}`).join(' AND ')}` : '';
  const params = {};
  for (const k of keys) params[k] = bindable(where[k]);
  const sql = `SELECT * FROM ${q(table)}${cond}${orderBy ? ` ORDER BY ${orderBy}` : ''}`;
  return getDb().prepare(sql).all(params).map((r) => fromRow(table, r));
}

function rawAll(table, sql, params = {}) {
  return getDb().prepare(sql).all(params).map((r) => fromRow(table, r));
}

function tx(fn) {
  const d = getDb();
  d.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    d.exec('COMMIT');
    return out;
  } catch (e) {
    try { d.exec('ROLLBACK'); } catch { /* 이미 끝남 */ }
    throw e;
  }
}

// 실행 중인 서버가 파일을 잡고 있어도 되도록 파일을 지우지 않고 행만 비운다 (Windows).
function clearAll() {
  const d = getDb();
  d.exec('PRAGMA foreign_keys = OFF;');
  try {
    for (const t of TABLES) d.exec(`DELETE FROM ${q(t)};`);
  } finally {
    d.exec('PRAGMA foreign_keys = ON;');
  }
}

function closeDb() {
  if (db) db.close();
  db = null;
}

module.exports = { openDb, getDb, closeDb, insert, update, findById, findAll, rawAll, tx, clearAll, fromRow, toRow, TABLES, q };
