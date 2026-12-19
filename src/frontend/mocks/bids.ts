// S07 지원자 목록 · S08 지원자 상세(요청자) · A05 보상 협상(근무자) 화면 데이터 (Figma 예시 값)
import type { Character } from "../pages/_charAvatar.tsx";
import type { Offer } from "../ds/components.tsx";
export type { Offer };

export type Applicant = {
  id: string;
  name: string;
  meta: string[];
  approved: boolean;
  offer: string;
  notes: string[];
  avatar: Character;
  /** "노쇼 N회" (없으면 null) */
  noShow?: string | null;
};

export type ApplicantsView = {
  shiftId: string;
  statusBadge: string;
  deadline: string;
  title: string[];
  terms: string[];
  deadlineAt: string;
  counts: { total: number; pending: number; approved: number };
  applicants: Applicant[];
};

export const APPLICANTS_VIEW: ApplicantsView = {
  shiftId: "r1",
  statusBadge: "경매 진행 중",
  deadline: "마감까지 3시간",
  title: ["카페 소복 성수점", "12/25 10:00 – 18:00"],
  terms: ["기본 급여 75,000", "최초 추가 보상 +20,000", "협상 가능"],
  deadlineAt: "마감 12/24 22:00",
  counts: { total: 4, pending: 3, approved: 1 },
  applicants: [
    { id: "a2", name: "정우진", meta: ["판매 6개월", "신뢰도 4.6"], approved: false, offer: "+22,000원", notes: ["12/19 13:40 지원"], avatar: "elf", noShow: "노쇼 1회" },
    { id: "a3", name: "박도윤", meta: ["음식점 1년", "신뢰도 4.9"], approved: true, offer: "+25,000원", notes: ["12/19 14:10 지원", "사장님이 승인했어요"], avatar: "snowman" },
    { id: "a1", name: "김하린", meta: ["카페 2년", "바리스타", "신뢰도 4.8"], approved: false, offer: "+28,000원", notes: ["보상 협상 중", "제안 4회", "내 응답을 기다려요"], avatar: "reindeer" },
    { id: "a4", name: "최서연", meta: ["카페 3개월", "신규"], approved: false, offer: "+35,000원", notes: ["12/19 16:05 지원"], avatar: "penguin" },
  ],
};

/* 협상 내역 한 줄(Offer)은 ds OfferCard 의 타입. from = 보는 사람 기준 (me | other) */

/** S08 — 요청자가 보는 지원 상세 */
export type BidForRequester = {
  bidId: string;
  shiftId: string;
  workerName: string;
  character: Character;
  stats: string[];
  badges: string[];
  /** "노쇼 N회" (없으면 null) */
  noShow?: string | null;
  approval: string;
  career: [string, string | string[]][];
  basePay: number;
  offers: Offer[];
  deadline: string;
  validUntil: string;
  /** 지원이 진행 중이고 경매가 열려 있으면 */
  active: boolean;
  /** 합의 금액 (협상 끝) */
  agreed: number | null;
};

export const BID_FOR_REQUESTER: BidForRequester = {
  bidId: "b1",
  shiftId: "r1",
  workerName: "김하린",
  character: "reindeer",
  stats: ["신뢰도 4.8", "완료 거래 12건", "취소 0건"],
  badges: ["본인 인증", "보건증"],
  approval: "승인 대기",
  career: [
    ["카페", ["2년", "블루밍커피 바리스타"]],
    ["자격", "바리스타 2급"],
    ["가능 업무", "음료 제조, 포스, 오픈과 마감"],
    ["가능 시간", "12/25 08:00 – 20:00"],
  ],
  basePay: 75000,
  offers: [
    { from: "me", status: "expired", who: "나", at: "12/19 14:00", kind: "첫 추가 보상", amount: 20000 },
    { from: "other", status: "expired", who: "김하린", at: "14:02", kind: "새 제안", amount: 30000, delta: "최초 조건과 +10,000원 차이", request: "마감 정리까지 맡을게요." },
    { from: "me", status: "expired", who: "나", at: "15:10", kind: "다시 제안", amount: 25000, delta: "김하린 제안과 −5,000원 차이", request: "마감 청소까지 부탁드려요." },
    { from: "other", status: "pending", who: "김하린", at: "15:32", kind: "새 제안", amount: 28000, delta: "내 제안과 +3,000원 차이", request: "오픈 준비도 같이 할게요." },
  ],
  deadline: "마감 3시간 전",
  validUntil: "12/24 22:00까지 쓸 수 있어요",
  active: true,
  agreed: null,
};

/** A05 — 근무자가 보는 내 지원 */
export type BidForWorker = {
  bidId: string;
  shiftId: string;
  store: string;
  category: string;
  time: string;
  base: number;
  workHours: number;
  auctionEnd: string;
  deadline: string;
  statusBadge: string;
  offers: Offer[];
  active: boolean;
  agreed: number | null;
  /** 최종 선택됐으면 거래 */
  deal: { id: string; status: string } | null;
};

export const BID_FOR_WORKER: BidForWorker = {
  bidId: "b1",
  shiftId: "r1",
  store: "카페 소복 성수점",
  category: "카페",
  time: "12/25 10:00 – 18:00",
  base: 75_000,
  workHours: 7,
  auctionEnd: "12/24 22:00",
  deadline: "마감까지 3시간",
  statusBadge: "경매 진행 중",
  offers: [
    { from: "other", status: "expired", who: "대타 요청자", at: "12/19 14:00", kind: "첫 추가 보상", amount: 20_000 },
    { from: "me", status: "expired", who: "나", at: "14:02", kind: "새 제안", amount: 30_000, delta: "최초 조건과 +10,000원 차이", request: "마감 정리까지 맡을게요." },
    { from: "other", status: "pending", who: "대타 요청자", at: "15:10", kind: "다시 제안", amount: 25_000, delta: "내 제안과 −5,000원 차이", request: "마감 청소까지 부탁드려요." },
  ],
  active: true,
  agreed: null,
  deal: null,
};
