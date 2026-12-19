import type { Database } from "bun:sqlite";
import type { ListShiftsQuery, Shift, ShiftStatus } from "./auction.schema.ts";

type ShiftRow = {
  id: string;
  requester_id: string;
  store_name: string;
  address: string;
  region: string;
  category: string;
  work_date: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  tasks: string | null;
  required_experience: string | null;
  required_months: number | null;
  base_pay: number;
  extra_pay: number;
  max_extra: number | null;
  negotiable: number;
  auction_deadline: string;
  confirm_by: string;
  early_confirm: number;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  status: ShiftStatus;
  applicant_count: number;
  created_at: string;
  updated_at: string;
};

const toShift = (r: ShiftRow): Shift => ({
  id: r.id,
  requesterId: r.requester_id,
  storeName: r.store_name,
  address: r.address,
  region: r.region,
  category: r.category,
  date: r.work_date,
  startTime: r.start_time,
  endTime: r.end_time,
  breakMinutes: r.break_minutes,
  tasks: r.tasks,
  requiredExperience: r.required_experience,
  requiredMonths: r.required_months ?? null,
  basePay: r.base_pay,
  extraPay: r.extra_pay,
  maxExtra: r.max_extra,
  negotiable: r.negotiable === 1,
  auctionDeadline: r.auction_deadline,
  confirmBy: r.confirm_by,
  earlyConfirm: r.early_confirm === 1,
  notes: r.notes,
  lat: r.lat ?? null,
  lng: r.lng ?? null,
  status: r.status,
  applicantCount: r.applicant_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT = `
  SELECT s.*, (SELECT COUNT(*) FROM bids b WHERE b.shift_id = s.id AND b.status != 'withdrawn') AS applicant_count
  FROM shifts s`;

// 시작·끝(분). 끝이 시작보다 이르거나 같으면 자정을 넘긴 근무 → +24시간
const START_MIN = "(CAST(substr(s.start_time, 1, 2) AS INTEGER) * 60 + CAST(substr(s.start_time, 4, 2) AS INTEGER))";
const END_RAW = "(CAST(substr(s.end_time, 1, 2) AS INTEGER) * 60 + CAST(substr(s.end_time, 4, 2) AS INTEGER))";
const END_MIN = `(CASE WHEN ${END_RAW} <= ${START_MIN} THEN ${END_RAW} + 1440 ELSE ${END_RAW} END)`;
/** 휴게를 뺀 시급 (총 보상 기준) */
const HOURLY = `((s.base_pay + s.extra_pay) * 60.0 / MAX(${END_MIN} - ${START_MIN} - s.break_minutes, 1))`;

/** 두 좌표 사이 거리(km), haversine */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** list 에 앱이 붙이는 값 (지금 시각 기준 긴급 마감선) */
export type ListExtras = { requesterId?: string; urgentBefore?: string };

type SweptRow = { id: string; status: ShiftStatus; requester_id: string };
export type SweptShift = { id: string; status: ShiftStatus; requesterId: string };

export type ShiftWrite = Omit<Shift, "applicantCount">;

const toParams = (s: ShiftWrite) => ({
  ...s,
  negotiable: s.negotiable ? 1 : 0,
  earlyConfirm: s.earlyConfirm ? 1 : 0,
});

export class ShiftRepository {
  constructor(private readonly db: Database) {}

  findById(id: string): Shift | null {
    const row = this.db.query<ShiftRow, [string]>(`${SELECT} WHERE s.id = ?`).get(id);
    return row ? toShift(row) : null;
  }

  list(q: ListShiftsQuery, { requesterId, urgentBefore }: ListExtras = {}): Shift[] {
    const where: string[] = [];
    const params: Record<string, string | number> = {};
    if (requesterId) {
      where.push("s.requester_id = $requesterId");
      params.requesterId = requesterId;
    }
    if (q.status) {
      where.push("s.status = $status");
      params.status = q.status;
    } else if (!requesterId) {
      where.push("s.status = 'open'");
    }
    if (q.region) {
      where.push("instr(s.region, $region) > 0");
      params.region = q.region;
    }
    if (q.category?.length) {
      const keys = q.category.map((c, i) => {
        params[`cat${i}`] = c;
        return `$cat${i}`;
      });
      where.push(`s.category IN (${keys.join(", ")})`);
    }
    if (q.date) {
      where.push("s.work_date = $date");
      params.date = q.date;
    }
    if (q.minTotal !== undefined) {
      where.push("s.base_pay + s.extra_pay >= $minTotal");
      params.minTotal = q.minTotal;
    }
    if (q.negotiable) {
      where.push("s.negotiable = $negotiable");
      params.negotiable = q.negotiable === "true" ? 1 : 0;
    }
    // 근무 시간대: [startHour, endHour) 와 겹치면 통과. 하루는 원형이라
    // 자정 넘김 근무(22–02)·자정 넘김 창(23–01)도 창을 ±24시간 옮겨 겹침을 본다.
    if (q.startHour !== undefined || q.endHour !== undefined) {
      const winStart = (q.startHour ?? 0) * 60;
      let winEnd = (q.endHour ?? 24) * 60;
      if (winEnd < winStart) winEnd += 1440;
      params.winStart = winStart;
      params.winEnd = winEnd;
      const overlap = (k: number) => `(${START_MIN} < $winEnd + ${k} AND ${END_MIN} > $winStart + ${k})`;
      where.push(`(${overlap(-1440)} OR ${overlap(0)} OR ${overlap(1440)})`);
    }
    if (q.minBase !== undefined) {
      where.push("s.base_pay >= $minBase");
      params.minBase = q.minBase;
    }
    if (q.maxBase !== undefined) {
      where.push("s.base_pay <= $maxBase");
      params.maxBase = q.maxBase;
    }
    if (q.hasExtra === "true") where.push("s.extra_pay > 0");
    if (q.minExtra !== undefined) {
      where.push("s.extra_pay >= $minExtra");
      params.minExtra = q.minExtra;
    }
    if (q.career !== undefined) {
      where.push("(s.required_months IS NULL OR s.required_months <= $career)");
      params.career = q.career;
    }
    if (urgentBefore) {
      where.push("s.auction_deadline <= $urgentBefore");
      params.urgentBefore = urgentBefore;
    }
    const order = {
      latest: "s.created_at DESC",
      total: "(s.base_pay + s.extra_pay) DESC, s.created_at DESC",
      deadline: "s.auction_deadline ASC",
      hourly: `${HOURLY} DESC, s.created_at DESC`,
      distance: "s.auction_deadline ASC", // 아래에서 거리로 다시 정렬
    }[q.sort];
    const sql = `${SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ${order}`;
    let list = this.db.query<ShiftRow, Record<string, string | number>>(sql).all(params).map(toShift);

    // 거리: SQLite 에 삼각함수가 없을 수 있어 행을 받은 뒤 haversine 으로 거른다 (공고 수가 적음)
    const near = q.near;
    if (near) {
      const km = (s: Shift) => (s.lat !== null && s.lng !== null ? haversineKm(near, { lat: s.lat, lng: s.lng }) : Infinity);
      if (q.radiusKm !== undefined) list = list.filter((s) => km(s) <= q.radiusKm!);
      if (q.sort === "distance") list = list.map((s) => [s, km(s)] as const).sort((a, b) => a[1] - b[1]).map(([s]) => s);
    }
    return list;
  }

  insert(s: ShiftWrite): void {
    this.db
      .query(
        `INSERT INTO shifts (id, requester_id, store_name, address, region, category, work_date, start_time, end_time,
           break_minutes, tasks, required_experience, required_months, base_pay, extra_pay, max_extra, negotiable, auction_deadline,
           confirm_by, early_confirm, notes, lat, lng, status, created_at, updated_at)
         VALUES ($id, $requesterId, $storeName, $address, $region, $category, $date, $startTime, $endTime,
           $breakMinutes, $tasks, $requiredExperience, $requiredMonths, $basePay, $extraPay, $maxExtra, $negotiable, $auctionDeadline,
           $confirmBy, $earlyConfirm, $notes, $lat, $lng, $status, $createdAt, $updatedAt)`,
      )
      .run(toParams(s));
  }

  update(s: ShiftWrite): void {
    this.db
      .query(
        `UPDATE shifts SET store_name = $storeName, address = $address, region = $region, category = $category,
           work_date = $date, start_time = $startTime, end_time = $endTime, break_minutes = $breakMinutes,
           tasks = $tasks, required_experience = $requiredExperience, required_months = $requiredMonths, base_pay = $basePay, extra_pay = $extraPay,
           max_extra = $maxExtra, negotiable = $negotiable, auction_deadline = $auctionDeadline,
           confirm_by = $confirmBy, early_confirm = $earlyConfirm, notes = $notes, lat = $lat, lng = $lng, status = $status,
           updated_at = $updatedAt
         WHERE id = $id`,
      )
      .run(toParams(s));
  }

  setStatus(id: string, status: ShiftStatus, at: string): void {
    this.db.query("UPDATE shifts SET status = ?, updated_at = ? WHERE id = ?").run(status, at, id);
  }

  /**
   * 시간이 지난 협상을 정리한다 (auction 도메인 안의 shifts·bids·deals만 만진다).
   * 확정 기한이 지나면 만료(지원이 있었으면) 또는 유찰, 마감까지 지원이 없으면 유찰. 바뀐 공고를 돌려준다.
   */
  sweep(nowIso: string): SweptShift[] {
    this.db
      .query(
        `UPDATE deals SET status = 'expired', updated_at = $now,
           deposit_status = CASE WHEN deposit_status = 'held' THEN 'refunded' ELSE deposit_status END
         WHERE status = 'pending' AND shift_id IN (
           SELECT id FROM shifts WHERE status IN ('open', 'selected') AND confirm_by <= $now)`,
      )
      .run({ now: nowIso });
    const expired = this.db
      .query<SweptRow, { now: string }>(
        `UPDATE shifts SET status = CASE
             WHEN EXISTS (SELECT 1 FROM bids b WHERE b.shift_id = shifts.id AND b.status = 'active') THEN 'expired'
             ELSE 'unsold' END,
           updated_at = $now
         WHERE status IN ('open', 'selected') AND confirm_by <= $now
         RETURNING id, status, requester_id`,
      )
      .all({ now: nowIso });
    const unsold = this.db
      .query<SweptRow, { now: string }>(
        `UPDATE shifts SET status = 'unsold', updated_at = $now
         WHERE status = 'open' AND auction_deadline <= $now
           AND NOT EXISTS (SELECT 1 FROM bids b WHERE b.shift_id = shifts.id AND b.status = 'active')
         RETURNING id, status, requester_id`,
      )
      .all({ now: nowIso });
    return [...expired, ...unsold].map((r) => ({ id: r.id, status: r.status, requesterId: r.requester_id }));
  }

  /** 진행 중 지원이 있는 근무자 (공고가 닫힐 때 알림용) */
  activeBidderIds(shiftId: string): string[] {
    return this.db
      .query<{ worker_id: string }, [string]>("SELECT worker_id FROM bids WHERE shift_id = ? AND status IN ('active', 'lost')")
      .all(shiftId)
      .map((r) => r.worker_id);
  }
}
