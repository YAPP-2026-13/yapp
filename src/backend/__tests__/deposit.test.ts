import { describe, expect, test } from "bun:test";
import { noShowDepositOf } from "../domain/auction/index.ts";
import { client, setup, signupBody } from "./helpers.ts";

const shiftBody = (now: Date, basePay = 75000) => ({
  storeName: "테스트 카페",
  address: "서울 성동구 테스트로 1",
  region: "성수동",
  category: "카페",
  date: "2026-12-25",
  startTime: "10:00",
  endTime: "18:00",
  breakMinutes: 60,
  tasks: "음료 제조",
  basePay,
  extraPay: 20000,
  maxExtra: 35000,
  negotiable: true,
  auctionDeadline: new Date(now.getTime() + 3 * 3_600_000).toISOString(),
  confirmBy: new Date(now.getTime() + 20 * 3_600_000).toISOString(),
  earlyConfirm: true,
});

/** 요청자·근무자 가입 → 등록 → 지원 → 사장님 승인 → 선택. 확정 대기 거래까지 만든다 */
async function pendingDeal(basePay = 75000) {
  const { app, now } = setup();
  const req = client(app);
  const wrk = client(app);
  const outsider = client(app);
  await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
  const worker = (await wrk.post("/auth/signup", signupBody("wrk1", "worker", "근무자"))).body.user;
  await outsider.post("/auth/signup", signupBody("out1", "requester", "남"));
  await wrk.put("/availability/me", { date: "2026-12-25", startHour: 8, endHour: 22, payType: "hourly" });
  const shiftId = (await req.post("/shifts", shiftBody(now(), basePay))).body.shift.id as string;
  const bidId = (await wrk.post(`/shifts/${shiftId}/bids`, { amount: 20000 })).body.bid.id as string;
  const token = (await req.post(`/shifts/${shiftId}/approval-link`, {})).body.link.token as string;
  await client(app).post(`/approvals/${token}/decisions`, { approve: [bidId] });
  const dealId = (await req.post(`/shifts/${shiftId}/select`, { bidId })).body.deal.id as string;
  return { app, req, wrk, outsider, worker, shiftId, bidId, dealId };
}

async function confirmedDeal(basePay = 75000) {
  const ctx = await pendingDeal(basePay);
  await ctx.req.post(`/deals/${ctx.dealId}/confirm`);
  const confirmed = await ctx.wrk.post(`/deals/${ctx.dealId}/confirm`);
  expect(confirmed.body.deal.status).toBe("confirmed");
  return ctx;
}

