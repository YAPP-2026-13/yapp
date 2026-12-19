import { describe, expect, test } from "bun:test";
import { seed } from "../db/seed.ts";
import { client, setup, signupBody } from "./helpers.ts";

const H = 3_600_000;
const shiftBody = (now: Date, extra: Record<string, unknown> = {}) => ({
  storeName: "테스트 카페",
  address: "서울 성동구 테스트로 1",
  region: "성수동",
  category: "카페",
  date: "2026-12-25",
  startTime: "10:00",
  endTime: "18:00",
  breakMinutes: 60,
  basePay: 75000,
  extraPay: 20000,
  auctionDeadline: new Date(now.getTime() + 30 * H).toISOString(),
  confirmBy: new Date(now.getTime() + 40 * H).toISOString(),
  ...extra,
});

const avail = (extra: Record<string, unknown> = {}) => ({ date: "2026-12-25", startHour: 10, endHour: 18, payType: "hourly", minPay: 12000, ...extra });

describe("M01 분야·지역별 시세", () => {
  test("분야·지역으로 묶고, 지난 24시간 대비 변화율을 낸다", async () => {
    const { app, now, advance } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("mk1", "requester", "시세"));
    await req.post("/shifts", shiftBody(now(), { basePay: 75000, extraPay: 20000 })); // 카페 95,000 (이전 창)
    await req.post("/shifts", shiftBody(now(), { category: "음식점", region: "화양동", basePay: 75000, extraPay: 5000 }));
    advance(25);
    await req.post("/shifts", shiftBody(now(), { basePay: 85000, extraPay: 20000 })); // 카페 105,000 (최근 창)

    const stats = (await req.get("/market/stats")).body.stats;
    const cafe = stats.byCategory.find((r: any) => r.key === "카페");
    expect(cafe).toEqual({ key: "카페", avgTotal: 100000, count: 2, changePercent: 10.5 });
    expect(stats.byCategory[0].key).toBe("카페"); // 건수 많은 순
    expect(stats.byCategory.find((r: any) => r.key === "음식점").changePercent).toBeNull();
    expect(stats.byRegion.map((r: any) => r.key).sort()).toEqual(["성수동", "화양동"]);
  });

  test("그 전 24시간이 비면 최근 창 이전 전체 평균과 비교한다", async () => {
    const { app, now, advance } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("mk2", "requester", "시세"));
    await req.post("/shifts", shiftBody(now(), { basePay: 75000, extraPay: 20000, auctionDeadline: new Date(now().getTime() + 80 * H).toISOString(), confirmBy: new Date(now().getTime() + 90 * H).toISOString() })); // 카페 95,000 (60시간 전)
    advance(60);
    await req.post("/shifts", shiftBody(now(), { basePay: 85000, extraPay: 20000 })); // 카페 105,000 (최근 창)
    await req.post("/shifts", shiftBody(now(), { category: "음식점", basePay: 80000, extraPay: 0 })); // 이전 표본 없음

    const stats = (await req.get("/market/stats")).body.stats;
    expect(stats.byCategory.find((r: any) => r.key === "카페").changePercent).toBe(10.5);
    expect(stats.byCategory.find((r: any) => r.key === "음식점").changePercent).toBeNull();
  });
});

describe("직접 제안 취소", () => {
  test("요청자는 보낸 제안을 보고 취소할 수 있고, 근무자에게 알림이 간다", async () => {
    const { app } = setup();
    const req = client(app);
    const wrk = client(app);
    await req.post("/auth/signup", signupBody("oc1", "requester", "요청자"));
    const w = (await wrk.post("/auth/signup", signupBody("oc2", "worker", "근무자"))).body.user;
    await wrk.put("/availability/me", avail());
    const offer = (await req.post("/offers", { workerId: w.id, storeName: "카페", date: "2026-12-25", startTime: "10:00", endTime: "18:00", basePay: 90000, extraPay: 10000 })).body.offer;

    const sent = (await req.get("/offers")).body.offers;
    expect(sent.map((o: any) => [o.id, o.status])).toEqual([[offer.id, "pending"]]);
    expect((await wrk.post(`/offers/${offer.id}/cancel`)).status).toBe(403);

    const canceled = await req.post(`/offers/${offer.id}/cancel`);
    expect(canceled.body.offer.status).toBe("canceled");
    expect((await req.post(`/offers/${offer.id}/cancel`)).status).toBe(409);
    expect((await wrk.get("/offers")).body.offers[0].status).toBe("canceled");
    const notis = (await wrk.get("/notifications")).body.notifications;
    expect(notis.some((n: any) => n.kind === "offer.canceled")).toBe(true);
  });
});

