#!/usr/bin/env node
// API 스모크: 요청자 흐름 전 구간(등록 → 지원·보상 협상 → 승인 → 선택 → 동의·예치 → 확정 → 근무 → 완료 → 정산)과
// 막아야 하는 경우(최저임금 미만, 비공개 입찰 열람, 틀린 코드, 미승인 선택, 동의·예치 전 확정, 시간 겹침)를 확인한다.
//
//   npm run seed && PORT=3100 npm start      (다른 창)
//   BASE=http://localhost:3100 node scripts/smoke-api.mjs
//   node scripts/smoke-api.mjs --spawn       서버를 따로 띄워 임시 DB(data/smoke.db)로 확인 (시연 DB를 안 건드림)
//
// 사용자 id 는 실행마다 새로 만들어 여러 번 돌려도 겹침 규칙에 걸리지 않는다.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPAWN = process.argv.includes('--spawn');
let BASE = process.env.BASE || process.argv.find((a) => a.startsWith('http')) || `http://localhost:${process.env.PORT || 3000}`;
let child = null;

if (SPAWN) {
  const port = 3190 + Math.floor(Math.random() * 9);
  BASE = `http://localhost:${port}`;
  child = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(port), SOLO_DB: path.join(root, 'data', 'smoke.db') }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('server did not start')), 15000);
    child.stdout.on('data', (b) => { if (String(b).includes('SOLO EXCHANGE')) { clearTimeout(t); resolve(); } });
    child.on('exit', (c) => reject(new Error(`server exited ${c}`)));
  });
}

