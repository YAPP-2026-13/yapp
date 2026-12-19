// 대타 경매 핵심 흐름. 규칙은 모두 여기서 검사한다 (라우트는 얇게).
// 등록 → 지원·보상 제안(비공개) → 승인 링크 공유 → 사업주 복수 승인 → 최종 선택 → 근무자 동의 + 예치(모의) → 근무 확정 → 근무 중 → 완료 → 정산
'use strict';
const { insert, update, findById, findAll, rawAll, tx, getDb } = require('./db');
const {
  MIN_WAGE, OWNER_CODE, CONFIRMED_LIKE, bad, forbidden, notFound, conflict,
  nowIso, uid, workHours, minBasePay, requestInterval, overlaps, int, text, personIds, notify, advance, stageIndex,
} = require('./util');

const CATEGORIES = ['카페', '음식점', '판매', '행사', '편의점', '기타'];
const AFTER_CONFIRM = ['confirmed', 'working', 'done', 'settled'];
const CLOSED = ['canceled', 'expired'];

const extraOf = (a) => Math.max(0, Number(a?.agreedExtra ?? a?.proposedExtra) || 0);

// ── 요청 읽기 ─────────────────────────────────────────────
function getRequestRaw(id) {
  const r = findById('requests', id);
  if (!r) throw notFound('대타 요청');
  return expireIfLate(r);
}
// 확정 기한(confirmBy)이 지나도록 확정 안 됐으면 만료로 바꾼다
function expireIfLate(r) {
  if (r.confirmBy && nowIso() > r.confirmBy && !AFTER_CONFIRM.includes(r.status) && !CLOSED.includes(r.status)) {
    const next = update('requests', r.id, { status: 'expired' });
    const d = dealFor(r.id);
    if (d) update('deals', d.id, { status: 'expired', escrowStatus: d.escrowStatus === 'held' ? 'refunded' : d.escrowStatus, updatedAt: nowIso() });
    notify(r.requesterId, `확정 기한이 지나 거래가 만료됐어요. (${r.shop})`, 'expired', r.id);
    return next;
  }
  return r;
}
function dealFor(requestId) {
  return findAll('deals', { kind: 'substitute', refId: requestId })[0] || null;
}
function shopOwnerOf(r) {
  return r.shopId ? findById('shops', r.shopId)?.ownerId || null : null;
}
const isRequester = (r, viewer) => !!viewer && viewer === r.requesterId;
const isShopOwner = (r, viewer) => !!viewer && viewer === shopOwnerOf(r);

// ── 사장님(사업주)에게 보이는 모양 ──
// 피그마 S10: 사장님은 추가 보상 금액(제안·합의·역제안·상한·협상 금액)을 보지 않고, 이름은 박○○처럼 성만 보인다.
// 기본 급여·경력·평점·근무 시간은 그대로 둔다.
function maskName(name) {
  const s = String(name || '');
  return s ? `${s[0]}○○` : '○○○';
}
// 이 요청에서 사장님으로만 보는 사람 (요청자 본인이면 금액을 본다)
const ownerOnly = (r, viewer) => isShopOwner(r, viewer) && !isRequester(r, viewer);
function ownerSafeApp(a) {
  const { proposedExtra, agreedExtra, counterExtra, currentExtra, counterMessage, ...out } = a; // eslint-disable-line no-unused-vars
  if (Array.isArray(out.history)) out.history = out.history.map(({ by, kind, at }) => ({ by, kind, at })); // 협상 금액·사유 빼고 차례만
  if (out.worker) out.worker = { ...out.worker, name: maskName(out.worker.name) };
  return out;
}
// 대타 거래의 합의 추가 보상·합계·예치금은 사장님에게 빼고, 대기·긴급처럼 사장님이 직접 주는 거래는 그대로 둔다
function ownerSafeDeal(d) {
  if (!d || d.kind !== 'substitute') return d;
  const { extraPay, total, escrowAmount, ...out } = d; // eslint-disable-line no-unused-vars
  return out;
}
function dealViewFor(d, viewer) {
  if (!d || !viewer || viewer !== d.ownerId) return d;
  if (viewer === d.requesterId || personIds(viewer).includes(d.workerId)) return d;
  return ownerSafeDeal(d);
}
function appViewFor(a, viewer) {
  const view = appView(a);
  const r = findById('requests', a.requestId);
  return r && ownerOnly(r, viewer) && !personIds(viewer).includes(a.workerId) ? ownerSafeApp(view) : view;
}

// 목록·상세에 내보내는 모양: 비밀(ownerToken·ownerCode)은 요청자·매장 사업주에게만. 지원 금액은 넣지 않는다.
function publicRequest(r, viewer) {
  const { ord, ownerCode, ...out } = r; // eslint-disable-line no-unused-vars
  const requester = isRequester(r, viewer);
  const owner = isShopOwner(r, viewer);
  if (!requester && !owner) delete out.ownerToken;
  // 추가 보상 상한은 요청자만 보는 값 (피그마: "지원자에게 공개되지 않는 나만의 상한선")
  if (!requester) delete out.maxExtra;
  out.applicantCount = rawAll('applications', "SELECT id FROM applications WHERE requestId = $id AND state != 'closed_overlap'", { id: r.id }).length;
  const d = dealFor(r.id);
  if (d && ['held', 'released'].includes(d.escrowStatus)) {
    // 예치 금액 = 낙찰 근무자의 합의 금액이라 당사자에게만. 나머지는 예치 여부만.
    const party = requester || (viewer && personIds(viewer).includes(d.workerId)); // 사장님은 예치 여부만 (금액 안 봄)
    out.deposit = party ? { paid: true, amount: d.escrowAmount, at: d.escrowAt } : { paid: true };
  }
  return out;
}

