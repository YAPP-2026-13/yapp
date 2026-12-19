import { iso, type Clock } from "../../common/clock.ts";
import { conflict, forbidden, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import type { Bid, Deal, DealStatus, Offer, Shift, Side } from "./auction.schema.ts";
import type { DealRepository } from "./deal.repository.ts";

/**
 * 거래. 경매: 최종 선택 → pending → 양쪽 동의(S12 요청자, A06 근무자) → confirmed (낙찰)
 *                                   └ 취소 → canceled, 확정 기한 넘김 → expired
 * 직접 제안: 근무자가 수락하면 바로 confirmed.
 */
export class DealService {
  constructor(
    private readonly repo: DealRepository,
    private readonly now: Clock,
  ) {}

  get(id: string): Deal {
    const deal = this.repo.findById(id);
    if (!deal) throw notFound("거래를 찾을 수 없어요.", "DEAL_NOT_FOUND");
    return deal;
  }

  sideOf(deal: Deal, userId: string): Side {
    if (deal.requesterId === userId) return "requester";
    if (deal.workerId === userId) return "worker";
    throw forbidden("내 거래가 아니에요.");
  }

  listForUser(userId: string, status?: DealStatus): Deal[] {
    return this.repo.listForUser(userId, status);
  }

  latestOfBid(bidId: string): Deal | null {
    return this.repo.findLatestByBid(bidId);
  }

  ofOffer(offerId: string): Deal | null {
    return this.repo.findByOffer(offerId);
  }

  /** 선택된(대기·확정) 거래가 있는 지원인지 */
  isBidLocked(bidId: string): boolean {
    const d = this.repo.findLatestByBid(bidId);
    return !!d && (d.status === "pending" || d.status === "confirmed");
  }

  workerStats(workerId: string) {
    return this.repo.workerStats(workerId);
  }

  /** S11 최종 선택 → 확정 대기 거래 */
  openFromBid(shift: Shift, bid: Bid, extraPay: number): Deal {
    const at = iso(this.now());
    const deal: Deal = {
      id: newId("deal"),
      source: "auction",
      shiftId: shift.id,
      bidId: bid.id,
      offerId: null,
      requesterId: shift.requesterId,
      workerId: bid.workerId,
      storeName: shift.storeName,
      date: shift.date,
      startTime: shift.startTime,
      endTime: shift.endTime,
      basePay: shift.basePay,
      extraPay,
      status: "pending",
      requesterAgreedAt: null,
      workerAgreedAt: null,
      confirmedAt: null,
      createdAt: at,
      updatedAt: at,
    };
    this.repo.insert(deal);
    return deal;
  }

  /** 한쪽 동의. 양쪽 다 동의하면 confirmed. becameConfirmed=true 면 앱 서비스가 낙찰 후속 처리를 한다. */
  agree(deal: Deal, side: Side): { deal: Deal; becameConfirmed: boolean } {
    if (deal.status !== "pending") throw conflict("확정을 기다리는 거래가 아니에요.", "DEAL_NOT_PENDING");
    if (side === "worker") this.assertNoOverlap(deal);
    const at = iso(this.now());
    this.repo.setAgreed(deal.id, side, at);
    const after = this.get(deal.id);
    if (after.requesterAgreedAt && after.workerAgreedAt) {
      this.repo.setStatus(deal.id, "confirmed", at);
      return { deal: this.get(deal.id), becameConfirmed: true };
    }
    return { deal: after, becameConfirmed: false };
  }

  cancel(deal: Deal): Deal {
    if (deal.status !== "pending") throw conflict("확정을 기다리는 거래만 취소할 수 있어요.", "DEAL_NOT_PENDING");
    this.repo.setStatus(deal.id, "canceled", iso(this.now()));
    return this.get(deal.id);
  }

  cancelPendingForShift(shiftId: string): void {
    this.repo.cancelPendingForShift(shiftId, iso(this.now()));
  }

  /** 직접 제안 수락 → 바로 확정 */
  confirmFromOffer(offer: Offer): Deal {
    const at = iso(this.now());
    const deal: Deal = {
      id: newId("deal"),
      source: "offer",
      shiftId: offer.shiftId,
      bidId: null,
      offerId: offer.id,
      requesterId: offer.requesterId,
      workerId: offer.workerId,
      storeName: offer.storeName,
      date: offer.date,
      startTime: offer.startTime,
      endTime: offer.endTime,
      basePay: offer.basePay,
      extraPay: offer.extraPay,
      status: "confirmed",
      requesterAgreedAt: at,
      workerAgreedAt: at,
      confirmedAt: at,
      createdAt: at,
      updatedAt: at,
    };
    this.assertNoOverlap(deal);
    this.repo.insert(deal);
    return deal;
  }

  private assertNoOverlap(deal: Deal): void {
    if (this.repo.hasOverlap(deal.workerId, deal.date, deal.startTime, deal.endTime, deal.id)) {
      throw conflict("같은 시간에 이미 확정된 근무가 있어요.", "TIME_CONFLICT");
    }
  }
}
