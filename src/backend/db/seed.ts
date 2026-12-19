// 시연용 데이터. 프론트 목업(src/frontend/mocks, pages/*)의 이름·ID를 그대로 쓴다.
// 실행: bun run seed (기존 data/app.db 내용을 지우고 다시 채움)
import type { Database } from "bun:sqlite";
import { addHours, iso } from "../common/clock.ts";
import { DEFAULT_DB_PATH, openDb } from "./connection.ts";

export const DEMO_PASSWORD = "demo1234";

type U = { id: string; loginId: string; name: string; role: "requester" | "worker"; character: string; trust: number | null; age: number; birthDate: string; phone: string };

const USERS: U[] = [
  { id: "u1", loginId: "requester", name: "이지민", role: "requester", character: "santa", trust: 4.8, age: 27, birthDate: "1999-03-14", phone: "010-1111-0001" },
  { id: "u2", loginId: "requester2", name: "윤하늘", role: "requester", character: "snowman", trust: 4.6, age: 34, birthDate: "1992-07-02", phone: "010-1111-0002" },
  { id: "w5", loginId: "worker", name: "김하린", role: "worker", character: "reindeer", trust: 4.8, age: 24, birthDate: "2002-05-21", phone: "010-2222-0005" },
  { id: "w1", loginId: "worker2", name: "정우진", role: "worker", character: "elf", trust: 4.7, age: 25, birthDate: "2001-11-08", phone: "010-2222-0001" },
  { id: "w2", loginId: "worker3", name: "한유나", role: "worker", character: "santa", trust: 4.5, age: 23, birthDate: "2003-01-30", phone: "010-2222-0002" },
  { id: "w3", loginId: "worker4", name: "윤재희", role: "worker", character: "penguin", trust: 4.4, age: 26, birthDate: "2000-09-12", phone: "010-2222-0003" },
  { id: "w4", loginId: "worker5", name: "오태민", role: "worker", character: "gingerman", trust: 4.6, age: 28, birthDate: "1998-12-25", phone: "010-2222-0004" },
  { id: "w6", loginId: "worker6", name: "박도윤", role: "worker", character: "snowman", trust: 4.9, age: 22, birthDate: "2004-04-04", phone: "010-2222-0006" },
  { id: "w7", loginId: "worker7", name: "최서연", role: "worker", character: "penguin", trust: null, age: 20, birthDate: "2006-02-17", phone: "010-2222-0007" },
];