function listRequests(query = {}, viewer = null) {
  let rows = rawAll('requests', 'SELECT * FROM requests ORDER BY ord ASC, rowid DESC').map(expireIfLate);
  if (query.region) rows = rows.filter((r) => r.region === query.region);
  if (query.category) rows = rows.filter((r) => r.category === query.category);
  if (query.status) rows = rows.filter((r) => r.status === query.status);
  if (query.urgent === '1' || query.urgent === 'true') rows = rows.filter((r) => r.urgent);
  if (query.negotiable === '1' || query.negotiable === 'true') rows = rows.filter((r) => r.negotiable);
  if (query.minBase) rows = rows.filter((r) => r.basePay >= Number(query.minBase));
  if (query.minExtra) rows = rows.filter((r) => r.extraPay >= Number(query.minExtra));
  if (query.minTotal) rows = rows.filter((r) => r.basePay + r.extraPay >= Number(query.minTotal));
  if (query.mine && viewer) rows = rows.filter((r) => r.requesterId === viewer);
  const hourly = (r) => r.basePay / Math.max(0.5, workHours(r.start, r.end, r.breakMin));
  const sorters = {
    total: (a, b) => b.basePay + b.extraPay - (a.basePay + a.extraPay),
    hourly: (a, b) => hourly(b) - hourly(a),
    deadline: (a, b) => String(a.deadline).localeCompare(String(b.deadline)),
    distance: (a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99),
  };
  if (sorters[query.sort]) rows.sort(sorters[query.sort]);
  return rows.map((r) => publicRequest(r, viewer));
}

// ── 지원서 읽기 (비공개) ──────────────────────────────────
function historyOf(appId) {
  return rawAll('negotiations', 'SELECT * FROM negotiations WHERE applicationId = $id ORDER BY rowid ASC', { id: appId })
    .map((n) => ({ by: n.fromRole, kind: n.kind, amount: n.amount, ...(n.reason ? { reason: n.reason } : {}), at: n.at }));
}
function appView(a) {
  const { state, updatedAt, ...out } = a; // eslint-disable-line no-unused-vars
  return { ...out, history: historyOf(a.id), currentExtra: extraOf(a), closed: state !== 'active' ? state : undefined };
}
function workerCard(workerId) {
  const w = findById('workers', workerId);
  const u = w ? null : findById('users', workerId);
  const p = w || u || { id: workerId, name: '이름 없는 근무자' };
  return { id: workerId, name: p.name, region: p.region, expYears: p.expYears, certs: p.certs || [], categories: p.categories || [], trust: p.trust };
}
// 요청자·매장 사업주는 그 요청의 모든 지원, 근무자는 자기 것만
function canSeeApp(a, viewer, r = findById('requests', a.requestId)) {
  if (!viewer || !r) return false;
  return isRequester(r, viewer) || isShopOwner(r, viewer) || personIds(viewer).includes(a.workerId);
}
function applicationsFor(requestId, viewer) {
  const r = getRequestRaw(requestId);
  const all = findAll('applications', { requestId }, 'rowid ASC').filter((a) => a.state !== 'closed_overlap');
  if (isRequester(r, viewer)) return all.map((a) => ({ ...appView(a), worker: workerCard(a.workerId) }));
  if (isShopOwner(r, viewer)) return all.map((a) => ownerSafeApp({ ...appView(a), worker: workerCard(a.workerId) }));
  const mine = personIds(viewer);
  return all.filter((a) => mine.includes(a.workerId)).map(appView);
}
function getApplication(id, viewer) {
  const a = findById('applications', id);
  if (!a) throw notFound('지원');
  if (!canSeeApp(a, viewer)) throw forbidden('private_bid', '비공개 입찰이에요. 요청자·사업주와 지원한 본인만 볼 수 있어요.');
  return a;
}

// ── 1. 대타 요청 등록 ─────────────────────────────────────
function validateRequestFields(d, partial = false) {
  const out = {};
  const need = !partial;
  if (!partial || 'shop' in d) out.shop = text(d.shop, 'shop');
  if (!partial || 'address' in d) out.address = text(d.address, 'address');
  if (!partial || 'category' in d) {
    out.category = text(d.category, 'category');
    if (!CATEGORIES.includes(out.category)) throw bad('invalid_category', `업종은 ${CATEGORIES.join('·')} 중 하나예요.`);
  }
  if (!partial || 'tasks' in d) out.tasks = text(d.tasks, 'tasks');
  for (const k of ['start', 'end']) {
    if (!partial || k in d) {
      out[k] = text(d[k], k);
      if (!/^\d{2}:\d{2}$/.test(out[k])) throw bad('invalid_time', `${k}는 'HH:MM' 형식이에요.`, { field: k });
    }
  }
  if ('date' in d || need) out.date = text(d.date, 'date', { required: false }) || '2026-12-25';
  if ('breakMin' in d || need) out.breakMin = int(d.breakMin ?? 0, 'breakMin');
  if ('basePay' in d || need) out.basePay = int(d.basePay, 'basePay', { min: 1 });
  if ('extraPay' in d || need) out.extraPay = int(d.extraPay ?? 0, 'extraPay');
  if ('maxExtra' in d) out.maxExtra = int(d.maxExtra, 'maxExtra', { required: false });
  if ('negotiable' in d || need) {
    if (typeof d.negotiable !== 'boolean') throw bad('missing_field', 'negotiable(보상 협상 허용 여부)이 필요해요.', { field: 'negotiable' });
    out.negotiable = d.negotiable;
  }
  if ('deadline' in d || need) out.deadline = text(d.deadline, 'deadline');
  if ('confirmBy' in d) out.confirmBy = text(d.confirmBy, 'confirmBy', { required: false });
  if ('instantConfirm' in d) out.instantConfirm = !!d.instantConfirm;
  for (const k of ['needExp', 'notes', 'region']) if (k in d) out[k] = text(d[k], k, { required: false });
  if ('urgent' in d) out.urgent = !!d.urgent;
  if ('distanceKm' in d) out.distanceKm = Number(d.distanceKm) || 0;
  return out;
}
function checkPay(r) {
  const min = minBasePay(r.start, r.end, r.breakMin);
  if (r.basePay < min) {
    throw bad('below_min_wage', `기본 급여가 최저임금(시급 ${MIN_WAGE.toLocaleString()}원 × ${workHours(r.start, r.end, r.breakMin)}시간 = ${min.toLocaleString()}원)보다 적어요.`, { minBasePay: min, hours: workHours(r.start, r.end, r.breakMin) });
  }
  if (r.maxExtra != null && r.maxExtra < r.extraPay) throw bad('max_below_extra', '추가 보상 상한(maxExtra)이 처음 추가 보상보다 작아요.');
  if (r.confirmBy && r.deadline && r.confirmBy < r.deadline) throw bad('confirm_before_deadline', '확정 기한은 모집 마감보다 늦어야 해요.');
}

