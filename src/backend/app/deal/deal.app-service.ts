import type { AuthUser } from "../../common/context.ts";
import { forbidden } from "../../common/errors.ts";
import type { Tx } from "../../common/transaction.ts";
import type { BidService, Deal, DealService, ListDealsQuery, OfferService, SelectInput, ShiftService } from "../../domain/auction/index.ts";
import type { ChatService } from "../../domain/chat/index.ts";
import type { UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { EventBatch, Events } from "../shared/events.ts";
import type { Sweeper } from "../shared/sweeper.ts";
import { dealView, type DealExtra, type DealView } from "../shared/views.ts";

const won = (n: number) => n.toLocaleString("ko-KR");
/** 거래 상세 화면 (A07-a) */
const dealLink = (dealId: string) => `/result/won?deal=${dealId}`;

/**
 * 최종 선택(S11) → 양쪽 동의(S12 요청자·A06 근무자) → 낙찰(A07-a)
 * 확정되면: 공고 won, 낙찰 지원 won, 나머지 lost(A07-d), 채팅방 열림
 */
export class DealAppService {
  constructor(
    private readonly shifts: ShiftService,
    private readonly bids: BidService,
    private readonly deals: DealService,
    private readonly chat: ChatService,
    private readonly users: UserService,
    private readonly events: Events,
    private readonly sweeper: Sweeper,
    private readonly tx: Tx,
    private readonly offers: OfferService,
  ) {}

  select(user: AuthUser, shiftId: string, input: SelectInput): DealView {
    this.sweeper.run();
    const out = this.events.batch();
    const deal = this.tx(() => {
      const shift = this.shifts.get(shiftId);
      if (shift.requesterId !== user.id) throw forbidden("내가 올린 대타에서만 할 수 있어요.", "NOT_SHIFT_OWNER");
      this.shifts.assertOpen(shift);
      const bid = this.bids.get(input.bidId);
      const extra = this.bids.settleForSelection(bid, shift);
      this.shifts.markSelected(shift);
      const deal = this.deals.openFromBid(shift, bid, extra);
      out.notify({ userId: bid.workerId, kind: "deal.selected", text: `${shift.storeName} 대타에 최종 선택됐어요. 조건을 확인해 주세요.`, link: `/bids/${bid.id}/final`, refId: deal.id });
      return deal;
    });
    out.emit(topics.shift(shiftId), "deal.selected", { shiftId, dealId: deal.id });
    out.flush();
    return this.view(deal, user);
  }

  list(user: AuthUser, q: ListDealsQuery): DealView[] {
    this.sweeper.run();
    return this.views(this.deals.listForUser(user.id, q.status), user);
  }

  get(user: AuthUser, id: string): DealView {
    this.sweeper.run();
    const deal = this.deals.get(id);
    this.deals.sideOf(deal, user.id);
    return this.view(deal, user);
  }

  /** 동의. 양쪽 다 동의하면 확정 = 낙찰 */
  confirm(user: AuthUser, id: string): DealView {
    this.sweeper.run();
    const out = this.events.batch();
    const deal = this.tx(() => {
      const deal = this.deals.get(id);
      const side = this.deals.sideOf(deal, user.id);
      const r = this.deals.agree(deal, side);
      if (r.becameConfirmed) this.finalize(r.deal, out);
      else {
        out.notify({
          userId: side === "requester" ? deal.workerId : deal.requesterId,
          kind: "deal.agreed",
          text: `상대가 ${deal.storeName} 거래 조건에 동의했어요. 이제 내 차례예요.`,
          link: side === "requester" ? `/bids/${deal.bidId}/final` : `/shifts/${deal.shiftId}/confirm`,
          refId: deal.id,
        });
      }
      return r.deal;
    });
    out.flush();
    return this.view(deal, user);
  }

  /**
   * 거래 취소.
   * - 확정 대기: A06 근무자 거절·요청자 선택 취소. 공고는 다시 고를 수 있게 돌아가고, 예치한 보증금은 돌려준다.
   * - 확정 뒤: 요청자만. 노쇼 보증금은 근무자에게 간다(보상). 공고도 취소로 닫는다.
   */
  cancel(user: AuthUser, id: string): DealView {
    this.sweeper.run();
    const current = this.deals.get(id);
    if (current.status === "confirmed") return this.cancelConfirmed(user, current.id);
    const out = this.events.batch();
    const deal = this.tx(() => {
      const deal = this.deals.get(id);
      const side = this.deals.sideOf(deal, user.id);
      const canceled = this.deals.cancel(deal);
      if (deal.shiftId) this.shifts.reopen(deal.shiftId);
      if (deal.bidId && side === "worker") this.bids.markWithdrawn(deal.bidId);
      out.notify({
        userId: side === "worker" ? deal.requesterId : deal.workerId,
        kind: "deal.canceled",
        text: side === "worker" ? `${deal.storeName} 최종 선택을 근무자가 거절했어요. 다른 지원자를 골라 주세요.` : `요청자가 ${deal.storeName} 최종 선택을 취소했어요.`,
        link: side === "worker" && deal.shiftId ? `/shifts/${deal.shiftId}/select` : null,
        refId: deal.id,
      });
      return canceled;
    });
    if (deal.shiftId) out.emit(topics.shift(deal.shiftId), "deal.canceled", { shiftId: deal.shiftId, dealId: deal.id });
    out.flush();
    return this.view(deal, user);
  }

  /** 근무 완료 확인 (양쪽 누구나) → 요청자에게 노쇼 보증금 환불 */
  complete(user: AuthUser, id: string): DealView {
    const out = this.events.batch();
    const deal = this.tx(() => {
      const deal = this.deals.get(id);
      this.deals.sideOf(deal, user.id);
      const done = this.deals.complete(deal);
      const refund = done.depositStatus === "refunded" ? ` 노쇼 보증금 ${won(done.depositAmount)}원을 돌려드렸어요.` : "";
      out.notify({ userId: deal.requesterId, kind: "deal.completed", text: `${deal.storeName} 근무가 끝났어요.${refund}`, link: dealLink(deal.id), refId: deal.id });
      out.notify({ userId: deal.workerId, kind: "deal.completed", text: `${deal.storeName} 근무 완료를 확인했어요. 수고했어요.`, link: dealLink(deal.id), refId: deal.id });
      this.emitDeal(out, done, "deal.completed");
      return done;
    });
    out.flush();
    return this.view(deal, user);
  }

  /** 근무자 노쇼 신고 (요청자만) → 보증금 전액 환불 + 근무자 제재(노쇼 횟수·신뢰도) */
  reportNoShow(user: AuthUser, id: string): DealView {
    const out = this.events.batch();
    const deal = this.tx(() => {
      const deal = this.deals.get(id);
      if (this.deals.sideOf(deal, user.id) !== "requester") throw forbidden("노쇼 신고는 요청자만 할 수 있어요.", "NOT_REQUESTER");
      const reported = this.deals.reportNoShow(deal);
      this.users.recordNoShow(deal.workerId);
      out.notify({
        userId: deal.workerId,
        kind: "deal.no_show",
        text: `요청자가 ${deal.storeName} 근무에 노쇼를 신고했어요. 노쇼 기록이 남고 신뢰도가 내려가요.`,
        link: dealLink(deal.id),
        refId: deal.id,
      });
      out.notify({
        userId: deal.requesterId,
        kind: "deal.no_show",
        text: `${deal.storeName} 노쇼 신고를 접수했어요. 보증금 ${won(reported.depositAmount)}원을 돌려드렸어요.`,
        link: dealLink(deal.id),
        refId: deal.id,
      });
      this.emitDeal(out, reported, "deal.no_show");
      return reported;
    });
    out.flush();
    return this.view(deal, user);
  }

  /** 확정 뒤 요청자 취소 → 보증금은 근무자에게, 공고는 취소로 닫힌다 */
  private cancelConfirmed(user: AuthUser, id: string): DealView {
    const out = this.events.batch();
    const deal = this.tx(() => {
      const deal = this.deals.get(id);
      if (this.deals.sideOf(deal, user.id) !== "requester") throw forbidden("확정된 거래는 요청자만 취소할 수 있어요. 채팅으로 요청자와 이야기해 주세요.", "NOT_REQUESTER");
      const canceled = this.deals.cancelConfirmed(deal);
      if (deal.shiftId) this.shifts.markCanceledAfterWon(deal.shiftId);
      const forfeited = canceled.depositStatus === "forfeited";
      const amount = won(canceled.depositAmount);
      out.notify({ userId: deal.workerId, kind: "deal.canceled", text: `요청자가 확정된 ${deal.storeName} 거래를 취소했어요.${forfeited ? ` 노쇼 보증금 ${amount}원을 보상으로 드려요.` : ""}`, link: dealLink(deal.id), refId: deal.id });
      out.notify({ userId: deal.requesterId, kind: "deal.canceled", text: `확정된 ${deal.storeName} 거래를 취소했어요.${forfeited ? ` 노쇼 보증금 ${amount}원은 근무자에게 보상으로 가요.` : ""}`, link: dealLink(deal.id), refId: deal.id });
      this.emitDeal(out, canceled, "deal.canceled");
      out.emit(topics.market, "stats.updated", null);
      return canceled;
    });
    out.flush();
    return this.view(deal, user);
  }

  /** 공고 토픽(있으면) + 두 당사자 user 토픽으로 거래 변화를 알린다 */
  private emitDeal(out: EventBatch, deal: Deal, event: string): void {
    const data = { shiftId: deal.shiftId, dealId: deal.id, depositStatus: deal.depositStatus, outcome: deal.outcome };
    if (deal.shiftId) out.emit(topics.shift(deal.shiftId), event, data);
  }

  private finalize(deal: Deal, out: EventBatch): void {
    const room = this.chat.openRoom(deal.id, deal.requesterId, deal.workerId);
    if (deal.shiftId) {
      this.shifts.markWon(deal.shiftId);
      const losers = this.bids.listByShift(deal.shiftId).filter((b) => b.status === "active" && b.id !== deal.bidId);
      this.bids.markWinner(deal.shiftId, deal.bidId);
      for (const b of losers) {
        out.notify({ userId: b.workerId, kind: "deal.lost", text: `${deal.storeName} 대타는 다른 지원자에게 확정됐어요.`, link: "/result/lost", refId: deal.shiftId });
      }
      out.emit(topics.shift(deal.shiftId), "deal.confirmed", { shiftId: deal.shiftId, dealId: deal.id });
    }
    for (const userId of [deal.requesterId, deal.workerId]) {
      out.notify({ userId, kind: "deal.won", text: `${deal.storeName} 대타 거래가 확정됐어요. 채팅으로 인사해 보세요.`, link: `/chat/${room.id}`, refId: deal.id });
    }
    out.emit(topics.market, "stats.updated", null);
  }

  private view(deal: Deal, user: AuthUser): DealView {
    return this.views([deal], user)[0]!;
  }

  private views(list: Deal[], user: AuthUser): DealView[] {
    const profiles = this.users.profiles(list.flatMap((d) => [d.requesterId, d.workerId]));
    return list.map((d) => dealView(d, user.id, profiles, this.chat.roomIdOfDeal(d.id), this.extra(d)));
  }

  /** 공고(경매)·제안(직접 제안)에서 지역·업무·휴게·승인 시각을 붙인다 */
  private extra(d: Deal): DealExtra {
    if (d.shiftId) {
      const s = this.shifts.get(d.shiftId);
      return { region: s.region, tasks: s.tasks, breakMinutes: s.breakMinutes, approvedAt: d.bidId ? this.bids.approvedAt(d.bidId) : null };
    }
    const o = d.offerId ? this.offers.get(d.offerId) : null;
    return { region: null, tasks: o?.tasks ?? null, breakMinutes: 0, approvedAt: null };
  }
}
