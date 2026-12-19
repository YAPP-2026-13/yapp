import { iso, type Clock } from "../../common/clock.ts";
import { conflict, forbidden, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import { noShowDepositOf, type Bid, type Deal, type DealStatus, type Offer, type Shift, type Side } from "./auction.schema.ts";
import type { DealRepository } from "./deal.repository.ts";

/**
 * 거래. 경매: 최종 선택 → pending → 양쪽 동의(S12 요청자, A06 근무자) → confirmed (낙찰)
 *                                   └ 취소 → canceled, 확정 기한 넘김 → expired
 * 직접 제안: 근무자가 수락하면 바로 confirmed.
 *
 * 노쇼 보증금(기본 급여의 절반): 요청자가 동의(S12)할 때 held. 직접 제안은 수락돼 거래가 생길 때 held.
 *   확정 뒤 근무 완료(complete) → refunded, 노쇼 신고(reportNoShow) → refunded, 요청자 취소(cancelConfirmed) → forfeited(근무자에게)
 *   확정 전 취소·만료 → (예치했으면) refunded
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
      ...this.depositFields(shift.basePay, "none"),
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
    // 요청자 동의 = 추가 보상 + 노쇼 보증금 예치 (테스트 결제)
    if (side === "requester" && deal.depositStatus === "none") this.repo.setDepositStatus(deal.id, "held", at);
    const after = this.get(deal.id);
    if (after.requesterAgreedAt && after.workerAgreedAt) {
      this.repo.setStatus(deal.id, "confirmed", at);
      return { deal: this.get(deal.id), becameConfirmed: true };
    }
    return { deal: after, becameConfirmed: false };
  }

  cancel(deal: Deal): Deal {
    if (deal.status !== "pending") throw conflict("확정을 기다리는 거래만 취소할 수 있어요.", "DEAL_NOT_PENDING");
    const at = iso(this.now());
    this.repo.setStatus(deal.id, "canceled", at);
    if (deal.depositStatus === "held") this.repo.setDepositStatus(deal.id, "refunded", at);
    return this.get(deal.id);
  }

  /** 확정 거래가 아직 결과 없이 진행 중인지 (완료·노쇼·확정 후 취소 전) */
  assertOngoing(deal: Deal): void {
    if (deal.status !== "confirmed") throw conflict("확정된 거래에서만 할 수 있어요.", "DEAL_NOT_CONFIRMED");
    if (deal.outcome) throw conflict("이미 결과가 정해진 거래예요.", "DEAL_SETTLED");
  }

  /**
   * 근무 완료 → 보증금 환불.
   * TODO: 원래는 근무 시작 시각(date + startTime)이 지난 뒤에만 된다. 시연을 위해 지금은 확정 거래면 언제든 된다.
   */
  complete(deal: Deal): Deal {
    this.assertOngoing(deal);
    this.repo.setOutcome(deal.id, "completed", this.settled(deal, "refunded"), iso(this.now()));
    return this.get(deal.id);
  }

  /** 근무자 노쇼 → 요청자에게 보증금 전액 환불 (근무자 제재는 앱 서비스가 member 도메인에) */
  reportNoShow(deal: Deal): Deal {
    this.assertOngoing(deal);
    this.repo.setOutcome(deal.id, "no_show", this.settled(deal, "refunded"), iso(this.now()));
    return this.get(deal.id);
  }

  /** 확정 뒤 요청자가 취소 → 보증금은 근무자에게 (보상) */
  cancelConfirmed(deal: Deal): Deal {
    this.assertOngoing(deal);
    const at = iso(this.now());
    this.repo.setStatus(deal.id, "canceled", at);
    this.repo.setDepositStatus(deal.id, this.settled(deal, "forfeited"), at);
    return this.get(deal.id);
  }

  /** 예치한 보증금만 정산 상태로 바꾼다 (예치 전이면 그대로) */
  private settled(deal: Deal, to: "refunded" | "forfeited"): Deal["depositStatus"] {
    return deal.depositStatus === "held" ? to : deal.depositStatus;
  }

  private depositFields(basePay: number, depositStatus: Deal["depositStatus"]) {
    return { depositAmount: noShowDepositOf(basePay), depositStatus, outcome: null, completedAt: null, noShowAt: null, canceledAt: null };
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
      ...this.depositFields(offer.basePay, "held"),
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