type Exp = { place: string; role: string; field: string; period: string; duration: string; tasks: string };
const RESUMES: { userId: string; name: string; fields: string[]; documents: string[]; intro: string | null; experiences: Exp[] }[] = [
  {
    userId: "w5",
    name: "김하린",
    fields: ["카페", "판매"],
    documents: ["보건증", "바리스타 자격증"],
    intro: "크리스마스에도 웃으면서 일할 수 있어요. 바쁜 매장 경험이 많아요!",
    experiences: [
      { place: "카페 소복 성수점", role: "바리스타", field: "카페", period: "2023.03 – 2025.02", duration: "2년", tasks: "에스프레소 추출·라떼아트, 오픈/마감 정산, 신메뉴 시음 응대" },
      { place: "윈터마켓 팝업스토어", role: "판매 스태프", field: "판매", period: "2024.12", duration: "1개월", tasks: "시즌 굿즈 진열·재고 관리, 포스 계산, 주말 피크 300명 응대" },
      { place: "파스타공방 건대점", role: "홀 서빙", field: "음식점", period: "2022.07 – 2022.12", duration: "6개월", tasks: "주문·서빙, 테이블 정리, 예약 손님 안내" },
    ],
  },
  {
    userId: "w1",
    name: "정우진",
    fields: ["카페", "판매"],
    documents: ["보건증"],
    intro: "호출 후 30분 안에 도착할 수 있어요.",
    experiences: [
      { place: "성수 로스터리", role: "바리스타", field: "카페", period: "2024.01 – 2024.12", duration: "1년", tasks: "음료 제조, 포스 계산" },
      { place: "건대 소품샵", role: "판매 스태프", field: "판매", period: "2023.06 – 2023.11", duration: "6개월", tasks: "진열, 계산, 재고 정리" },
    ],
  },
  {
    userId: "w6",
    name: "박도윤",
    fields: ["음식점"],
    documents: ["보건증"],
    intro: null,
    experiences: [{ place: "화양동 국밥집", role: "주방 보조", field: "음식점", period: "2024.01 – 2024.12", duration: "1년", tasks: "식자재 손질, 설거지, 마감 청소" }],
  },
  {
    userId: "w7",
    name: "최서연",
    fields: ["카페"],
    documents: [],
    intro: "처음이지만 열심히 할게요!",
    experiences: [{ place: "동네 카페", role: "아르바이트", field: "카페", period: "2025.09 – 2025.11", duration: "3개월", tasks: "음료 제조 보조, 설거지" }],
  },
  { userId: "w2", name: "한유나", fields: ["음식점"], documents: ["보건증"], intro: null, experiences: [{ place: "건대 파스타집", role: "홀 서빙", field: "음식점", period: "2024.03 – 2025.03", duration: "1년", tasks: "주문·서빙" }] },
  { userId: "w3", name: "윤재희", fields: ["행사"], documents: [], intro: null, experiences: [{ place: "성수 팝업 행사", role: "행사 스태프", field: "행사", period: "2025.05", duration: "1개월", tasks: "입장 안내, 굿즈 판매" }] },
  { userId: "w4", name: "오태민", fields: ["카페"], documents: ["바리스타 자격증"], intro: null, experiences: [{ place: "화양동 카페", role: "바리스타", field: "카페", period: "2023.01 – 2024.06", duration: "1년 6개월", tasks: "음료 제조, 마감" }] },
];

const AVAIL = [
  { userId: "w1", start: 10, end: 20, minHours: 4, areas: ["성수동", "건대입구"], km: 3, fields: ["카페", "판매"], payType: "hourly", minPay: 13000, workType: "any", arrival: 30 },
  { userId: "w2", start: 12, end: 18, minHours: 4, areas: ["건대입구"], km: 5, fields: ["음식점"], payType: "total", minPay: 90000, workType: "standby", arrival: null },
  { userId: "w3", start: 0, end: 24, minHours: null, areas: ["성수동"], km: 1, fields: ["행사"], payType: "hourly", minPay: 12000, workType: "normal", arrival: null },
  { userId: "w4", start: 17, end: 22, minHours: 2, areas: ["화양동"], km: 3, fields: ["카페"], payType: "hourly", minPay: 14000, workType: "any", arrival: 15 },
  { userId: "w5", start: 10, end: 18, minHours: 4, areas: ["성수동"], km: 3, fields: ["카페", "판매"], payType: "hourly", minPay: 13000, workType: "any", arrival: 30 },
] as const;

const TABLES = [
  "notifications", "chat_reads", "chat_messages", "chat_rooms", "deals", "offers", "approval_links", "bid_offers", "bids",
  "shifts", "availabilities", "resume_experiences", "resumes", "sessions", "users",
];