describe("역할을 바꾼 뒤 받은 제안", () => {
  test("요청자로 바꿔도 받은 제안이 보이고 수락할 수 있다. 다른 사람은 못 한다", async () => {
    const { app } = setup();
    const req = client(app);
    const wrk = client(app);
    const other = client(app);
    await req.post("/auth/signup", signupBody("rs1", "requester", "요청자"));
    const w = (await wrk.post("/auth/signup", signupBody("rs2", "worker", "근무자"))).body.user;
    await other.post("/auth/signup", signupBody("rs3", "worker", "남"));
    await wrk.put("/availability/me", avail());
    const mk = () => req.post("/offers", { workerId: w.id, storeName: "카페", date: "2026-12-25", startTime: "10:00", endTime: "18:00", basePay: 90000, extraPay: 10000 });
    const o1 = (await mk()).body.offer;
    const o2 = (await mk()).body.offer;

    expect((await wrk.patch("/auth/me/role", { role: "requester" })).status).toBe(200);
    const mine = (await wrk.get("/offers")).body.offers;
    expect(mine.map((o: any) => o.id).sort()).toEqual([o1.id, o2.id].sort());
    expect(mine.every((o: any) => o.workerId === w.id)).toBe(true);

    expect((await other.post(`/offers/${o1.id}/accept`)).status).toBe(403);
    expect((await req.post(`/offers/${o1.id}/accept`)).status).toBe(403);
    const accepted = await wrk.post(`/offers/${o1.id}/accept`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.offer.status).toBe("accepted");
    expect(accepted.body.offer.dealId).toBeTruthy();
    const rejected = await wrk.post(`/offers/${o2.id}/reject`);
    expect(rejected.body.offer.status).toBe("rejected");
  });
});

describe("근무 가능 인력 목록", () => {
  test("정렬·긴급·페이지, 역할을 바꿔도 보이고 나 자신은 빠진다", async () => {
    const { app, advance } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("wl0", "requester", "요청자"));
    const a = client(app);
    const b = client(app);
    const c = client(app);
    const ida = (await a.post("/auth/signup", signupBody("wla", "worker", "에이"))).body.user.id;
    const idb = (await b.post("/auth/signup", signupBody("wlb", "worker", "비"))).body.user.id;
    const idc = (await c.post("/auth/signup", signupBody("wlc", "worker", "씨"))).body.user.id;
    await a.put("/availability/me", avail({ minPay: 15000 }));
    advance(0.1);
    await b.put("/availability/me", avail({ minPay: 11000, arrivalMinutes: 30 }));
    advance(0.1);
    await c.put("/availability/me", avail({ payType: "total", minPay: 100000, minHours: 8 })); // 시급 12,500 환산

    const ids = (r: any) => r.body.workers.map((w: any) => w.id);
    const pay = await req.get("/workers?sort=pay");
    expect(ids(pay)).toEqual([idb, idc, ida]);
    expect(pay.body.total).toBe(3);
    expect(ids(await req.get("/workers?urgent=1"))).toEqual([idb]);
    const page2 = await req.get("/workers?sort=pay&limit=2&page=2");
    expect(ids(page2)).toEqual([ida]);
    expect(page2.body.total).toBe(3);
    expect(ids(await req.get("/workers?sort=recent"))).toEqual([idc, idb, ida]);

    // 에이가 요청자로 바꿔도 다른 요청자에게 보이고, 상세·제안도 된다. 본인 목록에서는 빠진다.
    expect((await a.patch("/auth/me/role", { role: "requester" })).body.user.role).toBe("requester");
    expect(ids(await req.get("/workers?sort=pay"))).toContain(ida);
    expect((await req.get(`/workers/${ida}`)).status).toBe(200);
    const offer = await req.post("/offers", { workerId: ida, storeName: "카페", date: "2026-12-25", startTime: "10:00", endTime: "18:00", basePay: 90000 });
    expect(offer.status).toBe(201);
    expect(ids(await a.get("/workers"))).not.toContain(ida);
  });

  test("평점·완료 거래순", async () => {
    const { container, app } = setup();
    await seed(container.db, new Date("2026-12-19T10:00:00Z"));
    const req = client(app);
    await req.post("/auth/login", { loginId: "requester", password: "demo1234" });
    const list = (await req.get("/workers?sort=rating")).body.workers;
    const trusts = list.map((w: any) => w.trust ?? 0);
    expect(trusts).toEqual([...trusts].sort((x: number, y: number) => y - x));
  });
});

