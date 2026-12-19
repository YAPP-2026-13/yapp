import type { AuthUser } from "../../common/context.ts";
import { forbidden, notFound } from "../../common/errors.ts";
import type { Tx } from "../../common/transaction.ts";
import type {
  BidService,
  CreateOfferInput,
  DealService,
  ListOffersQuery,
  Offer,
  OfferService,
  ShiftService,
} from "../../domain/auction/index.ts";
import type { ChatService } from "../../domain/chat/index.ts";
import type { AvailabilityService, UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { Events } from "../shared/events.ts";
import type { Sweeper } from "../shared/sweeper.ts";
import { offerView, type OfferView } from "../shared/views.ts";

/** 직접 제안 (S15 요청자 → 근무자, S13 받은 제안). 수락하면 바로 확정 거래 + 채팅방. */
export class OfferAppService {
  constructor(
    private readonly offers: OfferService,
    private readonly shifts: ShiftService,
    private readonly bids: BidService,
    private readonly deals: DealService,
    private readonly chat: ChatService,
    private readonly users: UserService,
    private readonly availability: AvailabilityService,
    private readonly events: Events,
    private readonly sweeper: Sweeper,
    private readonly tx: Tx,
  ) {}

  create(user: AuthUser, input: CreateOfferInput): OfferView {
    this.sweeper.run();
    const out = this.events.batch();
    const offer = this.tx(() => {
      // 역할을 요청자로 바꾼 근무자에게도 제안할 수 있다 (가능 시간이나 이력서가 있으면)
      this.users.get(input.workerId);
      if (input.workerId === user.id) throw forbidden("나에게는 제안할 수 없어요.", "SELF_OFFER");
      if (!this.availability.find(input.workerId) && !this.users.hasResume(input.workerId)) throw notFound("근무자를 찾을 수 없어요.", "WORKER_NOT_FOUND");
      let shift = null;
      if (input.shiftId) {
        shift = this.shifts.get(input.shiftId);
        if (shift.requesterId !== user.id) throw forbidden("내가 올린 대타에서만 할 수 있어요.", "NOT_SHIFT_OWNER");
      }
      const date = shift?.date ?? input.date!;
      this.availability.assertWithin(input.workerId, date, input.startTime, input.endTime);
      const offer = this.offers.create(user.id, input, shift);
      out.notify({ userId: offer.workerId, kind: "offer.received", text: `${user.name} 님이 ${offer.storeName} 근무를 제안했어요.`, link: "/deals", refId: offer.id });
      return offer;
    });
    out.flush();
    return this.view(offer);
  }

  list(user: AuthUser, q: ListOffersQuery): OfferView[] {
    const list = this.offers.listFor(user.id, q.status);
    const profiles = this.users.profiles(list.flatMap((o) => [o.requesterId, o.workerId]));
    return list.map((o) => offerView(o, profiles, this.deals.ofOffer(o.id)?.id ?? null));
  }

  get(user: AuthUser, id: string): OfferView {
    const offer = this.offers.get(id);
    this.offers.assertParty(offer, user.id);
    return this.view(offer);
  }

  /** 수락 → 확정 거래 + 채팅방. 내 공고로 제안한 거면 그 경매도 낙찰로 끝난다. */
  accept(user: AuthUser, id: string): OfferView {
    this.sweeper.run();
    const out = this.events.batch();
    const offer = this.tx(() => {
      const offer = this.offers.get(id);
      if (offer.shiftId) this.shifts.assertOpen(this.shifts.get(offer.shiftId));
      const accepted = this.offers.accept(offer, user.id);
      const deal = this.deals.confirmFromOffer(accepted);
      const room = this.chat.openRoom(deal.id, deal.requesterId, deal.workerId);
      if (accepted.shiftId) {
        const losers = this.bids.listByShift(accepted.shiftId).filter((b) => b.status === "active");
        this.shifts.markWon(accepted.shiftId);
        this.bids.markWinner(accepted.shiftId, null);
        for (const b of losers) {
          out.notify({ userId: b.workerId, kind: "deal.lost", text: `${accepted.storeName} 대타는 다른 근무자에게 확정됐어요.`, link: "/result/lost", refId: accepted.shiftId });
        }
        out.emit(topics.shift(accepted.shiftId), "deal.confirmed", { shiftId: accepted.shiftId, dealId: deal.id });
      }
      out.notify({ userId: accepted.requesterId, kind: "offer.accepted", text: `${user.name} 님이 ${accepted.storeName} 근무 제안을 수락했어요. 채팅으로 인사해 보세요.`, link: `/chat/${room.id}`, refId: deal.id });
      out.emit(topics.market, "stats.updated", null);
      return accepted;
    });
    out.flush();
    return this.view(offer);
  }

  reject(user: AuthUser, id: string): OfferView {
    const out = this.events.batch();
    const offer = this.tx(() => {
      const o = this.offers.reject(this.offers.get(id), user.id);
      out.notify({ userId: o.requesterId, kind: "offer.rejected", text: `${user.name} 님이 ${o.storeName} 근무 제안을 거절했어요.`, refId: o.id });
      return o;
    });
    out.flush();
    return this.view(offer);
  }

  cancel(user: AuthUser, id: string): OfferView {
    const out = this.events.batch();
    const offer = this.tx(() => {
      const o = this.offers.cancel(this.offers.get(id), user.id);
      out.notify({ userId: o.workerId, kind: "offer.canceled", text: `${user.name} 님이 ${o.storeName} 근무 제안을 취소했어요.`, link: "/deals", refId: o.id });
      return o;
    });
    out.flush();
    return this.view(offer);
  }

  private view(o: Offer): OfferView {
    return offerView(o, this.users.profiles([o.requesterId, o.workerId]), this.deals.ofOffer(o.id)?.id ?? null);
  }
}