describe("노쇼 보증금", () => {
  test("금액 = 기본 급여의 절반, 100원 단위 버림", () => {
    expect(noShowDepositOf(75000)).toBe(37500);
    expect(noShowDepositOf(72250)).toBe(36100);
    expect(noShowDepositOf(10399)).toBe(5100);
    expect(noShowDepositOf(0)).toBe(0);
  });

  test("요청자가 S12에서 동의하면 예치(held), 확정 전 취소하면 환불", async () => {
    const { req, wrk, dealId } = await pendingDeal(72250);
    const before = (await req.get(`/deals/${dealId}`)).body.deal;
    expect(before.depositAmount).toBe(36100);
    expect(before.depositStatus).toBe("none");
    expect((await req.post(`/deals/${dealId}/confirm`)).body.deal.depositStatus).toBe("held");
    // 근무자가 A06에서 거절 → 확정 대기 취소 → 예치금 돌려받음
    const canceled = await wrk.post(`/deals/${dealId}/cancel`);
    expect(canceled.body.deal.status).toBe("canceled");
    expect(canceled.body.deal.depositStatus).toBe("refunded");
  });

  test("근무 완료 확인 → 환불, 두 번은 안 된다", async () => {
    const { req, wrk, dealId, outsider } = await confirmedDeal();
    expect((await req.get(`/deals/${dealId}`)).body.deal.depositStatus).toBe("held");
    expect((await outsider.post(`/deals/${dealId}/complete`)).status).toBe(403);
    // 근무자도 완료를 확인할 수 있다
    const done = await wrk.post(`/deals/${dealId}/complete`);
    expect(done.status).toBe(200);
    expect(done.body.deal.outcome).toBe("completed");
    expect(done.body.deal.completedAt).toBeTruthy();
    expect(done.body.deal.depositStatus).toBe("refunded");
    expect((await req.post(`/deals/${dealId}/complete`)).body.error.code).toBe("DEAL_SETTLED");
    expect((await req.post(`/deals/${dealId}/no-show`)).body.error.code).toBe("DEAL_SETTLED");
    const kinds = (await req.get("/notifications")).body.notifications.map((n: any) => n.kind);
    expect(kinds).toContain("deal.completed");
    expect((await wrk.get("/notifications")).body.notifications.map((n: any) => n.kind)).toContain("deal.completed");
  });

  test("노쇼 신고 → 요청자에게 환불 + 근무자 노쇼 1회 (근무자는 신고 못 함)", async () => {
    const { req, wrk, dealId, worker, bidId } = await confirmedDeal();
    const noShow = await wrk.post(`/deals/${dealId}/no-show`);
    expect(noShow.status).toBe(403);
    expect(noShow.body.error.code).toBe("NOT_REQUESTER");

    const reported = await req.post(`/deals/${dealId}/no-show`);
    expect(reported.status).toBe(200);
    expect(reported.body.deal.outcome).toBe("no_show");
    expect(reported.body.deal.noShowAt).toBeTruthy();
    expect(reported.body.deal.depositStatus).toBe("refunded");
    expect((await req.post(`/deals/${dealId}/no-show`)).body.error.code).toBe("DEAL_SETTLED");

    // 근무자 상세(S14)·지원 상세(S08)에 노쇼 횟수, 완료 거래에는 안 센다
    const detail = (await req.get(`/workers/${worker.id}`)).body.worker;
    expect(detail.noShowCount).toBe(1);
    expect(detail.stats.completedDeals).toBe(0);
    expect((await req.get(`/bids/${bidId}`)).body.bid.worker.noShowCount).toBe(1);
    expect((await wrk.get("/notifications")).body.notifications.map((n: any) => n.kind)).toContain("deal.no_show");
  });

  test("노쇼 신고는 신뢰도가 있으면 0.5 내린다", async () => {
    const { container, app } = setup();
    const req = client(app);
    const wrk = client(app);
    await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
    const w = (await wrk.post("/auth/signup", signupBody("wrk1", "worker", "근무자"))).body.user;
    container.db.run("UPDATE users SET trust = 4.7 WHERE id = ?", [w.id]);
    await wrk.put("/availability/me", { date: "2026-12-25", startHour: 10, endHour: 18, payType: "hourly" });
    const offer = await req.post("/offers", { workerId: w.id, storeName: "카페", date: "2026-12-25", startTime: "10:00", endTime: "18:00", basePay: 90000, extraPay: 10000 });
    const dealId = (await wrk.post(`/offers/${offer.body.offer.id}/accept`)).body.offer.dealId as string;
    // 직접 제안: 수락돼 거래가 생길 때 요청자 보증금이 예치된다
    const deal = (await req.get(`/deals/${dealId}`)).body.deal;
    expect(deal.depositAmount).toBe(45000);
    expect(deal.depositStatus).toBe("held");
    await req.post(`/deals/${dealId}/no-show`);
    const detail = (await req.get(`/workers/${w.id}`)).body.worker;
    expect(detail.trust).toBe(4.2);
    expect(detail.noShowCount).toBe(1);
  });

  test("확정 뒤 요청자 취소 → 보증금은 근무자에게(forfeited), 근무자는 확정 거래를 취소 못 함", async () => {
    const { req, wrk, dealId, shiftId } = await confirmedDeal();
    const byWorker = await wrk.post(`/deals/${dealId}/cancel`);
    expect(byWorker.status).toBe(403);
    expect(byWorker.body.error.code).toBe("NOT_REQUESTER");

    const canceled = await req.post(`/deals/${dealId}/cancel`);
    expect(canceled.status).toBe(200);
    expect(canceled.body.deal.status).toBe("canceled");
    expect(canceled.body.deal.canceledAt).toBeTruthy();
    expect(canceled.body.deal.depositStatus).toBe("forfeited");
    expect((await req.get(`/shifts/${shiftId}`)).body.shift.status).toBe("canceled");
    expect((await req.post(`/deals/${dealId}/complete`)).body.error.code).toBe("DEAL_NOT_CONFIRMED");
    const texts = (await wrk.get("/notifications")).body.notifications.map((n: any) => n.text).join("\n");
    expect(texts).toContain("보상으로 드려요");
  });

  test("확정 대기 거래는 완료·노쇼 처리가 안 된다", async () => {
    const { req, dealId } = await pendingDeal();
    expect((await req.post(`/deals/${dealId}/complete`)).body.error.code).toBe("DEAL_NOT_CONFIRMED");
    expect((await req.post(`/deals/${dealId}/no-show`)).body.error.code).toBe("DEAL_NOT_CONFIRMED");
  });
});
