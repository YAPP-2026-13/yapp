import type { AuthUser } from "../../common/context.ts";
import { conflict, forbidden } from "../../common/errors.ts";
import type { Tx } from "../../common/transaction.ts";
import type {
  ApplyInput,
  Bid,
  BidService,
  CounterOfferInput,
  DealService,
  ListApplicantsQuery,
  Shift,
  ShiftService,
  Side,
} from "../../domain/auction/index.ts";
import type { UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { EventBatch, Events } from "../shared/events.ts";
import type { Sweeper } from "../shared/sweeper.ts";
import { bidView, shiftBrief, type BidDetailView, type BidView } from "../shared/views.ts";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 지원(비공개 입찰)과 보상 협상 (S06·S07·S08·A05) */
export class BidAppService {
  constructor(
    private readonly shifts: ShiftService,
    private readonly bids: BidService,
    private readonly deals: DealService,
    private readonly users: UserService,
    private readonly events: Events,
    private readonly sweeper: Sweeper,
    private readonly tx: Tx,
  ) {}

  /** S06 지원 */
  apply(user: AuthUser, shiftId: string, input: ApplyInput): BidDetailView {
    this.sweeper.run();
    const out = this.events.batch();
    const { bid, shift } = this.tx(() => {
      const shift = this.shifts.get(shiftId);
      this.shifts.assertBiddingOpen(shift);
      const bid = this.bids.apply(shift, user.id, input);
      out.notify({
        userId: shift.requesterId,
        kind: "bid.created",
        text: `${shift.storeName}에 새 지원자가 있어요.`,
        link: `/shifts/${shift.id}/applicants`,
        refId: bid.id,
      });
      return { bid, shift: this.shifts.get(shiftId) };
    });
    // 비공개 입찰: 공개 토픽에는 지원자 수만
    out.emit(topics.shift(shiftId), "bid.created", { shiftId, applicantCount: shift.applicantCount });
    out.emit(topics.approval(shiftId), "bid.created", { shiftId, applicantCount: shift.applicantCount });
    out.flush();
    return this.detail(bid, shift);
  }

  /** S07 지원자 목록 (공고 주인만) */
  listForShift(user: AuthUser, shiftId: string, q: ListApplicantsQuery): BidView[] {
    this.sweeper.run();
    this.mustOwn(user, this.shifts.get(shiftId));
    const list = this.bids.listByShift(shiftId, q.sort);
    const profiles = this.users.profiles(list.map((b) => b.workerId));
    return list.map((b) => bidView(b, profiles.get(b.workerId)));
  }

  /** 근무자 내 지원 내역 */
  listMine(user: AuthUser): BidDetailView[] {
    this.sweeper.run();
    return this.bids.listByWorker(user.id).map((b) => this.detail(b, this.shifts.get(b.shiftId)));
  }

  /** S08(요청자)·A05(근무자) */
  get(user: AuthUser, bidId: string): BidDetailView {
    this.sweeper.run();
    const bid = this.bids.get(bidId);
    const shift = this.shifts.get(bid.shiftId);
    this.bids.sideOf(bid, shift, user.id);
    return this.detail(bid, shift);
  }

  counter(user: AuthUser, bidId: string, input: CounterOfferInput): BidDetailView {
    return this.negotiate(user, bidId, (bid, shift, side, out) => {
      const next = this.bids.counter(bid, shift, side, input);
      this.notifyOther(out, bid, shift, side, "offer.countered", `${shift.storeName} 대타에 새 보상 제안(${won(input.amount)})이 왔어요.`);
      out.emit(topics.shift(shift.id), "offer.countered", { shiftId: shift.id, bidId: bid.id, from: side });
      return next;
    });
  }

  accept(user: AuthUser, bidId: string): BidDetailView {
    return this.negotiate(user, bidId, (bid, shift, side, out) => {
      const next = this.bids.accept(bid, shift, side);
      this.notifyOther(out, bid, shift, side, "offer.accepted", `${shift.storeName} 대타 보상 ${won(next.agreedAmount!)}에 합의했어요.`);
      return next;
    });
  }

  reject(user: AuthUser, bidId: string): BidDetailView {
    return this.negotiate(user, bidId, (bid, shift, side, out) => {
      const next = this.bids.reject(bid, side);
      this.notifyOther(out, bid, shift, side, "offer.rejected", `상대가 ${shift.storeName} 대타 보상 제안을 거절했어요. 다시 제안할 수 있어요.`);
      return next;
    });
  }

  withdraw(user: AuthUser, bidId: string): BidDetailView {
    this.sweeper.run();
    const out = this.events.batch();
    const { bid, shift } = this.tx(() => {
      const bid = this.bids.get(bidId);
      const shift = this.shifts.get(bid.shiftId);
      if (this.bids.sideOf(bid, shift, user.id) !== "worker") throw forbidden("지원한 본인만 취소할 수 있어요.", "NOT_BID_OWNER");
      if (this.deals.isBidLocked(bidId)) throw conflict("최종 선택된 지원이에요. 거래 화면에서 거절해 주세요.", "BID_SELECTED");
      const next = this.bids.withdraw(bid);
      out.notify({ userId: shift.requesterId, kind: "bid.withdrawn", text: `${shift.storeName} 지원자 한 명이 지원을 취소했어요.`, link: `/shifts/${shift.id}/applicants`, refId: bid.id });
      return { bid: next, shift: this.shifts.get(bid.shiftId) };
    });
    out.emit(topics.shift(shift.id), "bid.withdrawn", { shiftId: shift.id, applicantCount: shift.applicantCount });
    out.flush();
    return this.detail(bid, shift);
  }

  private negotiate(user: AuthUser, bidId: string, fn: (bid: Bid, shift: Shift, side: Side, out: EventBatch) => Bid): BidDetailView {
    this.sweeper.run();
    const out = this.events.batch();
    const { bid, shift } = this.tx(() => {
      const bid = this.bids.get(bidId);
      const shift = this.shifts.get(bid.shiftId);
      const side = this.bids.sideOf(bid, shift, user.id);
      this.shifts.assertBiddingOpen(shift);
      return { bid: fn(bid, shift, side, out), shift };
    });
    out.flush();
    return this.detail(bid, shift);
  }

  private notifyOther(out: EventBatch, bid: Bid, shift: Shift, side: Side, kind: string, text: string) {
    const toWorker = side === "requester";
    out.notify({
      userId: toWorker ? bid.workerId : shift.requesterId,
      kind,
      text,
      link: toWorker ? `/bids/${bid.id}/negotiate` : `/applicants/${bid.id}`,
      refId: bid.id,
    });
  }

  private mustOwn(user: AuthUser, shift: Shift): void {
    if (shift.requesterId !== user.id) throw forbidden("내가 올린 대타에서만 할 수 있어요.", "NOT_SHIFT_OWNER");
  }

  private detail(bid: Bid, shift: Shift): BidDetailView {
    const deal = this.deals.latestOfBid(bid.id);
    return {
      ...bidView(bid, this.users.profiles([bid.workerId]).get(bid.workerId)),
      offers: this.bids.offers(bid.id),
      shift: shiftBrief(shift, this.shifts.isBiddingOpen(shift)),
      deal: deal ? { id: deal.id, status: deal.status } : null,
    };
  }
}
