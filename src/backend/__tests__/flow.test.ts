import { describe, expect, test } from "bun:test";
import { client, setup, signupBody } from "./helpers.ts";

const shiftBody = (now: Date) => ({
  storeName: "테스트 카페",
  address: "서울 성동구 테스트로 1",
  region: "성수동",
  category: "카페",
  date: "2026-12-25",
  startTime: "10:00",
  endTime: "18:00",
  breakMinutes: 60,
  tasks: "음료 제조",
  basePay: 75000,
  extraPay: 20000,
  maxExtra: 35000,
  negotiable: true,
  auctionDeadline: new Date(now.getTime() + 3 * 3_600_000).toISOString(),
  confirmBy: new Date(now.getTime() + 20 * 3_600_000).toISOString(),
  earlyConfirm: true,
});

describe("대타 거래 흐름", () => {
  test("가입 → 등록 → 지원 → 역제안 → 사장님 승인 → 선택 → 확정 → 채팅", async () => {
    const { app, now } = setup();
    const req = client(app);
    const wrk = client(app);
    const other = client(app);

    // 가입 (바로 로그인됨) / 로그아웃 후 다시 로그인
    expect((await req.post("/auth/signup", signupBody("req1", "requester", "요청자"))).status).toBe(201);
    expect((await wrk.post("/auth/signup", signupBody("wrk1", "worker", "근무자"))).status).toBe(201);
    expect((await other.post("/auth/signup", signupBody("wrk2", "worker", "다른근무자"))).status).toBe(201);
    expect((await req.post("/auth/signup", signupBody("req1", "requester", "중복"))).body.error.code).toBe("LOGIN_ID_TAKEN");
    await wrk.post("/auth/logout");
    expect((await wrk.get("/auth/me")).status).toBe(401);
    expect((await wrk.post("/auth/login", { loginId: "wrk1", password: "nope" })).status).toBe(401);
    expect((await wrk.post("/auth/login", { loginId: "wrk1", password: "pass1234" })).status).toBe(200);
    expect((await wrk.get("/auth/me")).body.user.role).toBe("worker");

    // 대타 등록 (요청자만)
    expect((await wrk.post("/shifts", shiftBody(now()))).body.error.code).toBe("ROLE_FORBIDDEN");
    const created = await req.post("/shifts", shiftBody(now()));
    expect(created.status).toBe(201);
    const shiftId = created.body.shift.id as string;
    expect(created.body.shift.maxExtra).toBe(35000);
    // 근무자에게는 상한이 안 보인다
    expect((await wrk.get(`/shifts/${shiftId}`)).body.shift.maxExtra).toBeNull();

    // 지원 30,000 → 요청자 25,000 역제안 → 근무자 수락
    const applied = await wrk.post(`/shifts/${shiftId}/bids`, { amount: 30000, message: "마감 경력 있어요" });
    expect(applied.status).toBe(201);
    const bidId = applied.body.bid.id as string;
    expect(applied.body.bid.turn).toBe("requester");
    expect((await wrk.post(`/shifts/${shiftId}/bids`, { amount: 30000 })).body.error.code).toBe("ALREADY_APPLIED");
    // 비공개 입찰: 다른 근무자는 못 본다
    expect((await other.get(`/bids/${bidId}`)).body.error.code).toBe("PRIVATE_BID");
    expect((await wrk.post(`/bids/${bidId}/offers`, { amount: 29000 })).body.error.code).toBe("NOT_YOUR_TURN");
    expect((await req.post(`/bids/${bidId}/offers`, { amount: 40000 })).body.error.code).toBe("OVER_MAX_EXTRA");
    const countered = await req.post(`/bids/${bidId}/offers`, { amount: 25000, reason: "마감 청소까지 부탁해요" });
    expect(countered.status).toBe(201);
    expect(countered.body.bid.turn).toBe("worker");
    const accepted = await wrk.post(`/bids/${bidId}/accept`);
    expect(accepted.body.bid.agreedAmount).toBe(25000);
    expect(accepted.body.bid.offers.map((o: any) => o.status)).toEqual(["superseded", "accepted"]);

    // 사장님 승인 전에는 선택 불가
    expect((await req.post(`/shifts/${shiftId}/select`, { bidId })).body.error.code).toBe("NOT_APPROVED");

    // 승인 링크 → 사장님(로그인 없음) 승인
    const link = await req.post(`/shifts/${shiftId}/approval-link`, {});
    expect(link.status).toBe(201);
    const token = link.body.link.token as string;
    const owner = client(app);
    const view = await owner.get(`/approvals/${token}`);
    expect(view.status).toBe(200);
    expect(view.body.applicants).toHaveLength(1);
    expect(view.body.applicants[0].ownerApproval).toBe("pending");
    const decided = await owner.post(`/approvals/${token}/decisions`, { approve: [bidId] });
    expect(decided.body.applicants[0].ownerApproval).toBe("approved");

    // 최종 선택 → 양쪽 동의 → 확정
    const selected = await req.post(`/shifts/${shiftId}/select`, { bidId });
    expect(selected.status).toBe(201);
    const dealId = selected.body.deal.id as string;
    expect(selected.body.deal.status).toBe("pending");
    expect(selected.body.deal.extraPay).toBe(25000);
    expect((await req.get(`/shifts/${shiftId}`)).body.shift.status).toBe("selected");

    expect((await req.post(`/deals/${dealId}/confirm`)).body.deal.status).toBe("pending");
    const confirmed = await wrk.post(`/deals/${dealId}/confirm`);
    expect(confirmed.body.deal.status).toBe("confirmed");
    expect(confirmed.body.deal.totalPay).toBe(100000);
    const roomId = confirmed.body.deal.chatRoomId as string;
    expect(roomId).toBeTruthy();
    expect((await req.get(`/shifts/${shiftId}`)).body.shift.status).toBe("won");
    expect((await wrk.get(`/bids/${bidId}`)).body.bid.status).toBe("won");
    expect((await wrk.get("/deals")).body.deals).toHaveLength(1);

    // 채팅
    const sent = await wrk.post(`/chat/rooms/${roomId}/messages`, { body: "내일 뵐게요!" });
    expect(sent.status).toBe(201);
    const rooms = await req.get("/chat/rooms");
    expect(rooms.body.rooms[0].unreadCount).toBe(1);
    expect(rooms.body.rooms[0].partner.name).toBe("근무자");
    const msgs = await req.get(`/chat/rooms/${roomId}/messages`);
    expect(msgs.body.messages.map((m: any) => m.body)).toEqual(["내일 뵐게요!"]);
    expect((await req.get("/chat/rooms")).body.rooms[0].unreadCount).toBe(0);
    expect((await req.get(`/chat/rooms/${roomId}/messages?after=${sent.body.message.id}`)).body.messages).toHaveLength(0);
    expect((await other.get(`/chat/rooms/${roomId}/messages`)).status).toBe(403);

    // 알림이 쌓였다
    const notes = await wrk.get("/notifications");
    const kinds = notes.body.notifications.map((n: any) => n.kind);
    expect(kinds).toContain("offer.countered");
    expect(kinds).toContain("approval.updated");
    expect(kinds).toContain("deal.selected");
    expect(kinds).toContain("deal.won");
    expect((await wrk.post("/notifications/read-all")).body.updated).toBeGreaterThan(0);
    expect((await wrk.get("/notifications?unread=true")).body.unreadCount).toBe(0);

    // 시세
    const stats = await req.get("/market/stats");
    expect(stats.body.stats.dealCount).toBe(1);
    expect(stats.body.stats.avgDealTotal).toBe(100000);
  });

  test("사장님 승인 링크: 없는 토큰·만료·교체된 토큰은 막힌다", async () => {
    const { app, now, advance } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
    const shiftId = (await req.post("/shifts", shiftBody(now()))).body.shift.id;
    const owner = client(app);

    const invalid = await owner.get("/approvals/not-a-token");
    expect(invalid.status).toBe(404);
    expect(invalid.body.error.code).toBe("APPROVAL_TOKEN_INVALID");

    // 교체(rotate)하면 이전 토큰은 끊긴다
    const first = (await req.post(`/shifts/${shiftId}/approval-link`, {})).body.link.token;
    const second = (await req.post(`/shifts/${shiftId}/approval-link`, { expiresInHours: 1 })).body.link.token;
    const revoked = await owner.get(`/approvals/${first}`);
    expect(revoked.status).toBe(410);
    expect(revoked.body.error.code).toBe("APPROVAL_TOKEN_REVOKED");
    expect((await owner.get(`/approvals/${second}`)).status).toBe(200);

    // 만료
    advance(2);
    const expired = await owner.get(`/approvals/${second}`);
    expect(expired.status).toBe(410);
    expect(expired.body.error.code).toBe("APPROVAL_TOKEN_EXPIRED");
    expect((await owner.post(`/approvals/${second}/decisions`, { approve: ["x"] })).body.error.code).toBe("APPROVAL_TOKEN_EXPIRED");

    // 끊기
    const third = (await req.post(`/shifts/${shiftId}/approval-link`, {})).body.link.token;
    await req.del(`/shifts/${shiftId}/approval-link`);
    expect((await owner.get(`/approvals/${third}`)).body.error.code).toBe("APPROVAL_TOKEN_REVOKED");
  });

  test("마감까지 지원이 없으면 유찰", async () => {
    const { app, now, advance } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
    const shiftId = (await req.post("/shifts", shiftBody(now()))).body.shift.id;
    advance(4);
    expect((await req.get(`/shifts/${shiftId}`)).body.shift.status).toBe("unsold");
  });

  test("이력서는 경력까지 통째로 바뀌고, 근무자 상세에 나온다", async () => {
    const { app } = setup();
    const wrk = client(app);
    const req = client(app);
    const me = (await wrk.post("/auth/signup", signupBody("wrk1", "worker", "근무자"))).body.user;
    await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
    const resume = {
      name: "근무자",
      fields: ["카페"],
      documents: ["보건증"],
      intro: "잘 부탁드려요",
      experiences: [
        { place: "A 카페", role: "바리스타", field: "카페", period: "2023.03 – 2025.02", duration: "2년", tasks: "음료" },
        { place: "B 마켓", role: "판매", field: "판매", period: "2024.12", duration: "1개월", tasks: "계산" },
      ],
    };
    const saved = await wrk.put("/resumes/me", resume);
    expect(saved.body.resume.summary).toBe("카페 바리스타 2년 외 1건");
    const replaced = await wrk.put("/resumes/me", { ...resume, experiences: [resume.experiences[1]] });
    expect(replaced.body.resume.experiences).toHaveLength(1);
    expect(replaced.body.resume.experiences[0].place).toBe("B 마켓");

    await wrk.put("/availability/me", { date: "2026-12-25", startHour: 10, endHour: 18, payType: "hourly", minPay: 13000, areas: ["성수동"], fields: ["카페"] });
    const list = await req.get("/workers?date=2026-12-25&region=성수&startHour=12&endHour=16");
    expect(list.body.workers.map((w: any) => w.id)).toEqual([me.id]);
    const detail = await req.get(`/workers/${me.id}`);
    expect(detail.body.worker.resume.experiences[0].place).toBe("B 마켓");
    expect(detail.body.worker.stats.completedDeals).toBe(0);
  });

  test("직접 제안을 수락하면 확정 거래와 채팅방이 생긴다", async () => {
    const { app } = setup();
    const req = client(app);
    const wrk = client(app);
    await req.post("/auth/signup", signupBody("req1", "requester", "요청자"));
    const w = (await wrk.post("/auth/signup", signupBody("wrk1", "worker", "근무자"))).body.user;
    await wrk.put("/availability/me", { date: "2026-12-25", startHour: 10, endHour: 18, payType: "hourly" });
    const body = { workerId: w.id, storeName: "카페", date: "2026-12-25", startTime: "10:00", endTime: "18:00", basePay: 90000, extraPay: 10000 };
    expect((await req.post("/offers", { ...body, endTime: "20:00" })).body.error.code).toBe("OUTSIDE_AVAILABILITY");
    const offer = await req.post("/offers", body);
    expect(offer.status).toBe(201);
    expect((await wrk.get("/offers")).body.offers).toHaveLength(1);
    const accepted = await wrk.post(`/offers/${offer.body.offer.id}/accept`);
    expect(accepted.body.offer.status).toBe("accepted");
    const deal = (await req.get(`/deals/${accepted.body.offer.dealId}`)).body.deal;
    expect(deal.status).toBe("confirmed");
    expect(deal.chatRoomId).toBeTruthy();
  });

  test("오류 응답 모양", async () => {
    const { app } = setup();
    const anon = client(app);
    const res = await anon.post("/auth/signup", { loginId: "x" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(typeof res.body.error.message).toBe("string");
    expect((await anon.get("/nope")).body.error.code).toBe("NOT_FOUND");
  });

  test("마이에서 역할을 바꾸면 그 역할의 API를 쓸 수 있다", async () => {
    const { app } = setup();
    const me = client(app);
    await me.post("/auth/signup", signupBody("switcher", "requester", "전환이"));
    expect((await me.get("/resumes/me")).status).toBe(403);
    const sw = await me.patch("/auth/me/role", { role: "worker" });
    expect(sw.status).toBe(200);
    expect(sw.body.user.role).toBe("worker");
    expect((await me.get("/auth/me")).body.user.role).toBe("worker");
    // 이력서 없이도 근무자로 바꿀 수 있다 (화면은 등록 안내를 보여 준다)
    expect((await me.get("/resumes/me")).status).toBe(404);
    expect((await me.post("/shifts", {})).status).toBe(403);
    expect((await me.patch("/auth/me/role", { role: "requester" })).body.user.role).toBe("requester");
    expect((await me.patch("/auth/me/role", { role: "owner" })).status).toBe(400);
  });
});
