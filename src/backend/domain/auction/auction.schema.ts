// auction 도메인: 대타 협상(shift) · 지원과 보상 협상(bid) · 사장님 승인 링크(approval) · 거래(deal) · 직접 제안(offer)
// 입력 스키마(zod)와 저장 레코드 타입. 응답 모양(DTO)은 app 레이어가 만든다.
import { z } from "zod";
import { zCsv, zDate, zDateTime, zTime, zWon } from "../../common/validation.ts";

export type Side = "requester" | "worker";

// ── shift ──
export const CATEGORIES = ["카페", "음식점", "판매", "행사", "기타"] as const;
export const SHIFT_STATUSES = ["open", "selected", "won", "unsold", "expired", "canceled"] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

/** 2026년 최저시급 */
export const MIN_WAGE = 10_320;

const shiftFields = {
  storeName: z.string().trim().min(1, "사업장명을 입력해 주세요").max(50),
  address: z.string().trim().min(1, "위치를 입력해 주세요").max(100),
  region: z.string().trim().min(1, "동네를 입력해 주세요").max(30),
  category: z.enum(CATEGORIES),
  date: zDate,
  startTime: zTime,
  endTime: zTime,
  breakMinutes: z.number().int().min(0).max(240).default(0),
  tasks: z.string().trim().max(200).nullish(),
  requiredExperience: z.string().trim().max(100).nullish(),
  /** 필요한 경력(개월). 안 주면 requiredExperience 글("6개월 이상", "1년")에서 뽑는다 */
  requiredMonths: z.number().int().min(0).max(600).nullish(),
  basePay: zWon,
  extraPay: zWon,
  maxExtra: zWon.nullish(),
  negotiable: z.boolean().default(true),
  auctionDeadline: zDateTime,
  confirmBy: zDateTime,
  earlyConfirm: z.boolean().default(true), // 옵션 없앰: 언제나 확정 가능 (컬럼은 기존 데이터 때문에 남겨 둠)
  notes: z.string().trim().max(500).nullish(),
  /** 가게 좌표 (지도). 둘 다 주거나 둘 다 비운다 */
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
};

export const createShiftSchema = z.object(shiftFields);
export type CreateShiftInput = z.infer<typeof createShiftSchema>;

// 수정은 보낸 값만 바꾼다. zod 4 에서 partial() 은 default 를 그대로 채우므로 default 없는 필드로 바꿔 끼운다.
export const updateShiftSchema = z
  .object({
    ...shiftFields,
    breakMinutes: z.number().int().min(0).max(240),
    negotiable: z.boolean(),
    earlyConfirm: z.boolean(),
  })
  .partial();
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;

export const listShiftsQuery = z.object({
  region: z.string().trim().optional(),
  category: zCsv, // "카페,판매"
  date: zDate.optional(),
  minTotal: z.coerce.number().int().min(0).optional(),
  negotiable: z.enum(["true", "false"]).optional(),
  status: z.enum(SHIFT_STATUSES).optional(), // 기본: open
  mine: z.enum(["true", "false"]).optional(), // 요청자 본인 공고 (모든 상태)
  // ── S02 필터 ──
  /** 근무 시간대: [startHour, endHour) 와 겹치는 공고 (0~24시, 자정 넘김 근무 포함) */
  startHour: z.coerce.number().int().min(0).max(24).optional(),
  endHour: z.coerce.number().int().min(0).max(24).optional(),
  /** 기본 급여 범위 */
  minBase: z.coerce.number().int().min(0).optional(),
  maxBase: z.coerce.number().int().min(0).optional(),
  /** 추가 보상: hasExtra=true 면 0원 초과, minExtra 면 그 이상 */
  hasExtra: z.enum(["true", "false"]).optional(),
  minExtra: z.coerce.number().int().min(0).optional(),
  /** 내 경력(개월): 필요한 경력이 이 이하(또는 무관)인 공고만 */
  career: z.coerce.number().int().min(0).optional(),
  /** 긴급: 협상 마감이 N시간 안에 오는 공고 */
  urgentHours: z.coerce.number().min(0.5).max(72).optional(),
  /** 내 위치 "lat,lng" — radiusKm 거리 필터와 sort=distance 에 쓴다 */
  near: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, "near 는 lat,lng 형식이어야 해요")
    .transform((s) => {
      const [lat, lng] = s.split(",").map(Number);
      return { lat: lat!, lng: lng! };
    })
    .optional(),
  radiusKm: z.coerce.number().positive().max(100).optional(),
  /** latest · total(총 보상) · deadline(마감 임박) · hourly(시급) · distance(가까운 순, near 필요) */
  sort: z.enum(["latest", "total", "deadline", "hourly", "distance"]).default("latest"),
});
export type ListShiftsQuery = z.infer<typeof listShiftsQuery>;

export type Shift = {
  id: string;
  requesterId: string;
  storeName: string;
  address: string;
  region: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  tasks: string | null;
  requiredExperience: string | null;
  /** 필요한 경력(개월), null = 무관 */
  requiredMonths: number | null;
  basePay: number;
  extraPay: number;
  /** 요청자 비공개 상한 — 응답 전에 app 레이어가 가린다 */
  maxExtra: number | null;
  negotiable: boolean;
  auctionDeadline: string;
  confirmBy: string;
  earlyConfirm: boolean;
  notes: string | null;
  /** 가게 좌표 (없으면 null) */
  lat: number | null;
  lng: number | null;
  status: ShiftStatus;
  /** 철회 안 한 지원 수 */
  applicantCount: number;
  createdAt: string;
  updatedAt: string;
};

