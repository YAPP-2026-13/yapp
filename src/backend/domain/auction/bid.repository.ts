import type { Database } from "bun:sqlite";
import type { Bid, BidOffer, BidStatus, OwnerApproval, Side } from "./auction.schema.ts";

type BidRow = {
  id: string;
  shift_id: string;
  worker_id: string;
  message: string | null;
  amount: number;
  agreed_amount: number | null;
  owner_approval: OwnerApproval;
  status: BidStatus;
  created_at: string;
  updated_at: string;
  offer_count: number;
  p_id: number | null;
  p_from: Side | null;
  p_amount: number | null;
};

type OfferRow = {
  id: number;
  bid_id: string;
  from_role: Side;
  amount: number;
  reason: string | null;
  status: BidOffer["status"];
  created_at: string;
};

const toBid = (r: BidRow): Bid => ({
  id: r.id,
  shiftId: r.shift_id,
  workerId: r.worker_id,
  message: r.message,
  amount: r.amount,
  agreedAmount: r.agreed_amount,
  ownerApproval: r.owner_approval,
  status: r.status,
  offerCount: r.offer_count,
  pendingOffer: r.p_id !== null ? { id: r.p_id, fromRole: r.p_from!, amount: r.p_amount! } : null,
  turn: r.status === "active" && r.p_from ? (r.p_from === "worker" ? "requester" : "worker") : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toOffer = (r: OfferRow): BidOffer => ({
  id: r.id,
  fromRole: r.from_role,
  amount: r.amount,
  reason: r.reason,
  status: r.status,
  createdAt: r.created_at,
});

const SELECT = `
  SELECT b.*,
         (SELECT COUNT(*) FROM bid_offers o WHERE o.bid_id = b.id) AS offer_count,
         p.id AS p_id, p.from_role AS p_from, p.amount AS p_amount
  FROM bids b
  LEFT JOIN bid_offers p ON p.bid_id = b.id AND p.status = 'pending'`;

export class BidRepository {
  constructor(private readonly db: Database) {}

  findById(id: string): Bid | null {
    const row = this.db.query<BidRow, [string]>(`${SELECT} WHERE b.id = ?`).get(id);
    return row ? toBid(row) : null;
  }

  findByShiftAndWorker(shiftId: string, workerId: string): Bid | null {
    const row = this.db.query<BidRow, [string, string]>(`${SELECT} WHERE b.shift_id = ? AND b.worker_id = ?`).get(shiftId, workerId);
    return row ? toBid(row) : null;
  }

  listByShift(shiftId: string, sort: "amount" | "latest" | "approved"): Bid[] {
    const order = {
      amount: "b.amount ASC, b.created_at ASC",
      latest: "b.created_at DESC",
      approved: "(b.owner_approval = 'approved') DESC, b.created_at DESC",
    }[sort];
    return this.db
      .query<BidRow, [string]>(`${SELECT} WHERE b.shift_id = ? AND b.status != 'withdrawn' ORDER BY ${order}`)
      .all(shiftId)
      .map(toBid);
  }

  listByWorker(workerId: string): Bid[] {
    return this.db
      .query<BidRow, [string]>(`${SELECT} WHERE b.worker_id = ? ORDER BY b.updated_at DESC`)
      .all(workerId)
      .map(toBid);
  }

  insert(b: { id: string; shiftId: string; workerId: string; message: string | null; amount: number; agreedAmount: number | null; at: string }): void {
    this.db
      .query(
        `INSERT INTO bids (id, shift_id, worker_id, message, amount, agreed_amount, owner_approval, status, created_at, updated_at)
         VALUES ($id, $shiftId, $workerId, $message, $amount, $agreedAmount, 'pending', 'active', $at, $at)`,
      )
      .run(b);
  }

  delete(id: string): void {
    this.db.query("DELETE FROM bids WHERE id = ?").run(id);
  }

  setNegotiation(id: string, amount: number, agreedAmount: number | null, at: string): void {
    this.db.query("UPDATE bids SET amount = ?, agreed_amount = ?, updated_at = ? WHERE id = ?").run(amount, agreedAmount, at, id);
  }

  setStatus(id: string, status: BidStatus, at: string): void {
    this.db.query("UPDATE bids SET status = ?, updated_at = ? WHERE id = ?").run(status, at, id);
  }

  setApproval(id: string, approval: OwnerApproval, at: string): void {
    this.db
      .query("UPDATE bids SET owner_approval = ?1, updated_at = ?2, approved_at = CASE WHEN ?1 = 'approved' THEN ?2 END WHERE id = ?3")
      .run(approval, at, id);
  }

  /** 사장님 승인 시각 (승인 아니면 null) */
  approvedAt(id: string): string | null {
    return this.db.query<{ approved_at: string | null }, [string]>("SELECT approved_at FROM bids WHERE id = ?").get(id)?.approved_at ?? null;
  }

  /** 낙찰된 지원 말고 같은 공고의 나머지 진행 중 지원은 낙찰 실패 */
  markOthersLost(shiftId: string, winnerBidId: string, at: string): void {
    this.db
      .query("UPDATE bids SET status = 'lost', updated_at = ? WHERE shift_id = ? AND id != ? AND status = 'active'")
      .run(at, shiftId, winnerBidId);
  }

  // ── 협상 내역 ──

  listOffers(bidId: string): BidOffer[] {
    return this.db.query<OfferRow, [string]>("SELECT * FROM bid_offers WHERE bid_id = ? ORDER BY id").all(bidId).map(toOffer);
  }

  insertOffer(o: { bidId: string; fromRole: Side; amount: number; reason: string | null; status: BidOffer["status"]; at: string }): void {
    this.db
      .query(
        `INSERT INTO bid_offers (bid_id, from_role, amount, reason, status, created_at)
         VALUES ($bidId, $fromRole, $amount, $reason, $status, $at)`,
      )
      .run(o);
  }

  setOfferStatus(offerId: number, status: BidOffer["status"]): void {
    this.db.query("UPDATE bid_offers SET status = ? WHERE id = ?").run(status, offerId);
  }

  /** 근무 조건이 바뀌면 사장님 승인을 다시 받는다 */
  resetApprovals(shiftId: string, at: string): void {
    this.db
      .query("UPDATE bids SET owner_approval = 'pending', approved_at = NULL, updated_at = ? WHERE shift_id = ? AND status = 'active'")
      .run(at, shiftId);
  }
}