/** 기존 데이터를 지우고 시연 데이터로 채운다. 협상 마감 시각은 지금 기준(3·5·12시간 뒤). */
export async function seed(db: Database, now: Date = new Date()): Promise<void> {
  const hash = await Bun.password.hash(DEMO_PASSWORD);
  const at = (h: number) => iso(addHours(now, h));
  const t0 = at(-6);

  db.transaction(() => {
    for (const t of TABLES) db.run(`DELETE FROM ${t}`);
    db.run("DELETE FROM sqlite_sequence");

    const insUser = db.query(
      `INSERT INTO users (id, login_id, password_hash, name, age, birth_date, phone, role, character, trust, created_at)
       VALUES ($id, $loginId, $hash, $name, $age, $birthDate, $phone, $role, $character, $trust, $at)`,
    );
    for (const u of USERS) insUser.run({ ...u, hash, at: t0 });

    for (const r of RESUMES) {
      db.query(
        `INSERT INTO resumes (user_id, name, fields, documents, intro, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)`,
      ).run(r.userId, r.name, JSON.stringify(r.fields), JSON.stringify(r.documents), r.intro, t0);
      r.experiences.forEach((e, i) =>
        db.query(
          `INSERT INTO resume_experiences (user_id, sort_order, place, role, field, period, duration, tasks)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
        ).run(r.userId, i, e.place, e.role, e.field, e.period, e.duration, e.tasks),
      );
    }

    for (const a of AVAIL) {
      db.query(
        `INSERT INTO availabilities (user_id, work_date, start_hour, end_hour, min_hours, areas, distance_km, fields,
           pay_type, min_pay, work_type, arrival_minutes, is_public, updated_at)
         VALUES (?1, '2026-12-25', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 1, ?12)`,
      ).run(a.userId, a.start, a.end, a.minHours, JSON.stringify(a.areas), a.km, JSON.stringify(a.fields), a.payType, a.minPay, a.workType, a.arrival, t0);
    }

    // ── 대타 협상 ──
    const insShift = db.query(
      `INSERT INTO shifts (id, requester_id, store_name, address, region, category, work_date, start_time, end_time,
         break_minutes, tasks, required_experience, required_months, base_pay, extra_pay, max_extra, negotiable, auction_deadline,
         confirm_by, early_confirm, notes, lat, lng, status, created_at, updated_at)
       VALUES ($id, $requesterId, $store, $address, $region, $category, $date, $start, $end, $break, $tasks, $req, $reqMonths,
         $base, $extra, $max, $negotiable, $deadline, $confirmBy, $early, $notes, $lat, $lng, $status, $at, $at)`,
    );
    const shift = (s: Record<string, string | number | null>) =>
      insShift.run({ req: null, reqMonths: null, max: null, notes: null, lat: null, lng: null, negotiable: 1, early: 1, status: "open", date: "2026-12-25", at: t0, ...s });
    shift({ id: "r1", requesterId: "u1", store: "카페 소복 성수점", address: "서울 성동구 성수이로 00", region: "성수동", lat: 37.5436, lng: 127.0561, category: "카페", start: "10:00", end: "18:00", break: 60, tasks: "음료 제조, 포스 계산, 마감 청소", req: "카페 6개월 이상", reqMonths: 6, base: 75000, extra: 20000, max: 35000, deadline: at(3), confirmBy: at(13), notes: "검정 상의, 앞치마는 매장에 있어요" });
    shift({ id: "r2", requesterId: "u2", store: "파스타공방 건대점", address: "서울 광진구 아차산로 00", region: "화양동", lat: 37.541, lng: 127.0703, category: "음식점", start: "17:00", end: "22:00", break: 30, tasks: "홀 서빙, 테이블 정리", base: 52000, extra: 35000, max: 45000, deadline: at(5), confirmBy: at(15) });
    shift({ id: "r3", requesterId: "u2", store: "윈터마켓 팝업스토어", address: "서울 성동구 연무장길 00", region: "성수동", lat: 37.5427, lng: 127.0525, category: "판매", start: "12:00", end: "20:00", break: 60, tasks: "굿즈 판매, 포스 계산", base: 80000, extra: 10000, negotiable: 0, deadline: at(12), confirmBy: at(20) });
    // 이미 낙찰된 지난 거래 (채팅방 c1)
    shift({ id: "r4", requesterId: "u1", store: "카페 소복 성수점", address: "서울 성동구 성수이로 00", region: "성수동", lat: 37.5436, lng: 127.0561, category: "카페", date: "2026-12-24", start: "18:00", end: "22:00", break: 0, tasks: "마감, 정산", base: 45000, extra: 15000, deadline: at(-3), confirmBy: at(-1), status: "won" });

    // ── 지원과 협상 ──
    const insBid = db.query(
      `INSERT INTO bids (id, shift_id, worker_id, message, amount, agreed_amount, owner_approval, status, created_at, updated_at)
       VALUES ($id, $shiftId, $workerId, $message, $amount, $agreed, $approval, $status, $at, $at)`,
    );
    const insOffer = db.query(
      `INSERT INTO bid_offers (bid_id, from_role, amount, reason, status, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
    );
    const bid = (b: Record<string, string | number | null>) =>
      insBid.run({ message: null, agreed: null, approval: "pending", status: "active", at: at(-4), ...b });

    // r1: 김하린(b1) 협상 중 — S08 내역 그대로, 지금은 요청자 차례
    bid({ id: "b1", shiftId: "r1", workerId: "w5", message: "카페 마감 경력 2년이에요.", amount: 28000 });
    insOffer.run("b1", "worker", 30000, "카페 마감 경력 2년이에요.", "superseded", at(-4));
    insOffer.run("b1", "requester", 25000, "마감 청소까지 부탁드려요.", "superseded", at(-3.5));
    insOffer.run("b1", "worker", 28000, "오픈 준비도 같이 할게요.", "pending", at(-3));
    bid({ id: "b2", shiftId: "r1", workerId: "w6", amount: 25000, agreed: 25000, approval: "approved" });
    insOffer.run("b2", "worker", 25000, null, "accepted", at(-4));
    bid({ id: "b3", shiftId: "r1", workerId: "w7", amount: 35000 });
    insOffer.run("b3", "worker", 35000, null, "pending", at(-2));
    bid({ id: "b4", shiftId: "r1", workerId: "w1", amount: 22000 });
    insOffer.run("b4", "worker", 22000, null, "pending", at(-5));
    // r2: 김하린 지원(승인 대기), 한유나
    bid({ id: "b5", shiftId: "r2", workerId: "w5", amount: 35000, agreed: 35000 });
    insOffer.run("b5", "worker", 35000, null, "accepted", at(-2));
    bid({ id: "b6", shiftId: "r2", workerId: "w2", amount: 40000 });
    insOffer.run("b6", "worker", 40000, "주말 피크 경험 많아요.", "pending", at(-1));
    // r3: 협상 불가 공고
    for (const [id, w] of [["b7", "w1"], ["b8", "w4"], ["b9", "w3"]] as const) {
      bid({ id, shiftId: "r3", workerId: w, amount: 10000, agreed: 10000 });
      insOffer.run(id, "worker", 10000, null, "accepted", at(-1));
    }
    // r4: 낙찰
    bid({ id: "b10", shiftId: "r4", workerId: "w5", amount: 15000, agreed: 15000, approval: "approved", status: "won" });
    insOffer.run("b10", "worker", 15000, null, "accepted", at(-5));

    // 사장님 승인 링크 (S10 /approve/own-r1)
    db.query("INSERT INTO approval_links (token, shift_id, created_at, expires_at) VALUES ('own-r1', 'r1', ?1, ?2)").run(at(-3), at(13));

    // ── 거래·직접 제안 ──
    const insDeal = db.query(
      `INSERT INTO deals (id, source, shift_id, bid_id, offer_id, requester_id, worker_id, store_name, work_date, start_time,
         end_time, base_pay, extra_pay, status, requester_agreed_at, worker_agreed_at, confirmed_at, created_at, updated_at,
         deposit_amount, deposit_status)
       VALUES ($id, $source, $shiftId, $bidId, $offerId, $requesterId, $workerId, $store, $date, $start, $end, $base, $extra,
         'confirmed', $at, $at, $at, $at, $at, CAST($base / 200 AS INTEGER) * 100, 'held')`,
    );
    // 확정 거래는 노쇼 보증금(기본 급여의 절반, 100원 단위 버림)을 예치한 상태(held)로 시작한다.
    insDeal.run({ id: "d1", source: "auction", shiftId: "r4", bidId: "b10", offerId: null, requesterId: "u1", workerId: "w5", store: "카페 소복 성수점", date: "2026-12-24", start: "18:00", end: "22:00", base: 45000, extra: 15000, at: at(-2) });

    const insOfr = db.query(
      `INSERT INTO offers (id, requester_id, worker_id, shift_id, store_name, work_date, start_time, end_time, tasks, base_pay,
         extra_pay, message, status, created_at, updated_at)
       VALUES ($id, $requesterId, $workerId, NULL, $store, $date, $start, $end, $tasks, $base, $extra, $message, $status, $at, $at)`,
    );
    insOfr.run({ id: "o1", requesterId: "u2", workerId: "w5", store: "윈터마켓 팝업스토어", date: "2026-12-26", start: "12:00", end: "18:00", tasks: "굿즈 판매", base: 70000, extra: 10000, message: "작년 윈터마켓 경험 보고 연락드려요.", status: "accepted", at: at(-5) });
    insDeal.run({ id: "d2", source: "offer", shiftId: null, bidId: null, offerId: "o1", requesterId: "u2", workerId: "w5", store: "윈터마켓 팝업스토어", date: "2026-12-26", start: "12:00", end: "18:00", base: 70000, extra: 10000, at: at(-1.5) });
    insOfr.run({ id: "o2", requesterId: "u2", workerId: "w5", store: "하루오븐 베이커리", date: "2026-12-25", start: "08:00", end: "12:00", tasks: "빵 포장, 계산", base: 45000, extra: 15000, message: "아침 근무 가능하실까요?", status: "pending", at: at(-0.5) });
    insOfr.run({ id: "o3", requesterId: "u1", workerId: "w1", store: "카페 소복 성수점", date: "2026-12-25", start: "10:00", end: "18:00", tasks: "음료 제조, 포스", base: 75000, extra: 20000, message: null, status: "pending", at: at(-0.3) });

    // ── 채팅 (C01·C02) ──
    db.query("INSERT INTO chat_rooms (id, deal_id, user1_id, user2_id, created_at) VALUES ('c1', 'd1', 'u1', 'w5', ?1)").run(at(-2));
    db.query("INSERT INTO chat_rooms (id, deal_id, user1_id, user2_id, created_at) VALUES ('c2', 'd2', 'u2', 'w5', ?1)").run(at(-1.5));
    const msg = db.query("INSERT INTO chat_messages (room_id, sender_id, body, created_at) VALUES (?1, ?2, ?3, ?4)");
    const c1: [string, string][] = [
      ["w5", "안녕하세요! 내일 대타 맡은\n김하린이에요."],
      ["u1", "감사해요! 오픈 30분 전인\n9시 30분까지 와주시면 돼요."],
      ["w5", "복장은 검정 상의면 될까요?"],
      ["u1", "네, 앞치마는 매장에 있어요.\n매니저님께도 말해둘게요."],
      ["w5", "오픈 30분 전에 도착할게요!"],
    ];
    c1.forEach(([s, b], i) => msg.run("c1", s, b, at(-1 + i * 0.02)));
    msg.run("c2", "w5", "제안 수락했어요! 잘 부탁드려요.", at(-1.4));
    msg.run("c2", "u2", "유니폼은 현장에서 드릴게요.", at(-1.3));
    // 요청자는 c1을 다 읽음, 김하린은 c2 마지막 메시지 안 읽음
    db.run("INSERT INTO chat_reads (room_id, user_id, last_read_message_id) VALUES ('c1', 'u1', 5), ('c1', 'w5', 5), ('c2', 'w5', 6), ('c2', 'u2', 7)");

    // ── 알림 (S13) ──
    const noti = db.query("INSERT INTO notifications (user_id, kind, text, link, ref_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)");
    noti.run("u1", "bid.created", "카페 소복 성수점에 새 지원자가 있어요.", "/shifts/r1/applicants", "b3", at(-2));
    noti.run("u1", "offer.countered", "카페 소복 성수점 대타에 새 보상 제안(28,000원)이 왔어요.", "/applicants/b1", "b1", at(-3));
    noti.run("w5", "offer.received", "윤하늘 님이 하루오븐 베이커리 근무를 제안했어요.", "/deals", "o2", at(-0.5));
    noti.run("w5", "offer.countered", "카페 소복 성수점 대타에 새 보상 제안(25,000원)이 왔어요.", "/bids/b1/negotiate", "b1", at(-3.5));
    noti.run("w5", "deal.won", "카페 소복 성수점 대타 거래가 확정됐어요. 채팅으로 인사해 보세요.", "/chat/c1", "d1", at(-2));

    // ── M01 시세 표 (분야·지역별, 지난 24시간 대비) + 승인 시각 ──
    db.run("UPDATE bids SET approved_at = updated_at WHERE owner_approval = 'approved'");
    const past = [
      { id: "h1", workerId: "w1", store: "모카하우스 성수", region: "성수동", category: "카페", base: 70000, extra: 18000 },
      { id: "h2", workerId: "w2", store: "건대 국밥집", region: "화양동", category: "음식점", base: 60000, extra: 20000 },
      { id: "h3", workerId: "w3", store: "성수 굿즈샵", region: "성수동", category: "판매", base: 72000, extra: 12000 },
      { id: "h4", workerId: "w4", store: "연말 플리마켓", region: "성수동", category: "행사", base: 80000, extra: 15000 },
      { id: "h5", workerId: "w1", store: "홍대 브런치카페", region: "서교동", category: "카페", base: 68000, extra: 22000 },
    ];
    for (const p of past) {
      shift({ id: p.id, requesterId: "u2", store: p.store, address: "서울", region: p.region, category: p.category, date: "2026-12-23", start: "10:00", end: "17:00", break: 60, tasks: null, base: p.base, extra: p.extra, deadline: at(-34), confirmBy: at(-30), status: "won", at: at(-40) });
      bid({ id: `b-${p.id}`, shiftId: p.id, workerId: p.workerId, amount: p.extra, agreed: p.extra, approval: "approved", status: "won", at: at(-36) });
      insDeal.run({ id: `d-${p.id}`, source: "auction", shiftId: p.id, bidId: `b-${p.id}`, offerId: null, requesterId: "u2", workerId: p.workerId, store: p.store, date: "2026-12-23", start: "10:00", end: "17:00", base: p.base, extra: p.extra, at: at(-30) });
    }
    // 지난 거래는 끝난 상태: 근무 완료 → 보증금 환불. h5는 정우진(w1) 노쇼 → 환불 + 노쇼 1회·신뢰도 0.5 내림 (S07·S14 "노쇼 1회")
    db.query("UPDATE deals SET outcome = 'completed', completed_at = ?1, deposit_status = 'refunded' WHERE id LIKE 'd-h%' AND id != 'd-h5'").run(at(-20));
    db.query("UPDATE deals SET outcome = 'no_show', no_show_at = ?1, deposit_status = 'refunded' WHERE id = 'd-h5'").run(at(-20));
    db.run("UPDATE users SET no_show_count = 1, trust = ROUND(trust - 0.5, 1) WHERE id = 'w1'");
  })();
}

if (import.meta.main) {
  const db = openDb();
  await seed(db);
  console.log(`시드 완료 → ${DEFAULT_DB_PATH}`);
  console.log(`  요청자: requester / ${DEMO_PASSWORD} (이지민), requester2 / ${DEMO_PASSWORD} (윤하늘)`);
  console.log(`  근무자: worker / ${DEMO_PASSWORD} (김하린), worker2~7 / ${DEMO_PASSWORD}`);
  console.log(`  사장님 승인 링크: /approve/own-r1`);
  db.close();
}
