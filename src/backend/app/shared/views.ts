// 응답 모양(DTO). 앱 서비스가 도메인 레코드에 다른 도메인 정보(이름·캐릭터 등)를 붙여 만든다.
import type { AuthUser } from "../../common/context.ts";
import type { Bid, BidOffer, Deal, Offer, Shift } from "../../domain/auction/index.ts";
import type { Profile } from "../../domain/member/index.ts";

export type PersonView = { id: string; name: string; character: string };

const person = (p: Profile | undefined, id: string): PersonView => ({
  id,
  name: p?.name ?? "(알 수 없음)",
  character: p?.character ?? "santa",
});

const workerView = (p: Profile | undefined, id: string) => ({
  ...person(p, id),
  trust: p?.trust ?? null,
  noShowCount: p?.noShowCount ?? 0,
  resume: p?.resume ?? null,
});

// ── 대타 공고 ──
export type ShiftView = Shift & {
  requester: PersonView;
  totalPay: number;
  /** 지금 새 지원·보상 변경이 되는지 */
  biddingOpen: boolean;
  isMine: boolean;
  /** 로그인한 근무자가 이 공고에 낸 지원 */
  myBidId: string | null;
};

export function shiftView(
  s: Shift,
  viewer: AuthUser | null,
  extra: { requester: Profile | undefined; biddingOpen: boolean; myBidId: string | null },
): ShiftView {
  const isMine = viewer?.id === s.requesterId;
  return {
    ...s,
    maxExtra: isMine ? s.maxExtra : null, // 상한은 요청자 본인만
    requester: person(extra.requester, s.requesterId),
    totalPay: s.basePay + s.extraPay,
    biddingOpen: extra.biddingOpen,
    isMine,
    myBidId: extra.myBidId,
  };
}

/** 지원 화면에 붙이는 공고 요약 (상한 없음) */
export type ShiftBrief = Pick<
  Shift,
  "id" | "storeName" | "date" | "startTime" | "endTime" | "breakMinutes" | "basePay" | "extraPay" | "negotiable" | "auctionDeadline" | "confirmBy" | "status"
> & { biddingOpen: boolean };

export const shiftBrief = (s: Shift, biddingOpen: boolean): ShiftBrief => ({
  id: s.id,
  storeName: s.storeName,
  date: s.date,
  startTime: s.startTime,
  endTime: s.endTime,
  breakMinutes: s.breakMinutes,
  basePay: s.basePay,
  extraPay: s.extraPay,
  negotiable: s.negotiable,
  auctionDeadline: s.auctionDeadline,
  confirmBy: s.confirmBy,
  status: s.status,
  biddingOpen,
});

// ── 지원 ──
export type BidView = Bid & { worker: ReturnType<typeof workerView> };

export const bidView = (b: Bid, worker: Profile | undefined): BidView => ({ ...b, worker: workerView(worker, b.workerId) });

export type BidDetailView = BidView & {
  offers: BidOffer[];
  shift: ShiftBrief;
  deal: { id: string; status: Deal["status"] } | null;
};

// ── 거래 ──
export type DealView = Deal & {
  totalPay: number;
  requester: PersonView;
  worker: PersonView;
  /** 내가 이 거래에서 어느 쪽인지 */
  myRole: "requester" | "worker";
  /** 확정되면 생기는 채팅방 */
  chatRoomId: string | null;
} & DealExtra;

/** 거래 화면(S12·A06·A07)에 바로 쓰는 공고·제안 정보. 직접 제안이면 region 은 null, 휴게는 0 */
export type DealExtra = {
  region: string | null;
  tasks: string | null;
  breakMinutes: number;
  /** 사장님 승인 시각 (협상 거래만, 없으면 null) */
  approvedAt: string | null;
};

export const dealView = (d: Deal, viewerId: string, profiles: Map<string, Profile>, chatRoomId: string | null, extra: DealExtra): DealView => ({
  ...d,
  ...extra,
  totalPay: d.basePay + d.extraPay,
  requester: person(profiles.get(d.requesterId), d.requesterId),
  worker: person(profiles.get(d.workerId), d.workerId),
  myRole: d.requesterId === viewerId ? "requester" : "worker",
  chatRoomId,
});

// ── 직접 제안 ──
export type OfferView = Offer & {
  totalPay: number;
  requester: PersonView;
  worker: PersonView;
  /** 수락되면 생기는 거래 */
  dealId: string | null;
};

export const offerView = (o: Offer, profiles: Map<string, Profile>, dealId: string | null): OfferView => ({
  ...o,
  totalPay: o.basePay + o.extraPay,
  requester: person(profiles.get(o.requesterId), o.requesterId),
  worker: person(profiles.get(o.workerId), o.workerId),
  dealId,
});