describe("채팅 메시지 커서", () => {
  test("최신 N개, before 로 더 앞, after 는 그대로", async () => {
    const { container, app } = setup();
    await seed(container.db, new Date("2026-12-19T10:00:00Z"));
    const req = client(app);
    await req.post("/auth/login", { loginId: "requester", password: "demo1234" });
    const all = (await req.get("/chat/rooms/c1/messages")).body;
    expect(all.messages).toHaveLength(5);
    expect(all.hasMore).toBe(false);
    const ids = all.messages.map((m: any) => m.id);

    const latest = (await req.get("/chat/rooms/c1/messages?limit=2")).body;
    expect(latest.messages.map((m: any) => m.id)).toEqual(ids.slice(-2));
    expect(latest.hasMore).toBe(true);
    const older = (await req.get(`/chat/rooms/c1/messages?limit=2&before=${ids.at(-2)}`)).body;
    expect(older.messages.map((m: any) => m.id)).toEqual(ids.slice(-4, -2));
    const first = (await req.get(`/chat/rooms/c1/messages?limit=2&before=${ids[1]}`)).body;
    expect(first.messages.map((m: any) => m.id)).toEqual([ids[0]]);
    expect(first.hasMore).toBe(false);
    expect((await req.get(`/chat/rooms/c1/messages?after=${ids[2]}`)).body.messages.map((m: any) => m.id)).toEqual(ids.slice(3));
  });
});

describe("채팅방·거래 화면 정보", () => {
  test("방에 기본 급여·추가 보상과 내 역할, 거래에 지역·업무·휴게·승인 시각", async () => {
    const { container, app } = setup();
    await seed(container.db, new Date("2026-12-19T10:00:00Z"));
    const req = client(app);
    const wrk = client(app);
    await req.post("/auth/login", { loginId: "requester", password: "demo1234" });
    await wrk.post("/auth/login", { loginId: "worker", password: "demo1234" });

    const room = (await req.get("/chat/rooms/c1")).body.room;
    expect(room.deal).toMatchObject({ id: "d1", shiftId: "r4", bidId: "b10", basePay: 45000, extraPay: 15000, totalPay: 60000, storeName: "카페 소복 성수점" });
    expect(room.myRole).toBe("requester");
    expect((await wrk.get("/chat/rooms/c1")).body.room.myRole).toBe("worker");

    const d1 = (await req.get("/deals/d1")).body.deal;
    expect(d1).toMatchObject({ region: "성수동", tasks: "마감, 정산", breakMinutes: 0 });
    expect(d1.approvedAt).toBeTruthy();
    const d2 = (await wrk.get("/deals/d2")).body.deal;
    expect(d2).toMatchObject({ region: null, tasks: "굿즈 판매", breakMinutes: 0, approvedAt: null });
  });

  test("사장님이 승인하면 approvedAt 이 생기고, 조건이 바뀌면 지워진다", async () => {
    const { container, app } = setup();
    await seed(container.db, new Date("2026-12-19T10:00:00Z"));
    const owner = client(app);
    const res = await owner.post("/approvals/own-r1/decisions", { approve: ["b1"], reject: [] });
    expect(res.status).toBe(200);
    expect(container.domain.bids.approvedAt("b1")).toBeTruthy();
    container.domain.bids.resetApprovals("r1");
    expect(container.domain.bids.approvedAt("b1")).toBeNull();
  });
});
