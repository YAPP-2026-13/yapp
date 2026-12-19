import { iso, type Clock } from "../../common/clock.ts";
import { badRequest, conflict, forbidden, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import type {
  ApplyInput,
  Bid,
  BidOffer,
  CounterOfferInput,
  ListApplicantsQuery,
  OwnerApproval,
  Shift,
  Side,
} from "./auction.schema.ts";
import type { BidRepository } from "./bid.repository.ts";

const other = (side: Side): Side => (side === "worker" ? "requester" : "worker");
const won = (n: number) => n.toLocaleString("ko-KR");

/**
 * 지원(비공개 입찰)과 보상 협상.
 * 지원 상태: active → won | lost | withdrawn
 * 협상: 한쪽이 제안(pending) → 상대가 수락(accepted, 합의) / 거절(rejected) / 다시 제안(이전 것은 superseded)
 * 사장님 승인: pending → approved | rejected
 * 마감(입찰 가능 여부)은 앱 서비스가 ShiftService로 먼저 확인한다.
 */
export class BidService {
  constructor(
    private readonly repo: BidRepository,
    private readonly now: Clock,
  ) {}

  get(bidId: string): Bid {
    const bid = this.repo.findById(bidId);
    if (!bid) throw notFound("지원을 찾을 수 없어요.", "BID_NOT_FOUND");
    return bid;
  }

  offers(bidId: string): BidOffer[] {
    return this.repo.listOffers(bidId);
  }

  listByShift(shiftId: string, sort: ListApplicantsQuery["sort"] = "latest"): Bid[] {
    return this.repo.listByShift(shiftId, sort);
  }

  listByWorker(workerId: string): Bid[] {
    return this.repo.listByWorker(workerId);
  }

  /** 이 근무자가 이 공고에 낸 지원 (철회 제외) */
  findOf(shiftId: string, workerId: string): Bid | null {
    const bid = this.repo.findByShiftAndWorker(shiftId, workerId);
    return bid && bid.status !== "withdrawn" ? bid : null;
  }

  /** 이 사람이 이 지원에서 어느 쪽인지 (아니면 403 — 비공개 입찰) */
  sideOf(bid: Bid, shift: Shift, userId: string): Side {
    if (bid.workerId === userId) return "worker";
    if (shift.requesterId === userId) return "requester";
    throw forbidden("비공개 입찰이라 볼 수 없어요.", "PRIVATE_BID");
  }

  /** S06 지원. 공고 추가 보상 그대로면 바로 합의, 다르면 협상이 시작된다. */
  apply(shift: Shift, workerId: string, input: ApplyInput): Bid {
    if (shift.requesterId === workerId) throw forbidden("내 공고에는 지원할 수 없어요.");
    const amount = input.amount ?? shift.extraPay;
    if (!shift.negotiable && amount !== shift.extraPay) {
      throw conflict("보상 협상이 안 되는 공고예요. 제시된 추가 보상으로만 지원할 수 있어요.", "NOT_NEGOTIABLE");
    }
    const prev = this.repo.findByShiftAndWorker(shift.id, workerId);
    if (prev && prev.status !== "withdrawn") throw conflict("이미 지원한 공고예요.", "ALREADY_APPLIED");
    if (prev) this.repo.delete(prev.id); // 철회했던 지원은 지우고 새로 낸다

    const at = iso(this.now());
    const asIs = amount === shift.extraPay;
    const id = newId("bid");
    this.repo.insert({ id, shiftId: shift.id, workerId, message: input.message ?? null, amount, agreedAmount: asIs ? amount : null, at });
    this.repo.insertOffer({ bidId: id, fromRole: "worker", amount, reason: input.message ?? null, status: asIs ? "accepted" : "pending", at });
    return this.get(id);
  }

  /** 다시 제안. 상대 제안이 대기 중이면 그 제안을 밀어내고 새 제안을 건다. */
  counter(bid: Bid, shift: Shift, side: Side, input: CounterOfferInput): Bid {
    this.assertActive(bid);
    if (!shift.negotiable) throw conflict("보상 협상이 안 되는 공고예요.", "NOT_NEGOTIABLE");
    if (bid.pendingOffer?.fromRole === side) throw conflict("상대의 응답을 기다리고 있어요.", "NOT_YOUR_TURN");
    if (side === "requester") this.assertWithinMax(shift, input.amount);
    const at = iso(this.now());
    if (bid.pendingOffer) this.repo.setOfferStatus(bid.pendingOffer.id, "superseded");
    this.repo.insertOffer({ bidId: bid.id, fromRole: side, amount: input.amount, reason: input.reason ?? null, status: "pending", at });
    this.repo.setNegotiation(bid.id, input.amount, null, at);
    return this.get(bid.id);
  }

  /** 상대 제안 수락 → 합의 */
  accept(bid: Bid, shift: Shift, side: Side): Bid {
    this.assertActive(bid);
    const pending = this.pendingFrom(bid, other(side));
    if (side === "requester") this.assertWithinMax(shift, pending.amount);
    this.repo.setOfferStatus(pending.id, "accepted");
    this.repo.setNegotiation(bid.id, pending.amount, pending.amount, iso(this.now()));
    return this.get(bid.id);
  }

  /** 상대 제안 거절. 협상은 이어진다 (내가 다시 제안할 수 있다). */
  reject(bid: Bid, side: Side): Bid {
    this.assertActive(bid);
    this.repo.setOfferStatus(this.pendingFrom(bid, other(side)).id, "rejected");
    return this.get(bid.id);
  }

  withdraw(bid: Bid): Bid {
    this.assertActive(bid);
    if (bid.pendingOffer) this.repo.setOfferStatus(bid.pendingOffer.id, "superseded");
    this.repo.setStatus(bid.id, "withdrawn", iso(this.now()));
    return this.get(bid.id);
  }

  /** 사장님 결정. 진행 중 지원만 바뀐다. */
  setApproval(bid: Bid, shiftId: string, decision: Exclude<OwnerApproval, "pending">): void {
    if (bid.shiftId !== shiftId) throw badRequest("이 대타 요청의 지원자가 아니에요.", "BID_NOT_IN_SHIFT");
    if (bid.status !== "active") return;
    this.repo.setApproval(bid.id, decision, iso(this.now()));
  }

  /** 사장님 승인 시각 (승인 아니면 null) */
  approvedAt(bidId: string): string | null {
    return this.repo.approvedAt(bidId);
  }

  resetApprovals(shiftId: string): void {
    this.repo.resetApprovals(shiftId, iso(this.now()));
  }

  /**
   * 최종 선택 직전 검사: 사장님 승인 + 합의 금액.
   * 근무자 제안이 대기 중이면 선택 = 수락으로 본다. 확정할 추가 보상을 돌려준다.
   */
  settleForSelection(bid: Bid, shift: Shift): number {
    if (bid.shiftId !== shift.id) throw notFound("이 공고의 지원자가 아니에요.", "BID_NOT_FOUND");
    this.assertActive(bid);
    if (bid.ownerApproval !== "approved") throw conflict("사장님이 승인한 지원자만 선택할 수 있어요.", "NOT_APPROVED");
    let extra = bid.agreedAmount;
    if (bid.pendingOffer?.fromRole === "requester") throw conflict("근무자가 보상 제안에 아직 답하지 않았어요.", "WAITING_WORKER");
    if (bid.pendingOffer?.fromRole === "worker") {
      this.assertWithinMax(shift, bid.pendingOffer.amount);
      extra = bid.pendingOffer.amount;
      this.repo.setOfferStatus(bid.pendingOffer.id, "accepted");
      this.repo.setNegotiation(bid.id, extra, extra, iso(this.now()));
    }
    if (extra === null) throw conflict("추가 보상 합의가 아직 안 됐어요.", "NOT_AGREED");
    this.assertWithinMax(shift, extra);
    return extra;
  }

  /** 낙찰: 이 지원은 won, 같은 공고의 나머지 진행 중 지원은 lost (winnerBidId 없으면 전부 lost) */
  markWinner(shiftId: string, winnerBidId: string | null): void {
    const at = iso(this.now());
    if (winnerBidId) this.repo.setStatus(winnerBidId, "won", at);
    this.repo.markOthersLost(shiftId, winnerBidId ?? "", at);
  }

  /** 선택된 근무자가 거절하면 그 지원은 철회로 */
  markWithdrawn(bidId: string): void {
    this.repo.setStatus(bidId, "withdrawn", iso(this.now()));
  }

  private assertActive(bid: Bid): void {
    if (bid.status !== "active") throw conflict("진행 중인 지원이 아니에요.", "BID_NOT_ACTIVE");
  }

  private assertWithinMax(shift: Shift, amount: number): void {
    if (shift.maxExtra !== null && amount > shift.maxExtra) {
      throw conflict(`최대 추가 보상(${won(shift.maxExtra)}원)을 넘을 수 없어요.`, "OVER_MAX_EXTRA");
    }
  }

  private pendingFrom(bid: Bid, from: Side) {
    const pending = bid.pendingOffer;
    if (!pending || pending.fromRole !== from) throw conflict("응답할 상대 제안이 없어요.", "NO_PENDING_OFFER");
    return pending;
  }
}
