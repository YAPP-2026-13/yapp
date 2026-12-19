import { describe, expect, test } from "bun:test";
import { parseRequiredMonths } from "../domain/auction/shift.service.ts";
import { client, setup, signupBody } from "./helpers.ts";

const H = 3_600_000;
const body = (now: Date, extra: Record<string, unknown> = {}) => ({
  storeName: "지도 카페",
  address: "서울 성동구 성수이로 1",
  region: "성수동",
  category: "카페",
  date: "2026-12-25",
  startTime: "10:00",
  endTime: "18:00",
  breakMinutes: 60,
  basePay: 75000,
  extraPay: 20000,
  auctionDeadline: new Date(now.getTime() + 3 * H).toISOString(),
  confirmBy: new Date(now.getTime() + 20 * H).toISOString(),
  ...extra,
});

describe("공고 좌표", () => {
  test("등록·수정·조회에 lat/lng 가 오가고, 수정은 보낸 값만 바꾼다", async () => {
    const { app, now } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("maps1", "requester", "지도"));

    const noLoc = await req.post("/shifts", body(now()));
    expect(noLoc.status).toBe(201);
    expect(noLoc.body.shift.lat).toBeNull();

    const created = await req.post("/shifts", body(now(), { lat: 37.5446, lng: 127.0557 }));
    expect(created.status).toBe(201);
    const id = created.body.shift.id as string;
    expect((await req.get(`/shifts/${id}`)).body.shift).toMatchObject({ lat: 37.5446, lng: 127.0557 });

    const patched = await req.patch(`/shifts/${id}`, { lat: 37.5404, lng: 127.0692 });
    expect(patched.status).toBe(200);
    expect(patched.body.shift.breakMinutes).toBe(60); // partial() 이 default 로 덮지 않는다
    expect((await req.get(`/shifts/${id}`)).body.shift).toMatchObject({ lat: 37.5404, lng: 127.0692 });

    expect((await req.post("/shifts", body(now(), { lat: 200, lng: 0 }))).status).toBe(400);
  });
});

describe("S02 필터 (GET /shifts)", () => {
  test("시간대·기본 급여·추가 보상·경력·긴급·거리·정렬", async () => {
    const { app, now } = setup();
    const req = client(app);
    await req.post("/auth/signup", signupBody("filt1", "requester", "필터"));
    const at = (h: number) => new Date(now().getTime() + h * H).toISOString();
    // A: 성수 10–18, 기본 9만 + 2만, 경력 6개월, 3시간 뒤 마감
    const A = await req.post("/shifts", body(now(), { storeName: "A", basePay: 90000, extraPay: 20000, requiredExperience: "카페 6개월 이상", lat: 37.5436, lng: 127.0561, auctionDeadline: at(3) }));
    // B: 건대 17–22, 기본 6만, 추가 0, 경력 무관, 12시간 뒤 마감
    const B = await req.post("/shifts", body(now(), { storeName: "B", startTime: "17:00", endTime: "22:00", breakMinutes: 30, basePay: 60000, extraPay: 0, lat: 37.541, lng: 127.0703, auctionDeadline: at(12) }));
    // C: 좌표 없음, 22–02 (자정 넘김), 기본 5만 + 1만, 경력 1년, 5시간 뒤 마감
    const C = await req.post("/shifts", body(now(), { storeName: "C", startTime: "22:00", endTime: "02:00", breakMinutes: 0, basePay: 50000, extraPay: 10000, requiredExperience: "1년 이상", auctionDeadline: at(5) }));
    for (const r of [A, B, C]) expect(r.status).toBe(201);
    expect(A.body.shift.requiredMonths).toBe(6);
    expect(B.body.shift.requiredMonths).toBeNull();
    expect(C.body.shift.requiredMonths).toBe(12);

    const names = async (q: string) => ((await req.get(`/shifts?${q}`)).body.shifts as { storeName: string }[]).map((s) => s.storeName);
    const set = async (q: string) => (await names(q)).sort();

    expect(await set("startHour=6&endHour=12")).toEqual(["A"]);
    expect(await set("startHour=19&endHour=24")).toEqual(["B", "C"]);
    // 자정 넘김: C(22–02)의 새벽 부분, 자정 넘김 창
    expect(await set("startHour=0&endHour=1")).toEqual(["C"]);
    expect(await set("startHour=1&endHour=3")).toEqual(["C"]);
    expect(await set("startHour=2&endHour=6")).toEqual([]);
    expect(await set("startHour=23&endHour=1")).toEqual(["C"]);
    expect(await set("startHour=21&endHour=11")).toEqual(["A", "B", "C"]);
    expect(await set("startHour=22&endHour=10")).toEqual(["C"]);
    expect(await set("minBase=55000&maxBase=80000")).toEqual(["B"]);
    expect(await set("hasExtra=true")).toEqual(["A", "C"]);
    expect(await set("minExtra=15000")).toEqual(["A"]);
    expect(await set("career=0")).toEqual(["B"]);
    expect(await set("career=6")).toEqual(["A", "B"]);
    expect(await set("career=12")).toEqual(["A", "B", "C"]);
    expect(await set("urgentHours=4")).toEqual(["A"]);
    expect(await set("near=37.5446,127.0557&radiusKm=1")).toEqual(["A"]);
    expect(await names("near=37.5446,127.0557&sort=distance")).toEqual(["A", "B", "C"]); // 좌표 없는 공고는 맨 뒤
    expect(await names("sort=hourly")).toEqual(["A", "C", "B"]); // 11만/7h > 6만/4h > 6만/4.5h
    expect(await set("category=카페&startHour=12&endHour=20&hasExtra=true&urgentHours=6")).toEqual(["A"]);
    expect((await req.get("/shifts?near=nope")).status).toBe(400);
  });

  test("경력 글에서 개월 수 뽑기", () => {
    expect(parseRequiredMonths("카페 6개월 이상")).toBe(6);
    expect(parseRequiredMonths("1년 6개월")).toBe(18);
    expect(parseRequiredMonths("경력 무관")).toBeNull();
    expect(parseRequiredMonths(null)).toBeNull();
  });
});
