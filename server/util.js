// 공통 도구: 오류, 시간 계산, 알림, 호출자 확인.
'use strict';
const { insert, getDb, findAll, findById } = require('./db');

const MIN_WAGE = 10320; // 2026년 최저시급 (store.js 와 같은 값)
const OWNER_CODE = '1225'; // 사업주 간편 인증 코드 (데모)

// store.js DEAL_STEPS 순서
const DEAL_ORDER = ['recruiting', 'applied', 'pending_approval', 'approved', 'selected', 'agreed_deposit', 'confirmed', 'working', 'done', 'settled'];
const CONFIRMED_LIKE = ['confirmed', 'working', 'done', 'settled', 'contracted', 'waiting', 'called', 'accepted', 'moving'];

class ApiError extends Error {
  constructor(status, code, message, detail) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}
const bad = (code, message, detail) => new ApiError(400, code, message, detail);
const forbidden = (code, message) => new ApiError(403, code, message);
const notFound = (what) => new ApiError(404, 'not_found', `${what}을(를) 찾을 수 없어요.`);
const conflict = (code, message, detail) => new ApiError(409, code, message, detail);

// 비동기·동기 핸들러 모두 오류를 JSON 으로
const wrap = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res, next);
    if (out && typeof out.then === 'function') out.catch(next);
  } catch (e) {
    next(e);
  }
};

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.code, message: err.message, ...(err.detail ? { detail: err.detail } : {}) });
  }
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json', message: 'JSON 형식이 아니에요.' });
  if (err && /UNIQUE constraint failed/.test(err.message || '')) return res.status(409).json({ error: 'duplicate', message: err.message });
  console.error('[api]', err);
  return res.status(500).json({ error: 'server_error', message: err?.message || 'server error' });
}

function pad(n) {
  return String(n).padStart(2, '0');
}
function fmt(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
// 시연 시계: SOLO_NOW='2026-12-25T07:00' 처럼 주면 그 시각으로 마감·만료를 판단한다.
function nowIso() {
  return process.env.SOLO_NOW || fmt(new Date());
}

let seq = 0;
function uid(prefix = 'id') {
  seq = (seq + 1) % 1296;
  return `${prefix}${Date.now().toString(36)}${seq.toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 4)}`;
}

function toMin(t) {
  const [hh, mm] = String(t || '0:0').split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}
// '18:00','22:00',30 → 3.5 (자정 넘김 처리). store.workHours 와 같다.
function workHours(start, end, breakMin = 0) {
  let diff = toMin(end) - toMin(start);
  if (diff <= 0) diff += 24 * 60;
  return Math.max(0, (diff - (Number(breakMin) || 0)) / 60);
}
function minBasePay(start, end, breakMin) {
  return Math.ceil(MIN_WAGE * workHours(start, end, breakMin));
}
function addDays(date, n) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
// 요청의 절대 시간 구간. 끝이 시작보다 이르면(22:00~06:00) 다음 날로 넘긴다.
function requestInterval(r) {
  const startAt = `${r.date}T${r.start}`;
  const endDate = toMin(r.end) <= toMin(r.start) ? addDays(r.date, 1) : r.date;
  return { startAt, endAt: `${endDate}T${r.end}` };
}
// 'YYYY-MM-DDTHH:MM' 또는 'HH:MM'(+기준 날짜)
function isoInterval(start, end, baseDate = '2026-12-25') {
  const s = String(start).includes('T') ? String(start).slice(0, 16) : `${baseDate}T${start}`;
  let e = String(end).includes('T') ? String(end).slice(0, 16) : `${baseDate}T${end}`;
  if (e <= s) e = `${addDays(e.slice(0, 10), 1)}${e.slice(10)}`;
  return { startAt: s, endAt: e };
}
// 맞닿는 근무(18~22, 22~06)는 겹침이 아니다
function overlaps(a, b) {
  return a.startAt < b.endAt && b.startAt < a.endAt;
}

function int(v, name, { min = 0, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad('missing_field', `${name}이(가) 필요해요.`, { field: name });
    return undefined;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || Math.round(n) !== n) throw bad('invalid_number', `${name}은(는) 정수여야 해요.`, { field: name });
  if (n < min) throw bad('too_small', `${name}은(는) ${min} 이상이어야 해요.`, { field: name, min });
  return n;
}
function text(v, name, { required = true } = {}) {
  const s = v == null ? '' : String(v).trim();
  if (!s && required) throw bad('missing_field', `${name}이(가) 필요해요.`, { field: name });
  return s || undefined;
}

// 호출자: X-User-Id 헤더 (또는 ?as=). 로그인 없는 데모라 이름표 역할만 한다.
function viewerOf(req) {
  return req.get('x-user-id') || req.query.as || null;
}
function requireViewer(req) {
  const v = viewerOf(req);
  if (!v) throw new ApiError(401, 'who_are_you', 'X-User-Id 헤더가 필요해요.');
  return v;
}

// 사용자 한 명의 근무자 id 들 (store.myWorkerIds 와 같은 생각: 사용자 id + 그 사용자의 근무자 프로필 id)
function personIds(id) {
  if (!id) return [];
  const ids = new Set([id]);
  const asWorker = findById('workers', id);
  if (asWorker?.userId) ids.add(asWorker.userId);
  for (const owner of [...ids]) for (const w of findAll('workers', { userId: owner })) ids.add(w.id);
  return [...ids];
}

// 새 알림이 맨 앞에 오도록 커지는 순번 (시드 알림은 0, -1, -2 …)
let noteSeq = 0;
function notify(to, text, kind = null, refId = null) {
  if (!to) return null;
  noteSeq = Math.max(noteSeq + 1, Date.now() * 1000);
  return insert('notifications', { id: uid('n'), to, text, at: nowIso(), read: false, kind, refId, seq: noteSeq });
}

function stageIndex(s) {
  return DEAL_ORDER.indexOf(s);
}
// 앞으로만 가게: 지금이 더 뒤 단계면 그대로
function advance(current, next) {
  if (current === 'canceled' || current === 'expired') return current;
  return stageIndex(next) > stageIndex(current) ? next : current;
}

function countRows(table) {
  return getDb().prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n;
}

module.exports = {
  MIN_WAGE, OWNER_CODE, DEAL_ORDER, CONFIRMED_LIKE,
  ApiError, bad, forbidden, notFound, conflict, wrap, errorHandler,
  nowIso, uid, workHours, minBasePay, requestInterval, isoInterval, overlaps, addDays,
  int, text, viewerOf, requireViewer, personIds, notify, advance, stageIndex, countRows,
};
