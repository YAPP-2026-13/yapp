import type { Database } from "bun:sqlite";
import type { Offer, OfferStatus } from "./auction.schema.ts";

type OfferRow = {
  id: string;
  requester_id: string;
  worker_id: string;
  shift_id: string | null;
  store_name: string;
  work_date: string;
  start_time: string;
  end_time: string;
  tasks: string | null;
  base_pay: number;
  extra_pay: number;
  message: string | null;
  status: OfferStatus;
  created_at: string;
  updated_at: string;
};

const toOffer = (r: OfferRow): Offer => ({
  id: r.id,
  requesterId: r.requester_id,
  workerId: r.worker_id,
  shiftId: r.shift_id,
  storeName: r.store_name,
  date: r.work_date,
  startTime: r.start_time,
  endTime: r.end_time,
  tasks: r.tasks,
  basePay: r.base_pay,
  extraPay: r.extra_pay,
  message: r.message,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export class OfferRepository {
  constructor(private readonly db: Database) {}

  findById(id: string): Offer | null {
    const row = this.db.query<OfferRow, [string]>("SELECT * FROM offers WHERE id = ?").get(id);
    return row ? toOffer(row) : null;
  }

  /** 요청자는 보낸 제안, 근무자는 받은 제안 */
  listFor(userId: string, as: "requester" | "worker", status?: OfferStatus): Offer[] {
    const col = as === "requester" ? "requester_id" : "worker_id";
    const filter = status ? "AND status = $status" : "";
    return this.db
      .query<OfferRow, Record<string, string>>(`SELECT * FROM offers WHERE ${col} = $userId ${filter} ORDER BY created_at DESC`)
      .all(status ? { userId, status } : { userId })
      .map(toOffer);
  }

  insert(o: Offer): void {
    this.db
      .query(
        `INSERT INTO offers (id, requester_id, worker_id, shift_id, store_name, work_date, start_time, end_time, tasks,
           base_pay, extra_pay, message, status, created_at, updated_at)
         VALUES ($id, $requesterId, $workerId, $shiftId, $storeName, $date, $startTime, $endTime, $tasks,
           $basePay, $extraPay, $message, $status, $createdAt, $updatedAt)`,
      )
      .run(o);
  }

  setStatus(id: string, status: OfferStatus, at: string): void {
    this.db.query("UPDATE offers SET status = ?, updated_at = ? WHERE id = ?").run(status, at, id);
  }
}