// ── bid ──
export const applySchema = z.object({
  /** 희망 추가 보상. 빼면 공고의 추가 보상 그대로 지원 */
  amount: zWon.optional(),
  message: z.string().trim().max(300).nullish(),
});
export type ApplyInput = z.infer<typeof applySchema>;

export const counterOfferSchema = z.object({
  amount: zWon,
  reason: z.string().trim().max(200).nullish(),
});
export type CounterOfferInput = z.infer<typeof counterOfferSchema>;

export const listApplicantsQuery = z.object({
  sort: z.enum(["amount", "latest", "approved"]).default("latest"),
});
export type ListApplicantsQuery = z.infer<typeof listApplicantsQuery>;

export type BidStatus = "active" | "withdrawn" | "won" | "lost";
export type OwnerApproval = "pending" | "approved" | "rejected";

export type BidOffer = {
  id: number;
  fromRole: Side;
  amount: number;
  reason: string | null;
  status: "pending" | "accepted" | "rejected" | "superseded";
  createdAt: string;
};

export type Bid = {
  id: string;
  shiftId: string;
  workerId: string;
  message: string | null;
  /** 마지막으로 제안된 추가 보상 */
  amount: number;
  /** 양쪽이 합의한 추가 보상 (없으면 협상 중) */
  agreedAmount: number | null;
  ownerApproval: OwnerApproval;
  status: BidStatus;
  offerCount: number;
  pendingOffer: { id: number; fromRole: Side; amount: number } | null;
  /** 지금 응답해야 하는 쪽 (협상 중일 때만) */
  turn: Side | null;
  createdAt: string;
  updatedAt: string;
};

// ── approval (사장님 링크) ──
export const createLinkSchema = z
  .object({
    /** 링크 유효 시간. 빼면 근무 확정 기한까지 (이미 지났으면 24시간) */
    expiresInHours: z.number().min(0.01).max(24 * 14).optional(),
  })
  .default({});
export type CreateLinkInput = z.infer<typeof createLinkSchema>;

export const decisionsSchema = z
  .object({
    approve: z.array(z.string()).default([]),
    reject: z.array(z.string()).default([]),
  })
  .refine((v) => v.approve.length + v.reject.length > 0, { message: "승인하거나 거절할 지원자를 골라 주세요" })
  .refine((v) => !v.approve.some((id) => v.reject.includes(id)), { message: "같은 지원자를 승인과 거절에 함께 넣을 수 없어요" });
export type DecisionsInput = z.infer<typeof decisionsSchema>;

export type ApprovalLink = {
  token: string;
  shiftId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

// ── deal ──
export const selectSchema = z.object({ bidId: z.string().min(1) });
export type SelectInput = z.infer<typeof selectSchema>;

export const DEAL_STATUSES = ["pending", "confirmed", "canceled", "expired"] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

/** 노쇼 보증금 상태: none(예치 전) → held → refunded | forfeited */
export type DepositStatus = "none" | "held" | "refunded" | "forfeited";
/** 확정 거래의 결과 */
export type DealOutcome = "completed" | "no_show";

/** 노쇼 보증금 = 기본 급여의 절반, 100원 단위 버림 */
export const noShowDepositOf = (basePay: number): number => Math.floor(basePay / 2 / 100) * 100;

export const listDealsQuery = z.object({ status: z.enum(DEAL_STATUSES).optional() });
export type ListDealsQuery = z.infer<typeof listDealsQuery>;

export type Deal = {
  id: string;
  source: "auction" | "offer";
  shiftId: string | null;
  bidId: string | null;
  offerId: string | null;
  requesterId: string;
  workerId: string;
  storeName: string;
  date: string;
  startTime: string;
  endTime: string;
  basePay: number;
  extraPay: number;
  status: DealStatus;
  requesterAgreedAt: string | null;
  workerAgreedAt: string | null;
  confirmedAt: string | null;
  /** 노쇼 보증금 (요청자가 확정할 때 예치) */
  depositAmount: number;
  depositStatus: DepositStatus;
  outcome: DealOutcome | null;
  completedAt: string | null;
  noShowAt: string | null;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// ── offer (직접 제안) ──
/**
 * S15 근무 제안. shiftId를 주면 내 대타 공고 조건(사업장·날짜·기본 급여·업무)을 그대로 쓰고,
 * 없으면 새 근무 조건(storeName·date·basePay)을 직접 적는다.
 */
export const createOfferSchema = z
  .object({
    workerId: z.string().min(1),
    shiftId: z.string().min(1).nullish(),
    storeName: z.string().trim().min(1).max(50).optional(),
    date: zDate.optional(),
    startTime: zTime,
    endTime: zTime,
    tasks: z.string().trim().max(200).nullish(),
    basePay: zWon.optional(),
    extraPay: zWon.default(0),
    message: z.string().trim().max(300).nullish(),
  })
  .refine((v) => v.shiftId || (v.storeName && v.date && v.basePay !== undefined), {
    message: "내 대타를 고르거나 사업장, 날짜, 기본 급여를 적어 주세요",
  });
export type CreateOfferInput = z.infer<typeof createOfferSchema>;

export const OFFER_STATUSES = ["pending", "accepted", "rejected", "canceled"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const listOffersQuery = z.object({ status: z.enum(OFFER_STATUSES).optional() });
export type ListOffersQuery = z.infer<typeof listOffersQuery>;

export type Offer = {
  id: string;
  requesterId: string;
  workerId: string;
  shiftId: string | null;
  storeName: string;
  date: string;
  startTime: string;
  endTime: string;
  tasks: string | null;
  basePay: number;
  extraPay: number;
  message: string | null;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
};
