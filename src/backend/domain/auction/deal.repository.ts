import type { Database } from "bun:sqlite";
import type { Deal, DealOutcome, DealStatus, DepositStatus } from "./auction.schema.ts";

type DealRow = {
  id: string;
  source: "auction" | "offer";
  shift_id: string | null;
  bid_id: string | null;
  offer_id: string | null;
  requester_id: string;
  worker_id: string;
  store_name: string;
  work_date: string;
  start_time: string;
  end_time: string;
  base_pay: number;
  extra_pay: number;
  status: DealStatus;
  requester_agreed_at: string | null;
  worker_agreed_at: string | null;
  confirmed_at: string | null;
  deposit_amount: number;
  deposit_status: DepositStatus;
  outcome: DealOutcome | null;
  completed_at: string | null;
  no_show_at: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
};

const toDeal = (r: DealRow): Deal => ({
  id: r.id,
  source: r.source,
  shiftId: r.shift_id,
  bidId: r.bid_id,
  offerId: r.offer_id,
  requesterId: r.requester_id,
  workerId: r.worker_id,
  storeName: r.store_name,
  date: r.work_date,
  startTime: r.start_time,
  endTime: r.end_time,
  basePay: r.base_pay,
  extraPay: r.extra_pay,
  status: r.status,
  requesterAgreedAt: r.requester_agreed_at,
  workerAgreedAt: r.worker_agreed_at,
  confirmedAt: r.confirmed_at,
  depositAmount: r.deposit_amount,
  depositStatus: r.deposit_status,
  outcome: r.outcome,
  completedAt: r.completed_at,
  noShowAt: r.no_show_at,
  canceledAt: r.canceled_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export class DealRepository {
  constructor(private readonly db: Database) {}

  findById(id: string): Deal | null {
    const row = this.db.query<DealRow, [string]>("SELECT * FROM deals WHERE id = ?").get(id);
    return row ? toDeal(row) : null;
  }

  findLatestByBid(bidId: string): Deal | null {
    const row = this.db.query<DealRow, [string]>("SELECT * FROM deals WHERE bid_id = ? ORDER BY created_at DESC LIMIT 1").get(bidId);
    return row ? toDeal(row) : null;
  }

  findByOffer(offerId: string): Deal | null {
    const row = this.db.query<DealRow, [string]>("SELECT * FROM deals WHERE offer_id = ? LIMIT 1").get(offerId);
    return row ? toDeal(row) : null;
  }

  listForUser(userId: string, status?: DealStatus): Deal[] {
    const filter = status ? "AND status = $status" : "";
    return this.db
      .query<DealRow, Record<string, string>>(
        `SELECT * FROM deals WHERE (requester_id = $userId OR worker_id = $userId) ${filter} ORDER BY updated_at DESC`,
      )
      .all(status ? { userId, status } : { userId })
      .map(toDeal);
  }

  insert(d: Deal): void {
    this.db
      .query(
        `INSERT INTO deals (id, source, shift_id, bid_id, offer_id, requester_id, worker_id, store_name, work_date,
           start_time, end_time, base_pay, extra_pay, status, requester_agreed_at, worker_agreed_at, confirmed_at,
           deposit_amount, deposit_status, outcome, completed_at, no_show_at, canceled_at, created_at, updated_at)
         VALUES ($id, $source, $shiftId, $bidId, $offerId, $requesterId, $workerId, $storeName, $date,
           $startTime, $endTime, $basePay, $extraPay, $status, $requesterAgreedAt, $workerAgreedAt, $confirmedAt,
           $depositAmount, $depositStatus, $outcome, $completedAt, $noShowAt, $canceledAt, $createdAt, $updatedAt)`,
      )
      .run(d);
  }

  setAgreed(id: string, side: "requester" | "worker", at: string): void {
    const col = side === "requester" ? "requester_agreed_at" : "worker_agreed_at";
    this.db.query(`UPDATE deals SET ${col} = COALESCE(${col}, ?1), updated_at = ?1 WHERE id = ?2`).run(at, id);
  }

  setStatus(id: string, status: DealStatus, at: string): void {
    const stamp = status === "confirmed" ? ", confirmed_at = ?1" : status === "canceled" ? ", canceled_at = ?1" : "";
    this.db.query(`UPDATE deals SET status = ?2, updated_at = ?1${stamp} WHERE id = ?3`).run(at, status, id);
  }

  setDepositStatus(id: string, status: DepositStatus, at: string): void {
    this.db.query("UPDATE deals SET deposit_status = ?2, updated_at = ?1 WHERE id = ?3").run(at, status, id);
  }

  /** 결과 기록 + 보증금 상태를 같이 바꾼다 */
  setOutcome(id: string, outcome: DealOutcome, deposit: DepositStatus, at: string): void {
    const col = outcome === "completed" ? "completed_at" : "no_show_at";
    this.db.query(`UPDATE deals SET outcome = ?2, ${col} = ?1, deposit_status = ?3, updated_at = ?1 WHERE id = ?4`).run(at, outcome, deposit, id);
  }

  /** 공고 취소로 확정 대기 거래를 닫는다. 이미 예치한 보증금은 돌려준다. */
  cancelPendingForShift(shiftId: string, at: string): void {
    this.db
      .query(
        `UPDATE deals SET status = 'canceled', canceled_at = ?1, updated_at = ?1,
           deposit_status = CASE WHEN deposit_status = 'held' THEN 'refunded' ELSE deposit_status END
         WHERE shift_id = ?2 AND status = 'pending'`,
      )
      .run(at, shiftId);
  }

  /** 같은 근무자의 겹치는 확정 거래 (맞닿는 시간은 괜찮다) */
  hasOverlap(workerId: string, date: string, startTime: string, endTime: string, exceptId: string): boolean {
    const row = this.db
      .query<{ n: number }, Record<string, string>>(
        `SELECT COUNT(*) AS n FROM deals
         WHERE worker_id = $workerId AND status = 'confirmed' AND work_date = $date AND id != $exceptId
           AND start_time < $endTime AND $startTime < end_time`,
      )
      .get({ workerId, date, startTime, endTime, exceptId })!;
    return row.n > 0;
  }

  /** 완료 거래 = 확정됐고 노쇼가 아닌 거래 */
  workerStats(workerId: string): { completedDeals: number; canceledDeals: number } {
    return this.db
      .query<{ completedDeals: number; canceledDeals: number }, [string]>(
        `SELECT COALESCE(SUM(status = 'confirmed' AND COALESCE(outcome, '') != 'no_show'), 0) AS completedDeals,
                COALESCE(SUM(status = 'canceled'), 0)  AS canceledDeals
         FROM deals WHERE worker_id = ?`,
      )
      .get(workerId)!;
  }
}