function createRequest(body, viewer) {
  const d = validateRequestFields(body);
  checkPay(d);
  const me = findById('users', viewer);
  return tx(() => {
    const id = uid('r');
    let shop = findAll('shops', { name: d.shop })[0];
    if (!shop) shop = insert('shops', { id: uid('shop'), name: d.shop, address: d.address, region: d.region, category: d.category });
    const extra = {};
    for (const [k, v] of Object.entries(body)) if (!(k in d) && !['id', 'status', 'ownerToken', 'ownerCode', 'requesterId', 'requesterName', 'createdAt', 'sharedAt', 'deposit', 'ord'].includes(k)) extra[k] = v;
    const r = insert('requests', {
      ...extra, ...d, id, shopId: shop.id, region: d.region || shop.region || (d.address.split(' ')[1] || ''),
      status: 'recruiting', ownerToken: `own-${id}`, ownerCode: OWNER_CODE,
      requesterId: viewer, requesterName: me?.name || viewer, createdAt: nowIso(), ord: -Date.now(),
    });
    notify(viewer, `대타 요청을 올렸어요. 지원자를 기다려요. (${r.shop})`, 'request_created', id);
    return r;
  });
}

// 조건이 바뀌면 사업주 재승인 (PRD 4.7). 확정 뒤에는 못 바꾼다.
function updateRequest(id, body, viewer) {
  const r = getRequestRaw(id);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 고칠 수 있어요.');
  if (AFTER_CONFIRM.includes(r.status) || CLOSED.includes(r.status)) throw conflict('locked', '확정·종료된 요청은 고칠 수 없어요.');
  const d = validateRequestFields(body, true);
  const merged = { ...r, ...d };
  checkPay(merged);
  return tx(() => {
    const termKeys = ['date', 'start', 'end', 'breakMin', 'basePay', 'tasks'];
    const termsChanged = termKeys.some((k) => k in d && d[k] !== r[k]);
    const next = update('requests', id, d);
    if (termsChanged) {
      for (const a of findAll('applications', { requestId: id })) {
        if (a.ownerApproved !== null && a.state === 'active') {
          update('applications', a.id, { ownerApproved: null, updatedAt: nowIso() });
          notify(a.workerId, `근무 조건이 바뀌어 사장님 재승인을 기다려요. (${r.shop})`, 'reapproval', a.id);
        }
      }
      notify(shopOwnerOf(r) || 'owner', `근무 조건이 바뀌어 재승인이 필요해요. (${r.shop})`, 'reapproval', id);
    }
    return { request: next, reapproval: termsChanged };
  });
}

// ── 2. 지원·보상 제안 (근무자) ────────────────────────────
function assertOpenForBids(r) {
  if (CLOSED.includes(r.status) || AFTER_CONFIRM.includes(r.status)) throw conflict('closed', '모집이 끝난 요청이에요.');
  if (r.deadline && nowIso() > r.deadline) throw conflict('deadline_passed', '모집 마감이 지나 새 지원과 보상 변경이 멈췄어요.');
}
// 금액 검사: 0원 이상(int), 1,000원 단위, 상한 이하. 처음 추가 보상(extraPay) 그대로는 언제나 받는다.
// - 근무자 지원·재제안: 상한은 기본 급여(basePay). maxExtra 는 지원자에게 공개되지 않는 요청자 상한이라(피그마)
//   그걸 넘는 제안도 받고, 요청자가 역제안으로 맞춘다 (DEMO.md). 요청자의 바로 합의만 maxExtra 로 막는다.
// - 요청자 역제안: maxExtra 이하 (없으면 기본 급여 이하).
function checkExtraAmount(r, amount, { requester = false } = {}) {
  if (amount === r.extraPay) return;
  if (amount % 1000 !== 0) throw bad('invalid_unit', '추가 보상은 1,000원 단위로 입력해 주세요.', { unit: 1000 });
  if (requester && r.maxExtra != null) {
    if (amount > r.maxExtra) throw bad('over_max_extra', `추가 보상 상한 ${r.maxExtra.toLocaleString()}원을 넘을 수 없어요.`, { maxExtra: r.maxExtra });
  } else if (amount > r.basePay) {
    throw bad('over_base_pay', `추가 보상은 기본 급여 ${r.basePay.toLocaleString()}원 이하로 입력해 주세요.`, { basePay: r.basePay });
  }
}
function apply(requestId, body, viewer) {
  const r = getRequestRaw(requestId);
  assertOpenForBids(r);
  const workerId = body.workerId || viewer;
  if (!personIds(viewer).includes(workerId)) throw forbidden('not_you', '본인 이름으로만 지원할 수 있어요.');
  if (personIds(r.requesterId).includes(workerId)) throw bad('own_request', '내 요청에는 지원할 수 없어요.');
  const amount = int(body.proposedExtra ?? r.extraPay, 'proposedExtra');
  if (!r.negotiable && amount !== r.extraPay) throw bad('not_negotiable', `보상 협상이 안 되는 요청이에요. 추가 보상 ${r.extraPay.toLocaleString()}원 그대로만 지원할 수 있어요.`);
  checkExtraAmount(r, amount);
  const message = text(body.message, 'message', { required: false }) || '';
  return tx(() => {
    const at = nowIso();
    const prior = findAll('applications', { requestId, workerId })[0];
    let a;
    if (prior) {
      if (prior.state !== 'active') throw conflict('closed', '이미 끝난 지원이에요.');
      if (prior.selected) throw conflict('locked', '최종 선택된 뒤에는 보상을 바꿀 수 없어요.');
      const changed = prior.proposedExtra !== amount;
      a = update('applications', prior.id, { proposedExtra: amount, message, agreedExtra: null, counterExtra: null, ownerApproved: changed ? null : prior.ownerApproved, updatedAt: at });
      insert('negotiations', { id: uid('h'), requestId, applicationId: a.id, fromRole: 'worker', kind: 'offer', userId: workerId, amount, reason: message, at });
      notify(r.requesterId, `${r.shop} 대타에 새로운 보상이 제안됐어요.`, 'bid_changed', a.id);
    } else {
      a = insert('applications', { id: uid('a'), requestId, workerId, proposedExtra: amount, message, ownerApproved: null, selected: false, agreed: false, state: 'active', createdAt: at });
      insert('negotiations', { id: uid('h'), requestId, applicationId: a.id, fromRole: 'requester', kind: 'initial', userId: r.requesterId, amount: r.extraPay, at: r.createdAt || at });
      insert('negotiations', { id: uid('h'), requestId, applicationId: a.id, fromRole: 'worker', kind: 'offer', userId: workerId, amount, reason: message, at });
      notify(r.requesterId, `새로운 대타 지원자가 있어요. (${r.shop})`, 'new_application', a.id);
      if (r.sharedAt) notify(shopOwnerOf(r) || 'owner', `대타 승인 요청이 도착했어요. 새 지원자가 있어요. (${r.shop})`, 'approval_request', r.id);
    }
    update('requests', r.id, { status: advance(r.status, 'applied') });
    return appView(a);
  });
}