const run = Date.now().toString(36);
const R = `smk-req-${run}`; // 요청자
const R2 = `smk-req2-${run}`;
const W = (n) => `smk-w${n}-${run}`; // 근무자들
const OWNER = `smk-own-${run}`;

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { pass += 1; console.log(`  ok   ${name}`); } else { fail += 1; failures.push(name); console.log(`  FAIL ${name}${extra !== undefined ? ` → ${typeof extra === 'string' ? extra : JSON.stringify(extra).slice(0, 300)}` : ''}`); }
}
async function call(method, url, { as, body, headers = {} } = {}) {
  const res = await fetch(`${BASE}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { 'X-User-Id': as } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}
const notes = async (who) => (await call('GET', '/notifications', { as: who })).data || [];
const hasNote = (list, text) => list.some((n) => n.text.includes(text));

const baseReq = {
  shop: `스모크 카페 ${run}`, address: '서울 마포구 합정동 1-1', category: '카페', date: '2026-12-25', start: '18:00', end: '22:00', breakMin: 30,
  tasks: '음료 제조, 마감', needExp: '카페 3개월', basePay: 75000, extraPay: 20000, maxExtra: 35000, negotiable: true,
  deadline: '2026-12-24T18:00', confirmBy: '2026-12-25T08:00', instantConfirm: false, notes: '스모크 테스트',
};

try {
  console.log(`SMOKE ${BASE} (run ${run})`);
  const h = await call('GET', '/health');
  check('health', h.status === 200 && h.data.ok, h.data);

  console.log('1) 대타 요청 등록');
  let r = await call('POST', '/requests', { as: R, body: { ...baseReq, basePay: 30000 } });
  check('기본 급여가 최저임금 × 3.5시간(36,120원) 미만이면 400 below_min_wage', r.status === 400 && r.data.error === 'below_min_wage', r.data);
  r = await call('POST', '/requests', { as: R, body: { ...baseReq, negotiable: undefined } });
  check('보상 협상 허용 여부가 없으면 400', r.status === 400, r.data);
  r = await call('POST', '/requests', { as: R, body: baseReq });
  check('요청 등록 201 + ownerToken', r.status === 201 && r.data.ownerToken && r.data.status === 'recruiting', r.data);
  const req1 = r.data;
  let pub = await call('GET', `/requests/${req1.id}`);
  check('남에게는 ownerToken 을 내보내지 않음', pub.status === 200 && !('ownerToken' in pub.data) && !('ownerCode' in pub.data), pub.data);
  const list = await call('GET', '/requests?sort=total');
  check('목록에 새 요청이 있음', list.data.some((x) => x.id === req1.id));

  console.log('2) 지원·보상 제안 (비공개 입찰)');
  let nBefore = (await notes(R)).length;
  const a1 = await call('POST', `/requests/${req1.id}/applications`, { as: W(1), body: { proposedExtra: 30000, message: '바리스타 2급' } });
  check('근무자1 지원 201', a1.status === 201 && a1.data.proposedExtra === 30000, a1.data);
  check('지원하면 요청자에게 알림 1줄', (await notes(R)).length === nBefore + 1);
  const a2 = await call('POST', `/requests/${req1.id}/applications`, { as: W(2), body: { proposedExtra: 25000 } });
  const a3 = await call('POST', `/requests/${req1.id}/applications`, { as: W(3), body: { proposedExtra: 20000 } });
  check('근무자2·3 지원', a2.status === 201 && a3.status === 201, [a2.data, a3.data]);
  r = await call('POST', `/requests/${req1.id}/applications`, { as: R, body: { proposedExtra: 1 } });
  check('내 요청에는 지원 못 함', r.status === 400 && r.data.error === 'own_request', r.data);
  r = await call('POST', `/requests/${req1.id}/applications`, { as: W(10), body: { proposedExtra: 76000 } });
  const over = await call('POST', `/requests/${req1.id}/applications`, { as: W(10), body: { proposedExtra: 36000 } });
  check('기본 급여(75,000) 넘는 지원은 400, 비공개 상한(35,000) 넘는 지원은 받음(역제안으로 이어짐)', r.status === 400 && r.data.error === 'over_base_pay' && over.status === 201 && over.data.proposedExtra === 36000 && !('maxExtra' in over.data), [r.data, over.data]);
  await call('POST', `/applications/${over.data.id}/withdraw`, { as: W(10) }); // 지원자 수를 3 으로 되돌림
  r = await call('PATCH', `/applications/${a2.data.id}`, { as: W(2), body: { proposedExtra: 25500 } });
  const c500 = await call('POST', `/applications/${a2.data.id}/counter`, { as: R, body: { amount: 22500 } });
  check('1,000원 단위 아닌 재제안·역제안은 400', r.status === 400 && r.data.error === 'invalid_unit' && c500.status === 400 && c500.data.error === 'invalid_unit', [r.data, c500.data]);
  pub = await call('GET', `/requests/${req1.id}`);
  check('공개 상세는 지원자 수만 (금액 없음)', pub.data.applicantCount === 3 && pub.data.status === 'applied', pub.data);
  let apps = await call('GET', `/requests/${req1.id}/applications`, { as: W(1) });
  check('근무자는 자기 지원만 봄', apps.status === 200 && apps.data.length === 1 && apps.data[0].id === a1.data.id, apps.data);
  apps = await call('GET', `/requests/${req1.id}/applications`);
  check('누군지 모르면 401', apps.status === 401, apps.data);
  r = await call('GET', `/applications/${a1.data.id}`, { as: W(2) });
  check('다른 지원자의 지원서는 403 private_bid', r.status === 403 && r.data.error === 'private_bid', r.data);
  apps = await call('GET', `/requests/${req1.id}/applications`, { as: R });
  check('요청자는 지원 3건 + 근무자 요약', apps.data.length === 3 && apps.data.every((x) => x.worker && x.history), apps.data);

  console.log('3) 보상 협상 (역제안)');
  r = await call('POST', `/applications/${a1.data.id}/counter`, { as: R, body: { amount: 40000 } });
  check('추가 보상 상한(35,000) 넘는 역제안은 400', r.status === 400 && r.data.error === 'over_max_extra', r.data);
  nBefore = (await notes(W(1))).length;
  r = await call('POST', `/applications/${a1.data.id}/counter`, { as: R, body: { amount: 28000, reason: '28,000원 어떠세요?' } });
  check('역제안 28,000 (금액은 아직 30,000 그대로)', r.status === 200 && r.data.counterExtra === 28000 && r.data.currentExtra === 30000, r.data);
  check('역제안하면 근무자에게 알림', (await notes(W(1))).length === nBefore + 1);
  r = await call('POST', `/applications/${a1.data.id}/counter`, { as: W(2), body: { amount: 1 } });
  check('요청자 아닌 사람의 역제안은 403', r.status === 403, r.data);
  r = await call('POST', `/applications/${a1.data.id}/accept-counter`, { as: W(1) });
  check('근무자가 역제안 수락 → 합의 28,000', r.status === 200 && r.data.agreedExtra === 28000 && r.data.counterExtra == null, r.data);
  const hist = await call('GET', `/applications/${a1.data.id}/negotiations`, { as: W(1) });
  check('협상 내역 initial→offer→counter→accept', hist.data.map((x) => x.kind).join(',') === 'initial,offer,counter,accept', hist.data);

  r = await call('POST', `/applications/${a3.data.id}/counter`, { as: R, body: { amount: 22000 } });
  r = await call('POST', `/applications/${a3.data.id}/reject-counter`, { as: W(3) });
  check('근무자가 역제안 거절 → 역제안 비움, 내역에 reject', r.status === 200 && r.data.counterExtra == null && r.data.history.at(-1).kind === 'reject' && r.data.proposedExtra === 20000, r.data);
  r = await call('POST', `/applications/${a2.data.id}/accept`, { as: R });
  check('요청자가 근무자2 희망 25,000 에 합의', r.status === 200 && r.data.agreedExtra === 25000 && r.data.history.at(-1).by === 'requester', r.data);
  const a8 = await call('POST', `/requests/${req1.id}/applications`, { as: W(8), body: { proposedExtra: 21000 } });
  r = await call('POST', `/applications/${a8.data.id}/withdraw`, { as: W(8) });
  pub = await call('GET', `/requests/${req1.id}`);
  check('지원 철회 → 지원서 삭제, 지원자 수 3 으로', r.status === 200 && pub.data.applicantCount === 3 && hasNote(await notes(R), '지원을 철회했어요'), [r.data, pub.data.applicantCount]);
  check('지원자에게 maxExtra(요청자 상한)는 안 보임, 요청자에게는 보임', !('maxExtra' in pub.data) && (await call('GET', `/requests/${req1.id}`, { as: R })).data.maxExtra === 35000);

  console.log('4) 사업주 승인');
  r = await call('POST', `/requests/${req1.id}/select`, { as: R, body: { applicationId: a1.data.id } });
  check('승인 전 선택은 409 not_approved', r.status === 409 && r.data.error === 'not_approved', r.data);
  const sh = await call('POST', `/requests/${req1.id}/share`, { as: R });
  check('승인 링크 공유 → 사업주 승인 대기', sh.status === 200 && sh.data.link.includes(req1.ownerToken) && sh.data.request.status === 'pending_approval', sh.data);
  r = await call('GET', `/owner/${req1.ownerToken}?code=0000`);
  check('틀린 코드는 403 bad_code', r.status === 403 && r.data.error === 'bad_code', r.data);
  r = await call('GET', `/owner/${req1.ownerToken}`, { headers: { 'X-Owner-Code': '1225' } });
  check('코드 1225 로 지원자 3명 확인', r.status === 200 && r.data.applicants.length === 3, r.data);
  nBefore = (await notes(R)).length;
  r = await call('POST', `/owner/${req1.ownerToken}/decisions`, { body: { code: '1225', approve: [a1.data.id, a2.data.id] } });
  check('복수 승인 (2명)', r.status === 200 && r.data.approvedCount === 2 && r.data.status === 'approved', r.data);
  const ov = await call('GET', `/owner/${req1.ownerToken}?code=1225`);
  const byId = Object.fromEntries(ov.data.applicants.map((x) => [x.id, x]));
  check('체크 안 한 근무자3은 대기(null) 유지', byId[a3.data.id].ownerApproved === null && byId[a1.data.id].ownerApproved === true, byId);
  const ovText = JSON.stringify(ov.data);
  check('사장님 응답엔 추가 보상 금액이 없고 이름은 성+○○ (기본 급여는 있음)',
    !/proposedExtra|agreedExtra|counterExtra|currentExtra|maxExtra|extraPay|escrowAmount|"amount"/.test(ovText)
      && ov.data.request.basePay === baseReq.basePay && ov.data.applicants.every((x) => /^.○○$/.test(x.worker.name)) && /^.○○$/.test(ov.data.request.requesterName || '○○○'), ov.data);
  check('승인하면 요청자·근무자에게 알림', (await notes(R)).length === nBefore + 1 && hasNote(await notes(W(1)), '사장님이 근무를 승인했어요'));

  console.log('5) 최종 선택 (승인된 사람만)');
  r = await call('POST', `/requests/${req1.id}/select`, { as: R, body: { applicationId: a3.data.id } });
  check('미승인 근무자3 선택은 409', r.status === 409 && r.data.error === 'not_approved', r.data);
  r = await call('POST', `/requests/${req1.id}/select`, { as: W(1), body: { applicationId: a1.data.id } });
  check('요청자 아닌 사람의 선택은 403', r.status === 403, r.data);
  r = await call('POST', `/requests/${req1.id}/select`, { as: R, body: { applicationId: a1.data.id } });
  check('근무자1 선택 → 거래 selected, 체결 예정가 28,000', r.status === 200 && r.data.deal.status === 'selected' && r.data.deal.extraPay === 28000, r.data);
  check('선택되면 근무자에게 알림', hasNote(await notes(W(1)), '대타 근무자로 선택됐어요'));

  console.log('6) 근무자 동의 + 예치(모의) → 확정');
  r = await call('POST', `/requests/${req1.id}/confirm`, { as: R });
  check('동의 전 확정은 409 not_agreed', r.status === 409 && r.data.error === 'not_agreed', r.data);
  r = await call('POST', `/applications/${a2.data.id}/agree`, { as: W(2) });
  check('선택 안 된 근무자2의 동의는 409 not_selected', r.status === 409 && r.data.error === 'not_selected', r.data);
  r = await call('POST', `/applications/${a1.data.id}/agree`, { as: W(1) });
  check('근무자1 동의 → 아직 확정 아님(예치 대기)', r.status === 200 && r.data.confirmed === false && r.data.waitingFor === 'escrow' && r.data.deal.status === 'agreed_deposit', r.data);
  r = await call('POST', `/requests/${req1.id}/confirm`, { as: R });
  check('예치 전 확정은 409 no_escrow', r.status === 409 && r.data.error === 'no_escrow', r.data);
  r = await call('POST', `/requests/${req1.id}/deposit`, { as: R });
  check('예치 → 근무 확정, escrow held 28,000', r.status === 200 && r.data.confirmed === true && r.data.deal.status === 'confirmed' && r.data.deal.escrowStatus === 'held' && r.data.deal.escrowAmount === 28000, r.data);
  const deal1 = r.data.deal;
  pub = await call('GET', `/requests/${req1.id}`);
  check('요청 상태 confirmed + deposit.paid', pub.data.status === 'confirmed' && pub.data.deposit?.paid === true, pub.data);
  check('확정 알림: 요청자·근무자', hasNote(await notes(R), '크리스마스 근무가 확정됐어요') && hasNote(await notes(W(1)), '크리스마스 근무가 확정됐어요'));
  check('떨어진 근무자에게 알림', hasNote(await notes(W(2)), '다른 지원자에게 확정됐어요'));
  const loser = await call('GET', `/requests/${req1.id}`, { as: W(2) });
  const anon = await call('GET', `/requests/${req1.id}`);
  check('낙찰 금액(예치액)은 떨어진 근무자·익명에게 안 보임', loser.data.deposit?.paid === true && !('amount' in loser.data.deposit) && !('amount' in anon.data.deposit), [loser.data.deposit, anon.data.deposit]);
  check('낙찰 근무자에게는 예치액이 보임', (await call('GET', `/requests/${req1.id}`, { as: W(1) })).data.deposit?.amount === 28000);
  r = await call('POST', `/requests/${req1.id}/applications`, { as: W(4), body: { proposedExtra: 20000 } });
  check('확정 뒤 새 지원은 409', r.status === 409, r.data);

  console.log('7) 같은 근무자 시간 겹침 확정 금지');
  const reqB = (await call('POST', '/requests', { as: R2, body: { ...baseReq, shop: `겹침 가게 ${run}`, start: '19:00', end: '23:00' } })).data;
  const reqC = (await call('POST', '/requests', { as: R2, body: { ...baseReq, shop: `맞닿음 가게 ${run}`, start: '22:00', end: '02:00', breakMin: 0, basePay: 45000 } })).data;
  const bA = (await call('POST', `/requests/${reqB.id}/applications`, { as: W(1), body: { proposedExtra: 20000 } })).data;
  const cA = (await call('POST', `/requests/${reqC.id}/applications`, { as: W(1), body: { proposedExtra: 20000 } })).data;
  check('겹치는 시간에도 지원은 가능 (중복 지원 허용)', bA?.id && cA?.id, [bA, cA]);
  await call('POST', `/owner/${reqB.ownerToken}/decisions`, { body: { code: '1225', approve: [bA.id] } });
  await call('POST', `/owner/${reqC.ownerToken}/decisions`, { body: { code: '1225', approve: [cA.id] } });
  r = await call('POST', `/requests/${reqB.id}/select`, { as: R2, body: { applicationId: bA.id } });
  check('18~22 확정 근무와 19~23 은 409 time_conflict', r.status === 409 && r.data.error === 'time_conflict', r.data);
  r = await call('POST', `/requests/${reqC.id}/select`, { as: R2, body: { applicationId: cA.id } });
  check('맞닿는 22~02(자정 넘김)은 선택 가능', r.status === 200, r.data);
  // 확정 시점 검사: 둘 다 선택된 상태에서 하나가 먼저 확정되면 다른 하나는 확정 못 함
  const reqD = (await call('POST', '/requests', { as: R2, body: { ...baseReq, shop: `동시 D ${run}`, date: '2026-12-24', start: '10:00', end: '14:00', deadline: '2026-12-23T18:00', confirmBy: '2026-12-24T08:00' } })).data;
  const reqE = (await call('POST', '/requests', { as: R, body: { ...baseReq, shop: `동시 E ${run}`, date: '2026-12-24', start: '12:00', end: '16:00', deadline: '2026-12-23T18:00', confirmBy: '2026-12-24T08:00' } })).data;
  const dA = (await call('POST', `/requests/${reqD.id}/applications`, { as: W(5), body: { proposedExtra: 20000 } })).data;
  const eA = (await call('POST', `/requests/${reqE.id}/applications`, { as: W(5), body: { proposedExtra: 20000 } })).data;
  await call('POST', `/owner/${reqD.ownerToken}/decisions`, { body: { code: '1225', approve: [dA.id] } });
  await call('POST', `/owner/${reqE.ownerToken}/decisions`, { body: { code: '1225', approve: [eA.id] } });
  const selD = await call('POST', `/requests/${reqD.id}/select`, { as: R2, body: { applicationId: dA.id } });
  const selE = await call('POST', `/requests/${reqE.id}/select`, { as: R, body: { applicationId: eA.id } });
  check('확정 전에는 겹치는 두 요청에 같은 근무자 선택 가능', selD.status === 200 && selE.status === 200, [selD.data, selE.data]);
  await call('POST', `/applications/${dA.id}/agree`, { as: W(5) });
  r = await call('POST', `/requests/${reqD.id}/deposit`, { as: R2 });
  check('D 확정', r.data?.confirmed === true, r.data);
  r = await call('POST', `/applications/${eA.id}/agree`, { as: W(5) });
  const eDep = await call('POST', `/requests/${reqE.id}/deposit`, { as: R });
  check('E 는 확정 불가 (409)', r.status === 409 || eDep.status === 409, [r.data, eDep.data]);
  pub = await call('GET', `/requests/${reqE.id}`);
  check('E 는 confirmed 가 아님 (선택이 풀려 approved 로)', pub.data.status === 'approved', pub.data);
  const w5state = await call('GET', `/state?me=${W(5)}`);
  check('겹쳐서 닫힌 지원은 /api/state 에서 빠짐', w5state.data.applications.some((a) => a.id === dA.id) && !w5state.data.applications.some((a) => a.id === eA.id), w5state.data.applications.map((a) => a.id));

  const reqF = (await call('POST', '/requests', { as: R2, body: { ...baseReq, shop: `거절 F ${run}`, date: '2026-12-26' } })).data;
  const fA = (await call('POST', `/requests/${reqF.id}/applications`, { as: W(9), body: { proposedExtra: 20000 } })).data;
  await call('POST', `/owner/${reqF.ownerToken}/decisions`, { body: { code: '1225', approve: [fA.id] } });
  await call('POST', `/requests/${reqF.id}/select`, { as: R2, body: { applicationId: fA.id } });
  await call('POST', `/requests/${reqF.id}/deposit`, { as: R2 });
  r = await call('POST', `/applications/${fA.id}/decline`, { as: W(9) });
  check('선택된 근무자가 최종 확정 거절 → 승인 완료로, 거래 취소·예치 환불', r.status === 200 && r.data.requestStatus === 'approved' && r.data.deal.status === 'canceled' && r.data.deal.escrowStatus === 'refunded', r.data);

  console.log('8) 근무 중 → 완료 → 정산');
  r = await call('POST', `/deals/${deal1.id}/status`, { as: R, body: { status: 'settled' } });
  check('건너뛰기(confirmed→settled)는 409 bad_transition', r.status === 409 && r.data.error === 'bad_transition', r.data);
  r = await call('POST', `/deals/${deal1.id}/status`, { as: W(1), body: { status: 'working' } });
  check('근무 중', r.status === 200 && r.data.status === 'working', r.data);
  r = await call('POST', `/deals/${deal1.id}/status`, { as: R, body: { status: 'done' } });
  check('근무 완료', r.status === 200 && r.data.status === 'done', r.data);
  r = await call('POST', `/deals/${deal1.id}/status`, { as: R, body: { status: 'settled' } });
  check('정산 완료 → 예치금 지급(released)', r.status === 200 && r.data.status === 'settled' && r.data.escrowStatus === 'released', r.data);
  check('정산 알림 "추가 보상이 지급됐어요"', hasNote(await notes(W(1)), '추가 보상이 지급됐어요'));
  pub = await call('GET', `/requests/${req1.id}`);
  check('요청 상태도 settled', pub.data.status === 'settled', pub.data);

  console.log('9) 시세: 체결 집계만');
  const m = await call('GET', '/market');
  const mText = JSON.stringify(m.data);
  check('체결 1건 이상 + 최근 체결가·평균', m.status === 200 && m.data.trades >= 1 && m.data.lastTrade && m.data.avgExtra != null, m.data);
  check('개별 제안 금액·지원서 없음', !/proposedExtra|counterExtra|applications|workerId/.test(mText), m.data);

  console.log('10) 대기 계약 (하나 수락 → 나머지 자동 거절)');
  const sb = await call('POST', '/standby', { as: W(6), body: { start: '2026-12-26T10:00', end: '2026-12-26T18:00', region: '성동구', arriveMin: 30, standbyPay: 20000, hourly: 13000, maxHours: 6 } });
  check('대기 시간 등록', sb.status === 201, sb.data);
  r = await call('POST', `/standby/${sb.data.id}/offers`, { as: OWNER, body: { ownerShop: '가게 1', standbyPay: 20000, hourly: 9000 } });
  check('최저임금 미만 시급 제안은 400', r.status === 400 && r.data.error === 'below_min_wage', r.data);
  const so1 = await call('POST', `/standby/${sb.data.id}/offers`, { as: OWNER, body: { ownerShop: '가게 1', standbyPay: 25000, hourly: 14000, callRule: '30분 안 도착' } });
  const so2 = await call('POST', `/standby/${sb.data.id}/offers`, { as: `${OWNER}-2`, body: { ownerShop: '가게 2', standbyPay: 22000, hourly: 13500 } });
  check('대기 제안 2건 + 근무자 알림', so1.status === 201 && so2.status === 201 && hasNote(await notes(W(6)), '대기 계약 제안이 도착했어요'), [so1.data, so2.data]);
  r = await call('POST', `/standby-offers/${so1.data.id}/accept`, { as: W(6) });
  check('하나 수락 → 나머지 자동 거절 + 대기 계약 거래', r.status === 200 && r.data.autoRejected.includes(so2.data.id) && r.data.deal.status === 'contracted', r.data);
  const so2after = (await call('GET', `/standby-offers?standbyId=${sb.data.id}`)).data.find((x) => x.id === so2.data.id);
  check('두 번째 제안 상태 auto_rejected', so2after?.status === 'auto_rejected', so2after);
  const sbDeal = r.data.deal;
  r = await call('POST', `/deals/${sbDeal.id}/status`, { as: W(6), body: { status: 'done' } });
  const sbSettle = await call('POST', `/deals/${sbDeal.id}/status`, { as: OWNER, body: { status: 'settled' } });
  check('호출 없이 대기 종료 → 완료 → 정산 (대기 보상)', r.status === 200 && sbSettle.status === 200 && sbSettle.data.status === 'settled', [r.data, sbSettle.data]);

  console.log('11) 긴급 호출');
  r = await call('POST', '/emergencies', { as: OWNER, body: { shop: '긴급 가게', task: '홀', start: '2026-12-27T19:00', end: '2026-12-27T23:00', basePay: 30000, urgentExtra: 20000 } });
  check('긴급 요청 기본 급여 최저임금 미만 400', r.status === 400 && r.data.error === 'below_min_wage', r.data);
  const em = await call('POST', '/emergencies', { as: OWNER, body: { shop: '긴급 가게', task: '홀', start: '2026-12-27T19:00', end: '2026-12-27T23:00', arriveMin: 30, respondMin: 10, basePay: 52000, urgentExtra: 20000 } });
  check('긴급 요청 등록 + 호출 알림', em.status === 201 && em.data.notified >= 1, em.data);
  r = await call('POST', `/emergencies/${em.data.id}/confirm`, { as: OWNER });
  check('수락 전 확정은 409', r.status === 409, r.data);
  r = await call('POST', `/emergencies/${em.data.id}/accept`, { as: W(7) });
  check('근무자 수락', r.status === 200 && r.data.status === 'accepted', r.data);
  r = await call('POST', `/emergencies/${em.data.id}/confirm`, { as: OWNER });
  check('사업주 확정 → 거래', r.status === 200 && r.data.deal.status === 'confirmed', r.data);

  console.log('12) /api/state · AI');
  const st = await call('GET', `/state?me=${R}`);
  const keys = ['me', 'owner', 'requests', 'applications', 'workers', 'offers', 'standby', 'standbyOffers', 'emergencies', 'notifications', 'ui'];
  check('store.js 키 모두 있음', st.status === 200 && keys.every((k) => k in st.data), st.data && Object.keys(st.data));
  const mine = st.data.applications?.filter((a) => a.requestId === req1.id).length;
  const foreign = st.data.applications?.filter((a) => ![req1.id, reqE.id].includes(a.requestId)).length;
  check('state 의 지원서는 내 요청 것만 (남의 입찰 없음)', mine === 3 && foreign === 0, { mine, foreign });
  const ai = await call('POST', '/ai/draftPost', { body: { text: 'x' } });
  check('AI 는 키 없으면 501', ai.status === 501, ai.data);
} catch (e) {
  fail += 1;
  failures.push(`exception: ${e.message}`);
  console.error(e);
} finally {
  if (child) child.kill();
}

console.log(`\n${fail ? 'FAILED' : 'PASSED'}: ${pass} ok, ${fail} fail${failures.length ? `\n - ${failures.join('\n - ')}` : ''}`);
process.exit(fail ? 1 : 0);
