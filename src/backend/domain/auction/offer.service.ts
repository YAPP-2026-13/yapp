import { iso, type Clock } from "../../common/clock.ts";
import { conflict, forbidden, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import type { CreateOfferInput, Offer, OfferStatus, Shift } from "./auction.schema.ts";
import type { OfferRepository } from "./offer.repository.ts";
import { assertMinWage } from "./shift.service.ts";

/** 직접 제안 (S15): 요청자 → 근무자. 상태: pending → accepted | rejected | canceled */
export class OfferService {
  constructor(
    private readonly repo: OfferRepository,
    private readonly now: Clock,
  ) {}

  get(id: string): Offer {
    const offer = this.repo.findById(id);
    if (!offer) throw notFound("제안을 찾을 수 없어요.", "OFFER_NOT_FOUND");
    return offer;
  }

  /** 내가 보냈거나 받은 제안 (역할을 바꿔도 받은 제안은 계속 보인다) */
  listFor(userId: string, status?: OfferStatus): Offer[] {
    return this.repo.listFor(userId, status);
  }

  /** shift를 주면 그 공고 조건을 기본값으로 쓴다 */
  create(requesterId: string, input: CreateOfferInput, shift: Shift | null): Offer {
    if (shift && shift.status !== "open") throw conflict("진행 중인 내 대타 공고만 제안에 쓸 수 있어요.", "SHIFT_NOT_OPEN");
    const storeName = shift?.storeName ?? input.storeName!;
    const date = shift?.date ?? input.date!;
    const basePay = input.basePay ?? shift?.basePay ?? 0;
    assertMinWage(basePay, input.startTime, input.endTime, 0);
    const at = iso(this.now());
    const offer: Offer = {
      id: newId("ofr"),
      requesterId,
      workerId: input.workerId,
      shiftId: shift?.id ?? null,
      storeName,
      date,
      startTime: input.startTime,
      endTime: input.endTime,
      tasks: input.tasks ?? shift?.tasks ?? null,
      basePay,
      extraPay: input.extraPay,
      message: input.message ?? null,
      status: "pending",
      createdAt: at,
      updatedAt: at,
    };
    this.repo.insert(offer);
    return offer;
  }

  assertParty(offer: Offer, userId: string): void {
    if (offer.requesterId !== userId && offer.workerId !== userId) throw forbidden("내 제안이 아니에요.");
  }

  accept(offer: Offer, workerId: string): Offer {
    return this.decide(offer, workerId, "worker", "accepted");
  }

  reject(offer: Offer, workerId: string): Offer {
    return this.decide(offer, workerId, "worker", "rejected");
  }

  cancel(offer: Offer, requesterId: string): Offer {
    return this.decide(offer, requesterId, "requester", "canceled");
  }

  private decide(offer: Offer, userId: string, as: "requester" | "worker", status: OfferStatus): Offer {
    const owner = as === "worker" ? offer.workerId : offer.requesterId;
    if (owner !== userId) throw forbidden(as === "worker" ? "제안받은 근무자만 할 수 있어요." : "제안한 요청자만 할 수 있어요.");
    if (offer.status !== "pending") throw conflict("이미 처리된 제안이에요.", "OFFER_NOT_PENDING");
    this.repo.setStatus(offer.id, status, iso(this.now()));
    return this.get(offer.id);
  }
}
