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
  base_pay: number;
  extra_pay: number;
  max_extra: number | null;
  negotiable: number;
  auction_deadline: string;
  confirm_by: string;
  early_confirm: number;
  notes: string | null;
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
  basePay: r.base_pay,
  extraPay: r.extra_pay,
  maxExtra: r.max_extra,
  negotiable: r.negotiable === 1,
  auctionDeadline: r.auction_deadline,
  confirmBy: r.confirm_by,
  earlyConfirm: r.early_confirm === 1,
  notes: r.notes,
  status: r.status,
  applicantCount: r.applicant_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT = `
  SELECT s.*, (SELECT COUNT(*) FROM bids b WHERE b.shift_id = s.id AND b.status != 'withdrawn') AS applicant_count
  FROM shifts s`;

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

  list(q: ListShiftsQuery, requesterId?: string): Shift[] {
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
    const order = {
      latest: "s.created_at DESC",
      total: "(s.base_pay + s.extra_pay) DESC, s.created_at DESC",
      deadline: "s.auction_deadline ASC",
    }[q.sort];
    const sql = `${SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ${order}`;
    return this.db.query<ShiftRow, Record<string, string | number>>(sql).all(params).map(toShift);
  }

  insert(s: ShiftWrite): void {
    this.db
      .query(
        `INSERT INTO shifts (id, requester_id, store_name, address, region, category, work_date, start_time, end_time,
           break_minutes, tasks, required_experience, base_pay, extra_pay, max_extra, negotiable, auction_deadline,
           confirm_by, early_confirm, notes, status, created_at, updated_at)
         VALUES ($id, $requesterId, $storeName, $address, $region, $category, $date, $startTime, $endTime,
           $breakMinutes, $tasks, $requiredExperience, $basePay, $extraPay, $maxExtra, $negotiable, $auctionDeadline,
           $confirmBy, $earlyConfirm, $notes, $status, $createdAt, $updatedAt)`,
      )
      .run(toParams(s));
  }

  update(s: ShiftWrite): void {
    this.db
      .query(
        `UPDATE shifts SET store_name = $storeName, address = $address, region = $region, category = $category,
           work_date = $date, start_time = $startTime, end_time = $endTime, break_minutes = $breakMinutes,
           tasks = $tasks, required_experience = $requiredExperience, base_pay = $basePay, extra_pay = $extraPay,
           max_extra = $maxExtra, negotiable = $negotiable, auction_deadline = $auctionDeadline,
           confirm_by = $confirmBy, early_confirm = $earlyConfirm, notes = $notes, status = $status,
           updated_at = $updatedAt
         WHERE id = $id`,
      )
      .run(toParams(s));
  }

  setStatus(id: string, status: ShiftStatus, at: string): void {
    this.db.query("UPDATE shifts SET status = ?, updated_at = ? WHERE id = ?").run(status, at, id);
  }

  /**
   * 시간이 지난 경매를 정리한다 (auction 도메인 안의 shifts·bids·deals만 만진다).
   * 확정 기한이 지나면 만료(지원이 있었으면) 또는 유찰, 마감까지 지원이 없으면 유찰. 바뀐 공고를 돌려준다.
   */
  sweep(nowIso: string): SweptShift[] {
    this.db
      .query(
        `UPDATE deals SET status = 'expired', updated_at = $now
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