// 요청자 역제안 (근무자가 받기 전까지 금액은 그대로)
function counter(appId, body, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  const r = getRequestRaw(a.requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 역제안할 수 있어요.');
  if (!r.negotiable) throw bad('not_negotiable', '보상 협상이 안 되는 요청이에요.');
  assertOpenForBids(r);
  if (a.state !== 'active') throw conflict('closed', '이미 끝난 지원이에요.');
  const amount = int(body.amount ?? body.counterExtra, 'amount');
  checkExtraAmount(r, amount, { requester: true });
  const reason = text(body.reason ?? body.message, 'reason', { required: false });
  return tx(() => {
    const at = nowIso();
    const next = update('applications', a.id, { counterExtra: amount, counterMessage: reason, counterAt: at, updatedAt: at });
    insert('negotiations', { id: uid('h'), requestId: r.id, applicationId: a.id, fromRole: 'requester', kind: 'counter', userId: viewer, amount, reason, at });
    notify(a.workerId, `새로운 보상이 제안됐어요. 역제안 ${amount.toLocaleString()}원 (${r.shop})`, 'counter', a.id);
    return appView(next);
  });
}

// 근무자가 요청자 제안을 받아들임 → 합의 금액(agreedExtra). 역제안이 없으면 최초 추가 보상으로 합의 (auction.workerAccept)
function acceptCounter(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  if (!personIds(viewer).includes(a.workerId)) throw forbidden('not_worker', '지원한 본인만 받아들일 수 있어요.');
  const r = getRequestRaw(a.requestId);
  if (CLOSED.includes(r.status) || AFTER_CONFIRM.includes(r.status)) throw conflict('closed', '끝난 요청이에요.');
  if (a.state !== 'active') throw conflict('closed', '이미 끝난 지원이에요.');
  return tx(() => {
    const at = nowIso();
    const amt = a.counterExtra ?? r.extraPay;
    const next = update('applications', a.id, { proposedExtra: amt, agreedExtra: amt, counterExtra: null, updatedAt: at });
    insert('negotiations', { id: uid('h'), requestId: r.id, applicationId: a.id, fromRole: 'worker', kind: 'accept', userId: a.workerId, amount: amt, at });
    notify(r.requesterId, `근무자가 역제안 ${amt.toLocaleString()}원을 받아들였어요. (${r.shop})`, 'counter_accepted', a.id);
    return appView(next);
  });
}

// 근무자가 역제안을 거절 (내 마지막 제안은 그대로) — auction.workerReject
function rejectCounter(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  if (!personIds(viewer).includes(a.workerId)) throw forbidden('not_worker', '지원한 본인만 거절할 수 있어요.');
  if (a.counterExtra == null) throw conflict('no_counter', '거절할 역제안이 없어요.');
  const r = getRequestRaw(a.requestId);
  return tx(() => {
    const at = nowIso();
    insert('negotiations', { id: uid('h'), requestId: r.id, applicationId: a.id, fromRole: 'worker', kind: 'reject', userId: a.workerId, amount: a.counterExtra, at });
    const next = update('applications', a.id, { counterExtra: null, updatedAt: at });
    notify(r.requesterId, `지원자가 역제안을 거절했어요. (${r.shop})`, 'counter_rejected', a.id);
    return appView(next);
  });
}

// 요청자가 근무자 희망 금액에 합의 (상한 안에서만) — auction.demoRequesterReply 의 수락 쪽
function requesterAccept(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  const r = getRequestRaw(a.requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 합의할 수 있어요.');
  if (CLOSED.includes(r.status) || AFTER_CONFIRM.includes(r.status)) throw conflict('closed', '끝난 요청이에요.');
  if (a.state !== 'active') throw conflict('closed', '이미 끝난 지원이에요.');
  const ask = a.proposedExtra;
  if (r.maxExtra != null && ask > r.maxExtra) throw bad('over_max_extra', `희망 금액이 추가 보상 상한 ${r.maxExtra.toLocaleString()}원을 넘어요. 역제안해 주세요.`);
  return tx(() => {
    const at = nowIso();
    insert('negotiations', { id: uid('h'), requestId: r.id, applicationId: a.id, fromRole: 'requester', kind: 'accept', userId: viewer, amount: ask, at });
    const next = update('applications', a.id, { agreedExtra: ask, counterExtra: null, updatedAt: at });
    notify(a.workerId, `대타 요청자가 추가 보상 ${ask.toLocaleString()}원에 합의했어요. (${r.shop})`, 'requester_accepted', a.id);
    return appView(next);
  });
}

// 요청자가 이 지원자를 거절 (S08 거절). 지원서는 남기고 declined 표시 + 근무자 알림
function requesterDecline(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  const r = getRequestRaw(a.requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 거절할 수 있어요.');
  if (a.selected) throw conflict('locked', '최종 선택한 지원자는 거절할 수 없어요.');
  return tx(() => {
    const next = update('applications', a.id, { declined: true, updatedAt: nowIso() });
    notify(a.workerId, `요청자가 이번 지원을 거절했어요. (${r.shop})`, 'requester_declined', a.id);
    return appView(next);
  });
}

function deleteApplication(a) {
  getDb().prepare('DELETE FROM negotiations WHERE applicationId = $id').run({ id: a.id });
  getDb().prepare('DELETE FROM applications WHERE id = $id').run({ id: a.id });
}

// 근무자 지원 철회: 지원서를 지운다 (auction.workerWithdraw). 확정 뒤에는 거래 취소로.
function withdraw(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  if (!personIds(viewer).includes(a.workerId)) throw forbidden('not_worker', '지원한 본인만 철회할 수 있어요.');
  const r = getRequestRaw(a.requestId);
  if (a.selected && AFTER_CONFIRM.includes(r.status)) throw conflict('locked', '확정된 근무는 철회 대신 거래 취소로 처리해요.');
  return tx(() => {
    if (a.selected) {
      const d = dealFor(r.id);
      if (d) getDb().prepare('DELETE FROM deals WHERE id = $id').run({ id: d.id });
    }
    deleteApplication(a);
    const left = findAll('applications', { requestId: r.id }).filter((x) => x.state === 'active');
    if (!AFTER_CONFIRM.includes(r.status) && !CLOSED.includes(r.status)) {
      const status = left.some((x) => x.ownerApproved === true) ? 'approved' : r.sharedAt ? 'pending_approval' : left.length ? 'applied' : 'recruiting';
      if (a.selected || stageIndex(r.status) > stageIndex(status)) update('requests', r.id, { status });
    }
    notify(r.requesterId, `지원자가 지원을 철회했어요. (${r.shop})`, 'withdrawn', r.id);
    return { withdrawn: a.id, requestStatus: findById('requests', r.id).status };
  });
}

// 같은 근무자의 겹치는 다른 지원(확정 전)을 닫는다. /api/state 에서는 빠진다 (화면은 지운다: a06 동의).
function closeOverlapping(workerId, interval, exceptRequestId) {
  const mine = personIds(workerId);
  const at = nowIso();
  for (const x of rawAll('applications', "SELECT * FROM applications WHERE state = 'active'")) {
    if (!mine.includes(x.workerId) || x.requestId === exceptRequestId || (x.selected && x.agreed)) continue;
    const other = findById('requests', x.requestId);
    if (other && overlaps(requestInterval(other), interval)) {
      update('applications', x.id, { state: 'closed_overlap', selected: false, updatedAt: at });
      if (x.selected) {
        // 그 요청에서 선택된 사람이었으면 거래를 풀고(예치 환불) 다시 고르게 한다
        const d = dealFor(other.id);
        if (d && !AFTER_CONFIRM.includes(d.status)) update('deals', d.id, { status: 'canceled', canceledAt: at, escrowStatus: d.escrowStatus === 'held' ? 'refunded' : d.escrowStatus, updatedAt: at });
        if (!AFTER_CONFIRM.includes(other.status) && !CLOSED.includes(other.status)) update('requests', other.id, { status: 'approved' });
      }
      notify(other.requesterId, `지원자가 다른 근무를 확정해 지원이 종료됐어요. (${other.shop})`, 'closed_overlap', x.id);
    }
  }
}

// ── 3. 승인 링크 공유 → 사업주 승인 ───────────────────────
function share(requestId, viewer) {
  const r = getRequestRaw(requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 승인 링크를 공유할 수 있어요.');
  if (CLOSED.includes(r.status)) throw conflict('closed', '끝난 요청이에요.');
  return tx(() => {
    const next = update('requests', r.id, { sharedAt: r.sharedAt || nowIso(), status: advance(r.status, 'pending_approval') });
    notify(shopOwnerOf(r) || 'owner', `대타 승인 요청이 도착했어요. (${r.shop})`, 'approval_request', r.id);
    return { request: publicRequest(next, viewer), link: `#/s10?token=${encodeURIComponent(r.ownerToken)}`, token: r.ownerToken, code: r.ownerCode };
  });
}

function requestByToken(token, code) {
  const r = findAll('requests', { ownerToken: token })[0];
  if (!r) throw notFound('승인 링크');
  if (String(code ?? '') !== String(r.ownerCode || OWNER_CODE)) throw forbidden('bad_code', '매장 확인 코드가 맞지 않아요.');
  return expireIfLate(r);
}
// 사업주 화면: 승인에 필요한 최소 정보만
function ownerView(token, code) {
  const r = requestByToken(token, code);
  // 추가 보상(extraPay·maxExtra)과 지원 금액은 빼고 이름은 가린다 (피그마 S10)
  const { ord, ownerCode, extraPay, maxExtra, ...req } = r; // eslint-disable-line no-unused-vars
  if (req.requesterName) req.requesterName = maskName(req.requesterName);
  const applicants = findAll('applications', { requestId: r.id }, 'rowid ASC').map((a) => ({
    id: a.id, workerId: a.workerId, worker: { ...workerCard(a.workerId), name: maskName(workerCard(a.workerId).name) },
    message: a.message, ownerApproved: a.ownerApproved, selected: a.selected, agreed: a.agreed, closed: a.state !== 'active' ? a.state : undefined,
  }));
  return { request: req, applicants, deal: ownerSafeDeal(dealFor(r.id)) };
}
// s10 과 같은 규칙: 체크한 사람 승인, rejectAll 이면 전원 거절,
// 체크 안 한 사람은 그대로(대기는 대기, 거절은 거절), 전에 승인했다가 이번에 체크를 뺀 사람은 대기로 되돌린다.
function ownerDecide(token, body) {
  const r = requestByToken(token, body.code);
  if (AFTER_CONFIRM.includes(r.status) || CLOSED.includes(r.status)) throw conflict('locked', '확정·종료된 요청이에요.');
  const apps = findAll('applications', { requestId: r.id }).filter((a) => a.state === 'active');
  const ids = new Set(apps.map((a) => a.id));
  const approve = new Set(Array.isArray(body.approve) ? body.approve : []);
  const rejectAll = !!body.rejectAll;
  for (const id of approve) if (!ids.has(id)) throw bad('unknown_application', `이 요청의 지원이 아니에요: ${id}`);
  const reviewed = new Set(Array.isArray(body.reviewed) ? body.reviewed : [...ids]);
  if (!rejectAll && !approve.size && !Array.isArray(body.reviewed)) throw bad('nothing_to_do', 'approve 목록이나 rejectAll 이 필요해요.');
  return tx(() => {
    const at = nowIso();
    const changes = [];
    for (const a of apps) {
      if (!reviewed.has(a.id)) continue;
      const before = a.ownerApproved ?? null;
      const after = rejectAll ? false : approve.has(a.id) ? true : before === true ? null : before;
      if (after === before) continue;
      const patch = { ownerApproved: after, updatedAt: at };
      if (after !== true && a.selected) Object.assign(patch, { selected: false, agreed: false });
      update('applications', a.id, patch);
      changes.push({ id: a.id, before, after });
      notify(a.workerId, after === true ? `사장님이 근무를 승인했어요. (${r.shop})` : after === false ? `사장님이 대타 지원을 거절했어요. (${r.shop})` : `사장님이 승인을 대기로 되돌렸어요. (${r.shop})`, 'owner_decision', a.id);
    }
    const approvedNow = findAll('applications', { requestId: r.id }).filter((a) => a.ownerApproved === true && a.state === 'active').length;
    let status = r.status;
    if (approvedNow) status = advance(r.status, 'approved');
    if (status === 'selected' && !findAll('applications', { requestId: r.id }).some((a) => a.selected)) status = 'approved';
    update('requests', r.id, { status, sharedAt: r.sharedAt || at });
    notify(r.requesterId, approve.size && !rejectAll ? `사장님이 근무를 승인했어요. 지원자 ${approve.size}명 승인, 최종 근무자를 선택해 주세요. (${r.shop})` : rejectAll ? `사장님이 지원자 전원을 거절했어요. (${r.shop})` : `사장님이 승인 내용을 바꿨어요. (${r.shop})`, 'owner_decision', r.id);
    return { changes, approvedCount: approvedNow, status };
  });
}

// ── 4. 최종 선택 (요청자, 승인된 사람만) ─────────────────
function busyDeals(workerId, exceptDealId = null) {
  const ids = personIds(workerId);
  return rawAll('deals', `SELECT * FROM deals WHERE workerId IN (${ids.map((_, i) => `$w${i}`).join(',')})`, Object.fromEntries(ids.map((id, i) => [`w${i}`, id])))
    .filter((d) => d.id !== exceptDealId && CONFIRMED_LIKE.includes(d.status) && d.startAt && d.endAt);
}
function assertNoOverlap(workerId, interval, exceptDealId = null) {
  const hit = busyDeals(workerId, exceptDealId).find((d) => overlaps(d, interval));
  if (hit) throw conflict('time_conflict', `같은 근무자가 이미 확정한 근무(${hit.shop || hit.kind}, ${hit.startAt}~${hit.endAt})와 시간이 겹쳐요.`, { dealId: hit.id });
}

function select(requestId, body, viewer) {
  const r = getRequestRaw(requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 최종 선택할 수 있어요.');
  if (AFTER_CONFIRM.includes(r.status) || CLOSED.includes(r.status)) throw conflict('locked', '이미 확정·종료된 요청이에요.');
  const a = findById('applications', body.applicationId);
  if (!a || a.requestId !== r.id) throw bad('unknown_application', '이 요청의 지원이 아니에요.');
  if (a.state !== 'active') throw conflict('closed', '끝난 지원이에요.');
  if (a.ownerApproved !== true) throw conflict('not_approved', '사장님이 승인한 지원자만 선택할 수 있어요.');
  const extra = extraOf(a);
  if (r.maxExtra != null && extra > r.maxExtra) throw conflict('over_max_extra', `합의 추가 보상이 상한 ${r.maxExtra.toLocaleString()}원을 넘어요. 역제안으로 맞춰 주세요.`);
  const interval = requestInterval(r);
  const existing = dealFor(r.id);
  assertNoOverlap(a.workerId, interval, existing?.id);
  return tx(() => {
    const at = nowIso();
    for (const x of findAll('applications', { requestId: r.id })) {
      if (x.id === a.id) { if (!x.selected) update('applications', x.id, { selected: true, updatedAt: at }); } else if (x.selected || x.agreed) update('applications', x.id, { selected: false, agreed: false, updatedAt: at });
    }
    const dealRow = {
      applicationId: a.id, workerId: a.workerId, requesterId: r.requesterId, ownerId: shopOwnerOf(r), shop: r.shop, category: r.category,
      basePay: r.basePay, extraPay: extra, total: r.basePay + extra, ...interval, status: 'selected', workerAgreedAt: null, updatedAt: at,
    };
    let deal;
    if (existing) {
      // 다른 사람으로 바꾸면 예치 금액도 새 합의 금액으로 (모의)
      deal = update('deals', existing.id, { ...dealRow, escrowAmount: existing.escrowStatus === 'held' ? extra : existing.escrowAmount });
    } else {
      deal = insert('deals', { id: uid('d'), kind: 'substitute', refId: r.id, ...dealRow, escrowStatus: 'none', escrowAmount: 0, createdAt: at });
    }
    update('requests', r.id, { status: 'selected' });
    notify(a.workerId, `대타 근무자로 선택됐어요. 조건을 확인하고 동의해 주세요. (${r.shop})`, 'selected', a.id);
    // 예치가 이미 돼 있고 동의만 남았으면 단계 표시
    if (deal.escrowStatus === 'held') update('deals', deal.id, { status: 'agreed_deposit' });
    return { deal: findById('deals', deal.id), application: appView(findById('applications', a.id)) };
  });
}

// ── 5. 근무자 동의 + 예치(모의) → 확정 ───────────────────
function tryConfirm(r, deal) {
  const a = findById('applications', deal.applicationId);
  const at = nowIso();
  if (!(a?.agreed && deal.escrowStatus === 'held')) {
    update('deals', deal.id, { status: 'agreed_deposit', updatedAt: at });
    update('requests', r.id, { status: advance(r.status === 'selected' ? 'selected' : r.status, 'agreed_deposit') });
    return { confirmed: false, waitingFor: !a?.agreed ? 'worker_agreement' : 'escrow' };
  }
  assertNoOverlap(a.workerId, { startAt: deal.startAt, endAt: deal.endAt }, deal.id);
  update('deals', deal.id, { status: 'confirmed', confirmedAt: at, updatedAt: at });
  update('requests', r.id, { status: 'confirmed' });
  update('applications', a.id, { state: 'won', updatedAt: at });
  // 같은 요청의 나머지 지원 종료
  for (const x of findAll('applications', { requestId: r.id })) {
    if (x.id === a.id || x.state !== 'active') continue;
    update('applications', x.id, { state: 'lost', updatedAt: at });
    notify(x.workerId, `이번 근무는 다른 지원자에게 확정됐어요. (${r.shop})`, 'lost', x.id);
  }
  // 같은 근무자의 겹치는 다른 지원 종료 (중복 지원 가능, 시간 중복 확정 불가)
  closeOverlapping(a.workerId, deal, r.id);
  const text = `크리스마스 근무가 확정됐어요. (${r.shop})`;
  notify(r.requesterId, text, 'confirmed', deal.id);
  notify(a.workerId, text, 'confirmed', deal.id);
  notify(deal.ownerId || shopOwnerOf(r) || 'owner', text, 'confirmed', deal.id);
  return { confirmed: true };
}

function agree(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  if (!personIds(viewer).includes(a.workerId)) throw forbidden('not_worker', '선택된 근무자 본인만 동의할 수 있어요.');
  if (!a.selected) throw conflict('not_selected', '최종 선택된 뒤에 동의할 수 있어요.');
  const r = getRequestRaw(a.requestId);
  if (CLOSED.includes(r.status)) throw conflict('closed', '끝난 요청이에요.');
  const deal = dealFor(r.id);
  assertNoOverlap(a.workerId, { startAt: deal.startAt, endAt: deal.endAt }, deal.id);
  return tx(() => {
    const at = nowIso();
    update('applications', a.id, { agreed: true, agreedAt: at, updatedAt: at });
    closeOverlapping(a.workerId, deal, r.id);
    update('deals', deal.id, { workerAgreedAt: at, updatedAt: at });
    notify(r.requesterId, `근무자가 조건에 동의했어요. 예치하면 크리스마스 근무가 확정돼요. (${r.shop})`, 'agreed', a.id);
    const result = AFTER_CONFIRM.includes(r.status) ? { confirmed: true } : tryConfirm(findById('requests', r.id), findById('deals', deal.id));
    return { ...result, deal: findById('deals', deal.id) };
  });
}

// 선택된 근무자가 최종 확정을 거절 (a06 거절): 선택 해제, 거래 취소(예치 환불), 요청은 승인 완료로
function decline(appId, viewer) {
  const a = findById('applications', appId);
  if (!a) throw notFound('지원');
  if (!personIds(viewer).includes(a.workerId)) throw forbidden('not_worker', '선택된 근무자 본인만 거절할 수 있어요.');
  if (!a.selected) throw conflict('not_selected', '최종 선택된 지원이 아니에요.');
  const r = getRequestRaw(a.requestId);
  if (AFTER_CONFIRM.includes(r.status)) throw conflict('locked', '확정된 근무는 거래 취소로 처리해요.');
  return tx(() => {
    const at = nowIso();
    update('applications', a.id, { selected: false, agreed: false, updatedAt: at });
    const d = dealFor(r.id);
    if (d) update('deals', d.id, { status: 'canceled', canceledAt: at, escrowStatus: d.escrowStatus === 'held' ? 'refunded' : d.escrowStatus, updatedAt: at });
    if (!CLOSED.includes(r.status)) update('requests', r.id, { status: 'approved' });
    notify(r.requesterId, `선택한 근무자가 최종 확정을 거절했어요. 다른 승인 인원을 선택해 주세요. (${r.shop})`, 'declined', a.id);
    return { declined: a.id, requestStatus: findById('requests', r.id).status, deal: d ? findById('deals', d.id) : null };
  });
}

function deposit(requestId, viewer) {
  const r = getRequestRaw(requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 추가 보상을 예치할 수 있어요.');
  if (CLOSED.includes(r.status)) throw conflict('closed', '끝난 요청이에요.');
  const deal = dealFor(r.id);
  if (!deal || !['selected', 'agreed_deposit'].includes(deal.status)) throw conflict('no_selection', '최종 근무자를 선택한 뒤에 예치할 수 있어요.');
  if (deal.escrowStatus === 'held') throw conflict('already_held', '이미 예치했어요.');
  return tx(() => {
    const at = nowIso();
    update('deals', deal.id, { escrowStatus: 'held', escrowAmount: deal.extraPay, escrowAt: at, updatedAt: at });
    notify(deal.workerId, `추가 보상 ${deal.extraPay.toLocaleString()}원이 예치됐어요(모의). (${r.shop})`, 'escrow_held', deal.id);
    const result = tryConfirm(findById('requests', r.id), findById('deals', deal.id));
    return { ...result, deal: findById('deals', deal.id) };
  });
}

// 명시적 확정 (동의·예치가 모두 끝났는지 다시 검사)
function confirm(requestId, viewer) {
  const r = getRequestRaw(requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 확정할 수 있어요.');
  if (AFTER_CONFIRM.includes(r.status)) return { confirmed: true, deal: dealFor(r.id) };
  const deal = dealFor(r.id);
  if (!deal) throw conflict('no_selection', '최종 근무자를 먼저 선택해 주세요.');
  const a = findById('applications', deal.applicationId);
  if (!a?.agreed) throw conflict('not_agreed', '근무자가 아직 조건에 동의하지 않았어요.');
  if (deal.escrowStatus !== 'held') throw conflict('no_escrow', '추가 보상 예치(모의)가 아직이에요.');
  return tx(() => ({ ...tryConfirm(r, deal), deal: findById('deals', deal.id) }));
}

// ── 6. 근무 중 → 완료 → 정산 / 취소 ──────────────────────
const NEXT = {
  confirmed: ['working'], working: ['done'], done: ['settled'],
  // 대기 계약: 대기 중 → (호출 → 수락 → 이동 중 → 근무 중 →) 근무 완료 → 정산. 호출이 없으면 바로 완료(대기 보상만)
  contracted: ['waiting', 'called', 'done'], waiting: ['called', 'done'], called: ['accepted'], accepted: ['moving', 'working'], moving: ['working'],
};
function setDealStatus(dealId, body, viewer) {
  const d = findById('deals', dealId);
  if (!d) throw notFound('거래');
  const parties = [d.requesterId, d.ownerId, ...personIds(d.workerId)].filter(Boolean);
  if (!parties.includes(viewer) && viewer !== 'owner') throw forbidden('not_party', '거래 당사자만 상태를 바꿀 수 있어요.');
  const to = text(body.status, 'status');
  const at = nowIso();
  if (to === 'canceled') {
    if (['settled', 'canceled'].includes(d.status)) throw conflict('locked', '이미 끝난 거래예요.');
    return tx(() => {
      update('deals', d.id, { status: 'canceled', canceledAt: at, escrowStatus: d.escrowStatus === 'held' ? 'refunded' : d.escrowStatus, updatedAt: at, cancelReason: body.reason || '' });
      if (d.kind === 'substitute') update('requests', d.refId, { status: 'canceled' });
      if (d.kind === 'emergency') update('emergencies', d.refId, { status: 'canceled' });
      for (const p of new Set([d.requesterId, d.workerId, d.ownerId || 'owner'].filter(Boolean))) notify(p, `거래가 취소됐어요${d.escrowStatus === 'held' ? '. 예치금은 환불돼요(모의)' : ''}. (${d.shop})`, 'canceled', d.id);
      return findById('deals', d.id);
    });
  }
  if (!(NEXT[d.status] || []).includes(to)) throw conflict('bad_transition', `${d.status} 다음은 ${(NEXT[d.status] || ['(없음)']).join(', ')}이에요.`);
  return tx(() => {
    const patch = { status: to, updatedAt: at };
    if (to === 'done') patch.doneAt = at;
    if (to === 'settled') Object.assign(patch, { settledAt: at, escrowStatus: d.escrowStatus === 'held' ? 'released' : d.escrowStatus });
    update('deals', d.id, patch);
    if (d.kind === 'substitute') update('requests', d.refId, { status: to });
    if (d.kind === 'emergency') update('emergencies', d.refId, { status: to });
    const msg = {
      working: `근무가 시작됐어요. (${d.shop})`,
      done: `근무 완료가 확인됐어요. 정산을 기다려요. (${d.shop})`,
      settled: d.kind === 'substitute' ? `추가 보상이 지급됐어요. ${d.extraPay.toLocaleString()}원 (${d.shop})` : `보상이 지급됐어요. ${d.total.toLocaleString()}원 (${d.shop})`,
      waiting: `대기를 시작했어요. (${d.shop})`,
      called: `지금 근무 가능한가요? 대기 계약 호출이에요. (${d.shop})`,
      accepted: `호출을 수락했어요. (${d.shop})`,
      moving: `근무지로 이동 중이에요. (${d.shop})`,
    }[to] || `거래 상태가 바뀌었어요: ${to} (${d.shop})`;
    notify(d.workerId, msg, to, d.id);
    if (to !== 'settled') notify(d.requesterId || d.ownerId || 'owner', msg, to, d.id);
    else notify(d.requesterId || d.ownerId || 'owner', `정산이 끝났어요. (${d.shop})`, to, d.id);
    return findById('deals', d.id);
  });
}

function cancelRequest(requestId, viewer, reason = '') {
  const r = getRequestRaw(requestId);
  if (!isRequester(r, viewer)) throw forbidden('not_requester', '요청자만 취소할 수 있어요.');
  if (['settled', 'canceled'].includes(r.status)) throw conflict('locked', '이미 끝난 요청이에요.');
  return tx(() => {
    const at = nowIso();
    const d = dealFor(r.id);
    if (d) update('deals', d.id, { status: 'canceled', canceledAt: at, escrowStatus: d.escrowStatus === 'held' ? 'refunded' : d.escrowStatus, updatedAt: at, cancelReason: reason });
    update('requests', r.id, { status: 'canceled' });
    for (const a of findAll('applications', { requestId: r.id })) {
      if (a.state === 'active') update('applications', a.id, { state: 'lost', updatedAt: at });
      notify(a.workerId, `요청자가 대타 요청을 취소했어요. (${r.shop})`, 'canceled', r.id);
    }
    notify(shopOwnerOf(r) || 'owner', `대타 요청이 취소됐어요. (${r.shop})`, 'canceled', r.id);
    return findById('requests', r.id);
  });
}

// ── 시세: 확정·완료 거래 집계만 (개별 제안 금액은 내보내지 않음) ──
function market() {
  const done = rawAll('deals', "SELECT * FROM deals WHERE kind = 'substitute' AND status IN ('confirmed','working','done','settled') ORDER BY confirmedAt DESC, rowid DESC");
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
  const hourlyOf = (d) => {
    const hrs = (new Date(d.endAt) - new Date(d.startAt)) / 3600000;
    return hrs > 0 ? Math.round(d.total / hrs) : null;
  };
  const summary = (list) => ({
    trades: list.length,
    lastTrade: list[0] ? { extraPay: list[0].extraPay, total: list[0].total, category: list[0].category, at: list[0].confirmedAt } : null,
    avgExtra: avg(list.map((d) => d.extraPay)),
    avgTotal: avg(list.map((d) => d.total)),
    avgHourlyTotal: avg(list.map(hourlyOf).filter((x) => x != null)),
  });
  const byCategory = {};
  for (const c of [...new Set(done.map((d) => d.category).filter(Boolean))]) byCategory[c] = summary(done.filter((d) => d.category === c));
  return { ...summary(done), byCategory, note: '확정·완료된 거래(체결)만 집계해요. 진행 중인 개별 제안 금액은 비공개예요.', at: nowIso() };
}

module.exports = {
  CATEGORIES, extraOf, getRequestRaw, publicRequest, listRequests, applicationsFor, getApplication, appView, historyOf, workerCard, canSeeApp,
  createRequest, updateRequest, apply, counter, acceptCounter, rejectCounter, requesterAccept, withdraw, decline, requesterDecline, share, ownerView, ownerDecide, select, agree, deposit, confirm,
  setDealStatus, cancelRequest, market, assertNoOverlap, busyDeals, dealFor, isRequester, isShopOwner, stageIndex,
  maskName, ownerSafeApp, ownerSafeDeal, appViewFor, dealViewFor,
};
