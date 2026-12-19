// 화면이 쓰는 API. 화면은 fetch를 직접 쓰지 않는다.
// - 읽기 함수는 화면 모양(mocks/*의 타입) 그대로 돌려준다. 목 모드(?mock=1)면 mocks/의 값을 바로 돌려주고,
//   아니면 서버 응답(backend/app/shared/views.ts 등)을 같은 모양으로 바꾼다.
// - 쓰기 함수는 목 모드면 아무것도 보내지 않고 그럴듯한 값을 돌려준다(화면 이동만 되게).
import type { ApprovalLinkView, OwnerView } from "../../backend/app/approval/approval.app-service.ts";
import type { RoomView } from "../../backend/app/chat/chat.app-service.ts";
import type { BidDetailView, BidView, DealView, OfferView, ShiftView } from "../../backend/app/shared/views.ts";
import type { WorkerDetailView, WorkerSummaryView } from "../../backend/app/worker/worker.app-service.ts";
import type { Message } from "../../backend/domain/chat/chat.schema.ts";
import type { MarketStats } from "../../backend/domain/market/market.schema.ts";
import type { Availability, Resume as ResumeRecord } from "../../backend/domain/member/member.schema.ts";
import type { Notification } from "../../backend/domain/notification/notification.schema.ts";
import type { Shift as ShiftCardData } from "../ds/index.ts";
import { OWNER_VIEW, SHARE_VIEW, type OwnerApprovalView, type ShareView } from "../mocks/approval.ts";
import {
  APPLICANTS_VIEW,
  BID_FOR_REQUESTER,
  BID_FOR_WORKER,
  type Applicant,
  type ApplicantsView,
  type BidForRequester,
  type BidForWorker,
  type Offer,
} from "../mocks/bids.ts";
import { MESSAGES, ROOM_HEADER, ROOMS, type ChatMessage, type RoomHeader, type RoomRow } from "../mocks/chat.ts";
import {
  MARKET,
  MY_SHIFTS,
  RESULT_VIEW,
  SHIFTS,
  SHIFTS_ALL,
  SHIFTS_TOTAL,
  type MarketView,
  type MyShiftRow,
  type ResultView,
} from "../mocks/data.ts";
import {
  DEAL_CARDS,
  DEAL_SUMMARY,
  DEAL_SUMMARY_BEFORE_AGREE,
  DEAL_SUMMARY_WON,
  RECENT_NOTIS,
  SELECT_VIEW,
  type DealCardData,
  type DealSummary,
  type RecentNoti,
  type SelectPerson,
  type SelectView,
} from "../mocks/deals.ts";
import { NOTIFICATIONS, type NotiRow } from "../mocks/notifications.ts";
import { MY_RESUME, type Resume } from "../mocks/resume.ts";
import { APPLY_SHIFT, SHIFT_DETAIL, type ApplyShift, type ShiftDetail } from "../mocks/shift.ts";
import {
  AVAILABILITY_FORM,
  MY_SHIFT_OPTION,
  RESUME_BRIEF,
  WORKER_DETAIL,
  WORKERS,
  WORKERS_TOTAL,
  type AvailabilityForm,
  type MyShiftOption,
  type WorkerDetail,
  type WorkerRow,
} from "../mocks/workers.ts";
import { CHAR_CROP, type Character } from "../pages/_charAvatar.tsx";
import {
  breakText,
  dayLabel,
  deadlineLabel,
  hm,
  mdhm,
  relTime,
  remaining,
  timeRange,
  won,
  workHours,
  signedWon,
} from "./format.ts";
import { ApiError, del, get, patch, post, put, qs } from "./http.ts";
import { isMock } from "./mockMode.ts";
import type { Loadable } from "./query.ts";

/** 목 모드면 mock을 바로(동기로), 아니면 real()을 */
function mo<T>(mock: T | (() => T), real: () => Promise<T>): Loadable<T> {
  if (isMock()) return typeof mock === "function" ? (mock as () => T)() : mock;
  return real();
}
/** 쓰기: 목 모드면 서버에 보내지 않는다 */
async function act<T>(mock: T, real: () => Promise<T>): Promise<T> {
  if (isMock()) return mock;
  return real();
}

const CHARACTERS: Character[] = ["santa", "snowman", "reindeer", "elf", "gingerman", "penguin"];
export const toCharacter = (c: string | null | undefined): Character => (CHARACTERS.includes(c as Character) ? (c as Character) : "santa");

const notFound = (e: unknown) => e instanceof ApiError && e.status === 404;

// ───────────────────────── 대타 공고 ─────────────────────────

export const SHIFT_STATUS_LABEL: Record<ShiftView["status"], string> = {
  open: "협상 진행 중",
  selected: "최종 선택됨",
  won: "낙찰",
  unsold: "유찰",
  expired: "거래 만료",
  canceled: "취소됨",
};

export const toShiftCard = (s: ShiftView): ShiftCardData => ({
  id: s.id,
  category: s.category,
  negotiable: s.negotiable,
  deadline: s.status === "open" ? deadlineLabel(s.auctionDeadline) : SHIFT_STATUS_LABEL[s.status],
  store: s.storeName,
  time: timeRange(s.date, s.startTime, s.endTime),
  breakTime: `휴게 ${breakText(s.breakMinutes)}`,
  location: s.region,
  distance: "",
  base: won(s.basePay),
  extra: `+${won(s.extraPay)}`,
  total: `${won(s.totalPay)}원`,
  applicants: `지원자 ${s.applicantCount}명`,
  bidInfo: s.negotiable ? ["비공개 입찰", "협상 가능"] : ["비공개 입찰"],
  lat: s.lat,
  lng: s.lng,
});

/** GET /shifts 조건 (S02 필터·S01L). 값이 없으면 안 보낸다 */
export type ShiftQuery = {
  region?: string;
  category?: string;
  minTotal?: number;
  negotiable?: boolean;
  sort?: "latest" | "total" | "deadline" | "hourly" | "distance";
  /** 근무 시간대 [startHour, endHour) 와 겹치는 공고 */
  startHour?: number;
  endHour?: number;
  /** 기본 급여 범위 */
  minBase?: number;
  maxBase?: number;
  /** 추가 보상 있는 대타만 */
  hasExtra?: boolean;
  minExtra?: number;
  /** 내 경력(개월): 필요한 경력이 이 이하인 공고 */
  career?: number;
  /** 협상 마감이 N시간 안 */
  urgentHours?: number;
  /** 내 위치 "lat,lng" (거리 필터·가까운 순) */
  near?: string;
  radiusKm?: number;
};

const rawShifts = (q: ShiftQuery & { mine?: boolean; status?: string } = {}) =>
  get<{ shifts: ShiftView[] }>(
    `/shifts${qs({ ...q, negotiable: q.negotiable ? "true" : undefined, hasExtra: q.hasExtra ? "true" : undefined, mine: q.mine ? "true" : undefined })}`,
  ).then((r) => r.shifts);
const rawShift = (id: string) => get<{ shift: ShiftView }>(`/shifts/${id}`).then((r) => r.shift);

export type CreateShiftInput = {
  storeName: string;
  address: string;
  region: string;
  category: "카페" | "음식점" | "판매" | "행사" | "기타";
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  tasks?: string | null;
  requiredExperience?: string | null;
  basePay: number;
  extraPay: number;
  maxExtra?: number | null;
  negotiable: boolean;
  auctionDeadline: string;
  confirmBy: string;
  earlyConfirm: boolean;
  notes?: string | null;
  /** 가게 좌표 (S04 지도에서 고름) */
  lat?: number | null;
  lng?: number | null;
};

/** 시세 카드: 시간대별 평균 → 캔들 높이 */
const toMarket = (s: MarketStats): MarketView => {
  const vals = s.hourly.map((h) => h.avgTotal).filter((v): v is number => v !== null);
  const all = s.averageTotal !== null ? [...vals, s.averageTotal] : vals;
  const min = Math.min(...all, Infinity);
  const max = Math.max(...all, -Infinity);
  const low = (v: number | null) => (v === null || !Number.isFinite(min) || max === min ? 18 : Math.round(((v - min) / (max - min)) * 42));
  const money = (n: number | null) => (n === null ? "-" : won(n));
  return {
    average: s.averageTotal === null ? "-" : `${won(s.averageTotal)}원`,
    // TrendChip 이 ▲/▼ 를 그린다 → 숫자만 ("12%", 내리면 "-12%")
    change: s.changePercent === null ? "–" : `${s.changePercent < 0 ? "-" : ""}${Math.abs(Math.round(s.changePercent))}%`,
    avgOffer: money(s.avgOfferTotal),
    avgDeal: money(s.avgDealTotal),
    open: `${s.openCount}건`,
    candles: s.hourly.map((h) => ({
      label: `${new Date(h.hour).getHours()}시`,
      h: h.avgTotal === null ? 4 : 18 + Math.min(h.count, 4) * 2,
      low: low(h.avgTotal),
    })),
    now: { value: s.averageTotal === null ? "-" : String(Math.round(s.averageTotal / 1000)), h: 24, low: 48 },
  };
};

const resumeMeta = (r: ResumeRecord | Omit<ResumeRecord, "userId" | "createdAt" | "updatedAt"> | null | undefined, trust: number | null | undefined, withRole = false) => {
  const e = r?.experiences[0];
  const out: string[] = [];
  if (e) out.push(`${e.field} ${e.duration}`);
  if (e && withRole) out.push(e.role);
  out.push(trust ? `신뢰도 ${trust}` : "신규");
  return out;
};

const toShiftDetail = (s: ShiftView): ShiftDetail => ({
  id: s.id,
  store: s.storeName,
  category: s.category,
  negotiable: s.negotiable,
  deadline: s.status === "open" ? deadlineLabel(s.auctionDeadline) : SHIFT_STATUS_LABEL[s.status],
  address: s.address,
  distance: s.region,
  base: `${won(s.basePay)}원`,
  extra: `+${won(s.extraPay)}원`,
  total: `${won(s.totalPay)}원 (예상)`,
  applicants: `${s.applicantCount}명`,
  remaining: remaining(s.auctionDeadline),
  auctionEnd: mdhm(s.auctionDeadline),
  confirmBy: mdhm(s.confirmBy),
  work: (
    [
      ["근무일", dayLabel(s.date)],
      ["시간", `${s.startTime} – ${s.endTime}`],
      ["휴게", breakText(s.breakMinutes)],
      ["업무", s.tasks ?? ""],
      ["필요한 경력", s.requiredExperience ?? ""],
      ["복장과 준비물", s.notes ?? ""],
    ] as [string, string][]
  ).filter(([, v]) => v),
  isMine: s.isMine,
  myBidId: s.myBidId,
  biddingOpen: s.biddingOpen,
  lat: s.lat,
  lng: s.lng,
});

const toApplyShift = (s: ShiftView): ApplyShift => ({
  id: s.id,
  store: s.storeName,
  category: s.category,
  time: timeRange(s.date, s.startTime, s.endTime, " – "),
  breakTime: `휴게 ${breakText(s.breakMinutes)}`,
  place: s.region,
  base: s.basePay,
  firstExtra: s.extraPay,
  workHours: workHours(s.startTime, s.endTime, s.breakMinutes),
  negotiable: s.negotiable,
});

// ───────────────────────── 지원·협상 ─────────────────────────

const applicantNotes = (b: BidView): string[] => {
  const applied = `${mdhm(b.createdAt)} 지원`;
  if (b.status === "won") return ["낙찰"];
  if (b.ownerApproval === "approved") return [applied, "사장님이 승인했어요"];
  if (b.ownerApproval === "rejected") return [applied, "사장님이 거절했어요"];
  if (b.turn === "requester") return ["보상 협상 중", `제안 ${b.offerCount}회`, "내 응답을 기다려요"];
  if (b.turn === "worker") return ["보상 협상 중", `제안 ${b.offerCount}회`, "지원자 응답을 기다려요"];
  return [applied];
};

const toApplicant = (b: BidView): Applicant => ({
  id: b.id,
  name: b.worker.name,
  meta: resumeMeta(b.worker.resume, b.worker.trust, true),
  approved: b.ownerApproval === "approved",
  offer: `+${won(b.agreedAmount ?? b.amount)}원`,
  notes: applicantNotes(b),
  avatar: toCharacter(b.worker.character),
  noShow: noShowLabel(b.worker.noShowCount),
});

/** 협상 내역: 공고의 첫 추가 보상(요청자) + 실제 제안들. viewer 기준 me/other */
const toOffers = (d: BidDetailView, viewer: "requester" | "worker", otherName: string): Offer[] => {
  const rows: { fromRole: "requester" | "worker"; amount: number; at: string; reason: string | null; status: Offer["status"]; first?: boolean }[] = [
    { fromRole: "requester", amount: d.shift.extraPay, at: d.createdAt, reason: null, status: "expired", first: true },
    ...d.offers.map((o) => ({ fromRole: o.fromRole, amount: o.amount, at: o.createdAt, reason: o.reason, status: (o.status === "pending" || o.status === "accepted" ? o.status : "expired") as Offer["status"] })),
  ];
  const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();
  return rows.map((r, i) => {
    const from = r.fromRole === viewer ? "me" : "other";
    const prev = rows[i - 1];
    const diff = prev ? r.amount - prev.amount : 0;
    const prevWho = prev ? (prev.fromRole === viewer ? "내 제안" : `${otherName} 제안`) : "";
    return {
      from,
      status: r.status,
      who: from === "me" ? "나" : otherName,
      at: i === 0 || !sameDay(r.at, rows[i - 1]!.at) ? mdhm(r.at) : hm(r.at),
      kind: r.first ? "첫 추가 보상" : r.fromRole === "worker" ? "새 제안" : "다시 제안",
      amount: r.amount,
      delta: prev ? (i === 1 ? `최초 조건과 ${signedWon(diff)}원 차이` : `${prevWho}과 ${signedWon(diff)}원 차이`) : undefined,
      request: r.reason ?? undefined,
    } satisfies Offer;
  });
};

const toBidForRequester = (d: BidDetailView, worker: WorkerDetailView | null): BidForRequester => {
  const r = d.worker.resume;
  const career: [string, string | string[]][] = (r?.experiences ?? []).slice(0, 3).map((e) => [e.field, [e.duration, `${e.place} ${e.role}`]]);
  if (r?.documents.length) career.push(["자격", r.documents.join(", ")]);
  if (worker) career.push(["가능 시간", `${worker.availability.date.slice(5).replace("-", "/")} ${String(worker.availability.startHour).padStart(2, "0")}:00 – ${String(worker.availability.endHour).padStart(2, "0")}:00`]);
  const active = d.status === "active" && d.shift.biddingOpen;
  return {
    bidId: d.id,
    shiftId: d.shiftId,
    workerName: d.worker.name,
    character: toCharacter(d.worker.character),
    stats: [
      d.worker.trust ? `신뢰도 ${d.worker.trust}` : "신규",
      ...(worker ? [`완료 거래 ${worker.stats.completedDeals}건`, `취소 ${worker.stats.canceledDeals}건`] : []),
    ],
    badges: r?.documents.slice(0, 2) ?? [],
    noShow: noShowLabel(d.worker.noShowCount),
    approval: d.ownerApproval === "approved" ? "사장님 승인" : d.ownerApproval === "rejected" ? "승인 거절" : "승인 대기",
    career,
    basePay: d.shift.basePay,
    offers: toOffers(d, "requester", d.worker.name),
    deadline: d.shift.biddingOpen ? `마감 ${remaining(d.shift.auctionDeadline)} 전` : "협상 마감",
    validUntil: `${mdhm(d.shift.auctionDeadline)}까지 쓸 수 있어요`,
    active,
    agreed: d.agreedAmount,
  };
};

const toBidForWorker = (d: BidDetailView): BidForWorker => ({
  bidId: d.id,
  shiftId: d.shiftId,
  store: d.shift.storeName,
  category: "",
  time: timeRange(d.shift.date, d.shift.startTime, d.shift.endTime, " – "),
  base: d.shift.basePay,
  workHours: workHours(d.shift.startTime, d.shift.endTime, d.shift.breakMinutes),
  auctionEnd: mdhm(d.shift.auctionDeadline),
  deadline: d.shift.biddingOpen ? deadlineLabel(d.shift.auctionDeadline) : "협상 마감",
  statusBadge: d.status === "withdrawn" ? "지원 취소" : d.status === "lost" ? "미선정" : d.status === "won" ? "낙찰" : SHIFT_STATUS_LABEL[d.shift.status],
  offers: toOffers(d, "worker", "대타 요청자"),
  active: d.status === "active" && d.shift.biddingOpen,
  agreed: d.agreedAmount,
  deal: d.deal,
});

// ───────────────────────── 거래 ─────────────────────────

const rawDeal = (id: string) => get<{ deal: DealView }>(`/deals/${id}`).then((r) => r.deal);
const rawDeals = (status?: string) => get<{ deals: DealView[] }>(`/deals${qs({ status })}`).then((r) => r.deals);

/** 거래 요약. 지역·업무·휴게·승인 시각은 DealView 에 같이 온다 (확정 기한만 공고에서) */
const toDealSummary = (d: DealView, extra: { shift?: ShiftView | null } = {}): DealSummary => {
  const s = extra.shift;
  return {
    dealId: d.id,
    shiftId: d.shiftId,
    status: d.status,
    store: d.storeName,
    region: d.region ?? "",
    time: timeRange(d.date, d.startTime, d.endTime, " – "),
    breakTime: breakText(d.breakMinutes),
    tasks: d.tasks ?? "",
    worker: d.worker.name,
    requester: d.requester.name,
    partner: d.myRole === "worker" ? d.requester.name : d.worker.name,
    base: d.basePay,
    extra: d.extraPay,
    total: d.totalPay,
    workHours: workHours(d.startTime, d.endTime, d.breakMinutes),
    approvedAt: d.approvedAt ? mdhm(d.approvedAt) : "",
    selectedAt: mdhm(d.createdAt),
    workerAgreedAt: d.workerAgreedAt ? mdhm(d.workerAgreedAt) : null,
    requesterAgreedAt: d.requesterAgreedAt ? mdhm(d.requesterAgreedAt) : null,
    confirmBy: s ? mdhm(s.confirmBy) : "",
    chatRoomId: d.chatRoomId,
    myRole: d.myRole,
    deposit: d.depositAmount,
    depositStatus: d.depositStatus,
    outcome: d.outcome,
    settledAt: [d.completedAt, d.noShowAt, d.canceledAt].find(Boolean) ? mdhm([d.completedAt, d.noShowAt, d.canceledAt].find(Boolean)!) : null,
  };
};

/** 노쇼 보증금 상태 한 줄 (S13 카드·A07-a) */
export const depositLabel = (d: { depositAmount: number; depositStatus: DealView["depositStatus"] }, role?: "requester" | "worker"): string | null => {
  const amount = `노쇼 보증금 ${won(d.depositAmount)}원`;
  if (d.depositStatus === "held") return `${amount} 예치 중`;
  if (d.depositStatus === "refunded") return role === "worker" ? `${amount} 요청자에게 환불` : `${amount} 돌려받음`;
  if (d.depositStatus === "forfeited") return role === "worker" ? `${amount} 보상으로 받음` : `${amount} 근무자에게 보상`;
  return null;
};

/** 근무자 노쇼 배지 글자 (S07·S08·S14). 0이면 null */
export const noShowLabel = (n: number | undefined): string | null => (n ? `노쇼 ${n}회` : null);

const avatarPos = (c: string): [number, number] => CHAR_CROP[toCharacter(c)];
const toSelectPerson = (b: BidView): SelectPerson => ({
  id: b.id,
  name: b.worker.name,
  meta: resumeMeta(b.worker.resume, b.worker.trust),
  extra: b.agreedAmount ?? b.pendingOffer?.amount ?? b.amount,
  avatar: avatarPos(b.worker.character),
});

/** S13 카드들 */
const dealCardFromShift = (s: ShiftView, deal: DealView | undefined): DealCardData => {
  const time = timeRange(s.date, s.startTime, s.endTime, " – ");
  const base = { id: `s-${s.id}`, tab: "내 대타 요청" as const, store: s.storeName, time };
  // 확정 뒤 취소: 보증금은 근무자에게 갔다
  if (s.status === "canceled" && deal?.depositStatus === "forfeited") {
    return {
      ...base,
      badge: "취소됨",
      cancelled: true,
      step: 0,
      progressLabel: "취소",
      status: { icon: "crossCircle", strong: "확정 후 요청을 취소했어요", text: `노쇼 보증금 ${won(deal.depositAmount)}원은 근무자에게 갔어요` },
      action: { label: "거래 보기", to: `/result/won?deal=${deal.id}` },
    };
  }
  if (s.status === "canceled" || s.status === "unsold" || s.status === "expired") {
    return {
      ...base,
      badge: SHIFT_STATUS_LABEL[s.status],
      cancelled: true,
      step: 0,
      progressLabel: SHIFT_STATUS_LABEL[s.status],
      status: { icon: "crossCircle", strong: s.status === "unsold" ? "지원자 없이 마감됐어요" : s.status === "expired" ? "확정 기한이 지났어요" : "요청을 취소했어요" },
      action: { label: "결과 보기", to: s.status === "expired" ? "/result/expired" : "/result/unsold" },
    };
  }
  if (s.status === "won") {
    return {
      ...base,
      badge: "확정",
      info: { icon: "coin", items: [`총 보상 ${won(deal?.totalPay ?? s.totalPay)}원`, ...(deal ? [depositLabel(deal, "requester")].filter((x): x is string => !!x) : [])] },
      step: 4,
      progressLabel: "4/4 단계",
      status: deal?.outcome
        ? { icon: deal.outcome === "completed" ? "moneySafe" : "crossCircle", strong: deal.outcome === "completed" ? "근무를 마쳤어요" : "노쇼를 신고했어요", text: "노쇼 보증금을 돌려드렸어요" }
        : { icon: "moneySafe", strong: `${deal?.worker.name ?? "근무자"} 님과 확정했어요`, text: "근무를 마치면 완료를 확인해 주세요" },
      action: deal ? { label: "근무 정보 보기", to: `/result/won?deal=${deal.id}` } : undefined,
    };
  }
  if (s.status === "selected" && deal) {
    const workerOk = !!deal.workerAgreedAt;
    return {
      ...base,
      badge: "합의와 예치",
      info: { icon: "group", items: [`지원자 ${s.applicantCount}명`] },
      step: 3,
      progressLabel: "3/4 단계",
      status: { icon: "moneySafe", strong: `${deal.worker.name} 님을 선택했어요`, text: workerOk ? "근무자가 동의했어요. 예치만 남았어요" : "근무자 동의를 기다리고 있어요" },
      action: { label: deal.requesterAgreedAt ? "확정 대기 보기" : "예치하고 확정하기", to: `/shifts/${s.id}/confirm` },
      needsMe: !deal.requesterAgreedAt,
    };
  }
  return {
    ...base,
    badge: s.biddingOpen ? "모집 중" : "선택 대기",
    info: { icon: "group", items: [`지원자 ${s.applicantCount}명`] },
    step: s.applicantCount ? 1 : 0,
    progressLabel: s.applicantCount ? "1/4 단계" : "지원 대기",
    status: { icon: "clockAlarm", strong: s.biddingOpen ? `${deadlineLabel(s.auctionDeadline)}` : "지원자를 최종 선택해 주세요" },
    action: { label: "지원자 보기", to: `/shifts/${s.id}/applicants` },
    needsMe: !s.biddingOpen && s.applicantCount > 0,
  };
};

const dealCardFromBid = (b: BidDetailView, deal: DealView | undefined): DealCardData => {
  const time = timeRange(b.shift.date, b.shift.startTime, b.shift.endTime, " – ");
  const base = { id: `b-${b.id}`, tab: "내 지원 내역" as const, store: `${b.shift.storeName} (지원)`, time };
  const offer = { icon: "handCoin" as const, items: [`내 제안 +${won(b.agreedAmount ?? b.amount)}`] };
  if (b.status === "withdrawn" || b.status === "lost") {
    return {
      ...base,
      badge: b.status === "lost" ? "미선정" : "지원 취소",
      cancelled: true,
      info: offer,
      step: 0,
      progressLabel: b.status === "lost" ? "종료" : "취소",
      status: { icon: "crossCircle", strong: b.status === "lost" ? "다른 지원자가 선택됐어요" : "지원을 취소했어요" },
      action: b.status === "lost" ? { label: "결과 보기", to: "/result/lost" } : undefined,
    };
  }
  if (b.status === "won" && b.deal?.status === "canceled") {
    return { ...base, badge: "취소됨", cancelled: true, info: offer, step: 0, progressLabel: "취소", status: { icon: "crossCircle", strong: "요청자가 확정 거래를 취소했어요", text: "노쇼 보증금을 보상으로 받아요" }, action: { label: "거래 보기", to: `/result/won?deal=${b.deal.id}` } };
  }
  if (b.status === "won") {
    return { ...base, badge: "확정", info: offer, step: 4, progressLabel: "4/4 단계", status: { icon: "moneySafe", strong: "낙찰됐어요" }, action: b.deal ? { label: "근무 정보 보기", to: `/result/won?deal=${b.deal.id}` } : undefined };
  }
  if (b.deal?.status === "pending") {
    return { ...base, badge: "최종 선택됨", info: offer, step: 3, progressLabel: "3/4 단계", status: { icon: "moneySafe", strong: "최종 선택됐어요", text: "조건을 확인해 주세요" }, action: { label: "최종 확인하기", to: `/bids/${b.id}/final` }, needsMe: !deal?.workerAgreedAt };
  }
  if (b.ownerApproval === "approved") {
    return { ...base, badge: "승인 완료", info: offer, step: 2, progressLabel: "2/4 단계", status: { icon: "clockAlarm", strong: "사장님이 승인했어요", text: "최종 선택을 기다려요" }, action: { label: "협상 보기", to: `/bids/${b.id}/negotiate` } };
  }
  const myTurn = b.turn === "worker";
  return {
    ...base,
    badge: myTurn ? "응답 필요" : "승인 대기",
    info: offer,
    step: 1,
    progressLabel: "1/4 단계",
    status: { icon: "clockAlarm", strong: myTurn ? "새 보상 제안이 왔어요" : "사장님 승인을 기다리고 있어요" },
    action: { label: "협상 보기", to: `/bids/${b.id}/negotiate` },
    needsMe: myTurn,
  };
};

const dealCardFromOffer = (o: OfferView, meId: string): DealCardData => {
  // 지금 역할이 아니라 제안에서의 내 자리로 나눈다 (역할을 바꿔도 받은 제안은 받은 제안)
  const role = o.workerId === meId ? "worker" : "requester";
  const time = timeRange(o.date, o.startTime, o.endTime, " – ");
  const who = role === "worker" ? o.requester.name : o.worker.name;
  // 요청자 = 보낸 제안(취소), 근무자 = 받은 제안(수락·거절)
  const tab = role === "requester" ? ("보낸 제안" as const) : ("받은 제안" as const);
  const base = { id: `o-${o.id}`, tab, store: o.storeName, time, info: { icon: "coin" as const, items: [`총 보상 ${won(o.totalPay)}원`, `${who} 님`] } };
  if (o.status === "pending") {
    return role === "worker"
      ? { ...base, badge: "제안 도착", step: 1, progressLabel: "응답 대기", status: { icon: "clockAlarm", strong: `${who} 님이 근무를 제안했어요`, text: o.message ?? undefined }, offerId: o.id, offerAction: "respond", action: { label: "수락하기" }, needsMe: true }
      : { ...base, badge: "응답 대기", step: 1, progressLabel: "응답 대기", status: { icon: "clockAlarm", strong: `${who} 님의 응답을 기다려요`, text: o.message ?? undefined }, offerId: o.id, offerAction: "cancel" };
  }
  if (o.status === "accepted") {
    return { ...base, badge: "확정", step: 4, progressLabel: "4/4 단계", status: { icon: "clockAlarm", strong: "제안이 수락돼 확정됐어요" }, action: o.dealId ? { label: "근무 정보 보기", to: `/result/won?deal=${o.dealId}` } : undefined };
  }
  return { ...base, badge: o.status === "rejected" ? "거절됨" : "취소됨", cancelled: true, step: 0, progressLabel: o.status === "rejected" ? "거절" : "취소", status: { icon: "crossCircle", strong: o.status === "rejected" ? "제안이 거절됐어요" : "제안이 취소됐어요" } };
};

const dealCardConfirmed = (d: DealView): DealCardData => {
  const partner = d.myRole === "worker" ? d.requester.name : d.worker.name;
  const deposit = depositLabel(d, d.myRole);
  const base = {
    id: `d-${d.id}`,
    tab: "확정 근무" as const,
    store: `${d.storeName} (확정 근무)`,
    time: timeRange(d.date, d.startTime, d.endTime, " – "),
    info: { icon: "coin" as const, items: [`총 보상 ${won(d.totalPay)}원`, ...(deposit ? [deposit] : [])] },
    action: { label: "근무 정보 보기", to: `/result/won?deal=${d.id}` },
  };
  if (d.status === "canceled") return { ...base, badge: "취소됨", cancelled: true, step: 0, progressLabel: "취소", status: { icon: "crossCircle", strong: "요청자가 확정 거래를 취소했어요" } };
  if (d.outcome === "no_show") return { ...base, badge: "노쇼", cancelled: true, step: 4, progressLabel: "노쇼 신고", status: { icon: "crossCircle", strong: d.myRole === "worker" ? "요청자가 노쇼를 신고했어요" : "노쇼를 신고했어요" } };
  if (d.outcome === "completed") return { ...base, badge: "근무 완료", step: 4, progressLabel: "4/4 단계", status: { icon: "moneySafe", strong: "근무를 마쳤어요", text: `${partner} 님과 거래가 끝났어요` } };
  return { ...base, badge: "확정", step: 4, progressLabel: "4/4 단계", status: { icon: "clockAlarm", strong: `${partner} 님과 확정했어요`, text: "근무를 마치면 완료를 확인해 주세요" } };
};

// ───────────────────────── 알림 ─────────────────────────

const NOTI_EMOJI: Record<string, string> = {
  "bid.created": "🙋",
  "bid.withdrawn": "↩️",
  "offer.countered": "💸",
  "offer.accepted": "🤝",
  "offer.rejected": "🙅",
  "approval.updated": "✅",
  "deal.selected": "📌",
  "deal.agreed": "✍️",
  "deal.canceled": "❌",
  "deal.won": "🎉",
  "deal.completed": "✅",
  "deal.no_show": "🚫",
  "deal.lost": "🍂",
  "offer.received": "📨",
  "shift.closed": "⏰",
  "chat.message": "💬",
};

export const toNotiRow = (n: Notification): NotiRow => {
  const [title, ...rest] = n.text.split(/(?<=[.!?요])\s+/);
  return {
    id: n.id,
    emoji: NOTI_EMOJI[n.kind] ?? "🔔",
    title: title ?? n.text,
    sub: rest.join(" "),
    time: relTime(n.createdAt),
    unread: !n.readAt,
    to: n.link ?? "/notifications",
  };
};

// ───────────────────────── 채팅 ─────────────────────────

const toRoomRow = (r: RoomView): RoomRow => ({
  id: r.id,
  avatar: { character: toCharacter(r.partner.character) },
  name: r.partner.name,
  role: r.partner.role === "worker" ? "근무자" : "요청자",
  deal: [r.deal.storeName, timeRange(r.deal.date, r.deal.startTime, r.deal.endTime, " – ")],
  last: r.lastMessage?.body.replace(/\n/g, " ") ?? "채팅이 열렸어요. 먼저 인사해 보세요!",
  time: r.lastMessage ? relTime(r.lastMessage.createdAt) : relTime(r.createdAt),
  unread: r.unreadCount || undefined,
});

const toRoomHeader = (r: RoomView): RoomHeader => ({
  id: r.id,
  partnerName: r.partner.name,
  partnerCharacter: toCharacter(r.partner.character),
  badge: r.deal.status === "confirmed" ? "거래 확정" : "거래 종료",
  store: r.deal.storeName,
  time: timeRange(r.deal.date, r.deal.startTime, r.deal.endTime, " – "),
  total: `총 보상 ${won(r.deal.totalPay)}원`,
  breakdown: "",
  openedAt: mdhm(r.createdAt),
});

export const toChatMessage = (m: Message, myId: string): ChatMessage => ({ id: m.id, from: m.senderId === myId ? "me" : "other", text: m.body, time: hm(m.createdAt) });

// ───────────────────────── 근무자 ─────────────────────────

const pad2 = (h: number) => String(h).padStart(2, "0");
const ARRIVAL = (m: number | null) => (m === null ? "어려움" : m >= 60 ? `${m / 60}시간` : `${m}분`);
const WORK_TYPE = { normal: "일반 근무", standby: "대기 근무", any: "모두 가능" } as const;
const payText = (a: Availability) => (a.payType === "hourly" ? `시급 ${won(a.minPay)}~` : `총 ${won(a.minPay)}~`);
const hoursText = (a: Availability) => (a.startHour <= 6 && a.endHour >= 22 ? "종일" : `${a.startHour}–${a.endHour}시`);

const toWorkerRow = (w: WorkerSummaryView): WorkerRow => {
  const a = w.availability;
  return {
    id: w.id,
    name: w.name,
    character: toCharacter(w.character),
    meta: [hoursText(a), [a.areas[0], a.distanceKm ? `${a.distanceKm}km` : ""].filter(Boolean).join(" ") || "지역 무관", a.fields[0] ?? "분야 무관"],
    pay: payText(a),
    note: a.arrivalMinutes !== null ? `${ARRIVAL(a.arrivalMinutes)} 안에 도착 가능` : WORK_TYPE[a.workType],
  };
};

const toWorkerDetail = (w: WorkerDetailView): WorkerDetail => {
  const a = w.availability;
  const r = w.resume;
  const hours = a.endHour - a.startHour;
  const wantedTotal = a.payType === "hourly" ? a.minPay * Math.min(hours, 8) : a.minPay;
  const badges: WorkerDetail["badges"] = [];
  const noShow = noShowLabel(w.noShowCount);
  if (noShow) badges.push({ label: noShow, tone: "red" });
  if (a.arrivalMinutes !== null) badges.push({ label: `${ARRIVAL(a.arrivalMinutes)} 안에 도착 가능`, tone: "red" });
  if (a.workType !== "normal") badges.push({ label: "대기 가능" });
  return {
    id: w.id,
    name: w.name,
    character: toCharacter(w.character),
    stats: [w.trust ? `신뢰도 ${w.trust}` : "신규", `완료 거래 ${w.stats.completedDeals}건`, `취소 ${w.stats.canceledDeals}건`],
    badges,
    dateLabel: a.date.slice(5).replace("-", "/").replace(/^0/, ""),
    range: [a.startHour, a.endHour],
    rangeMeta: [`${pad2(a.startHour)}:00 – ${pad2(a.endHour)}:00`, a.minHours ? `최소 ${a.minHours}시간` : "최소 시간 없음"],
    conditions: [
      { label: "활동 지역", values: [...a.areas, ...(a.distanceKm ? [`${a.distanceKm}km`] : [])] },
      { label: "근무 분야", values: [a.fields.join(", ") || "무관"] },
      { label: "경력", values: [...(r?.experiences.slice(0, 2).map((e) => `${e.field} ${e.duration}`) ?? []), ...(r?.documents.slice(0, 1) ?? [])] },
      { label: "희망 보상", values: [`${a.payType === "hourly" ? "시급" : "총"} ${won(a.minPay)}원 이상`] },
      { label: "근무 방식", values: [WORK_TYPE[a.workType]] },
      { label: "긴급 대응", values: [a.arrivalMinutes === null ? "어려움" : `부르면 ${ARRIVAL(a.arrivalMinutes)} 안에 도착`] },
    ].filter((c) => c.values.length),
    wantedTotal: a.minPay ? wantedTotal : null,
    wantedText: a.payType === "hourly" ? `${Math.min(hours, 8)}시간` : "총 보상",
  };
};

const toMyShiftOption = (s: ShiftView): MyShiftOption => ({
  id: s.id,
  store: s.storeName,
  date: s.date,
  time: timeRange(s.date, s.startTime, s.endTime, " – "),
  start: s.startTime,
  end: s.endTime,
  tasks: s.tasks ?? "",
  basePay: s.basePay,
});

// S05 칩 글자 ↔ 서버 값
const MIN_HOURS = { "1시간": 1, "2시간": 2, "4시간": 4, 상관없음: null } as Record<string, number | null>;
const DIST = { "1km": 1, "3km": 3, "5km": 5, "10km": 10 } as Record<string, number>;
const ARRIVE = { "15분": 15, "30분": 30, "1시간": 60, 어려움: null } as Record<string, number | null>;
const WT = { "일반 근무": "normal", "대기 근무": "standby", "모두 가능": "any" } as Record<string, "normal" | "standby" | "any">;
const keyOf = <V,>(m: Record<string, V>, v: V, fallback: string) => Object.keys(m).find((k) => m[k] === v) ?? fallback;

const toAvailabilityForm = (a: Availability): AvailabilityForm => ({
  range: [a.startHour, a.endHour],
  minHours: keyOf(MIN_HOURS, a.minHours, "상관없음"),
  areas: a.areas,
  distance: keyOf(DIST, a.distanceKm ?? 3, "3km"),
  fields: a.fields,
  payType: a.payType === "hourly" ? "시급" : "총 보상",
  minPay: a.minPay ? won(a.minPay) : "",
  workType: keyOf(WT, a.workType, "모두 가능"),
  urgent: keyOf(ARRIVE, a.arrivalMinutes, "어려움"),
  isPublic: a.isPublic,
});

const resumeBrief = (r: ResumeRecord | null): string[] | null => (r ? [r.summary, r.documents.length ? `${r.documents[0]} 있음` : "보유 서류 없음"] : null);

// ═════════════════════════ 화면이 부르는 함수 ═════════════════════════

export const api = {
  // ── 홈·목록·상세 (S01·S01L·S02·S03·M01)
  homeShifts: () => mo(SHIFTS, async () => (await rawShifts({ sort: "deadline" })).slice(0, 5).map(toShiftCard)),
  shifts: (q: ShiftQuery) => mo({ list: SHIFTS_ALL, total: SHIFTS_TOTAL }, async () => {
    const list = (await rawShifts(q)).map(toShiftCard);
    return { list, total: list.length };
  }),
  shiftCount: (q: ShiftQuery) => mo(SHIFTS_TOTAL, async () => (await rawShifts(q)).length),
  market: () => mo(MARKET, async () => toMarket((await get<{ stats: MarketStats }>("/market/stats")).stats)),
  shiftDetail: (id: string) => mo(SHIFT_DETAIL, async () => toShiftDetail(await rawShift(id))),
  applyShift: (id: string) => mo(APPLY_SHIFT, async () => toApplyShift(await rawShift(id))),
  createShift: (input: CreateShiftInput) => act({ id: "r1" }, () => post<{ shift: ShiftView }>("/shifts", input).then((r) => r.shift)),
  myShifts: () =>
    mo(MY_SHIFTS, async () =>
      (await rawShifts({ mine: true })).map(
        (s): MyShiftRow => ({ id: s.id, store: s.storeName, time: timeRange(s.date, s.startTime, s.endTime), status: SHIFT_STATUS_LABEL[s.status], applicants: `지원자 ${s.applicantCount}명` }),
      ),
    ),

  // ── 지원·협상 (S06·S07·S08·A05)
  apply: (shiftId: string, input: { amount?: number; message?: string | null }) =>
    act({ id: "b1" }, () => post<{ bid: BidView }>(`/shifts/${shiftId}/bids`, input).then((r) => r.bid)),
  applicants: (shiftId: string, sort: "amount" | "latest" | "approved") =>
    mo(APPLICANTS_VIEW, async (): Promise<ApplicantsView> => {
      const [s, bids] = await Promise.all([rawShift(shiftId), get<{ bids: BidView[] }>(`/shifts/${shiftId}/bids${qs({ sort })}`).then((r) => r.bids)]);
      const live = bids.filter((b) => b.status === "active" || b.status === "won");
      return {
        shiftId,
        statusBadge: SHIFT_STATUS_LABEL[s.status],
        deadline: s.status === "open" ? deadlineLabel(s.auctionDeadline) : mdhm(s.auctionDeadline),
        title: [s.storeName, timeRange(s.date, s.startTime, s.endTime, " – ")],
        terms: [`기본 급여 ${won(s.basePay)}`, `최초 추가 보상 +${won(s.extraPay)}`, ...(s.negotiable ? ["협상 가능"] : [])],
        deadlineAt: `마감 ${mdhm(s.auctionDeadline)}`,
        counts: {
          total: live.length,
          pending: live.filter((b) => b.ownerApproval === "pending").length,
          approved: live.filter((b) => b.ownerApproval === "approved").length,
        },
        applicants: live.map(toApplicant),
      };
    }),
  bidForRequester: (bidId: string) =>
    mo(BID_FOR_REQUESTER, async () => {
      const d = (await get<{ bid: BidDetailView }>(`/bids/${bidId}`)).bid;
      const w = await get<{ worker: WorkerDetailView }>(`/workers/${d.workerId}`, { quiet: true }).then((r) => r.worker).catch(() => null);
      return toBidForRequester(d, w);
    }),
  bidForWorker: (bidId: string) => mo(BID_FOR_WORKER, async () => toBidForWorker((await get<{ bid: BidDetailView }>(`/bids/${bidId}`)).bid)),
  counter: (bidId: string, amount: number, reason?: string) => act(null, () => post(`/bids/${bidId}/offers`, { amount, reason: reason || null })),
  acceptOffer: (bidId: string) => act(null, () => post(`/bids/${bidId}/accept`)),
  rejectOffer: (bidId: string) => act(null, () => post(`/bids/${bidId}/reject`)),
  withdraw: (bidId: string) => act(null, () => post(`/bids/${bidId}/withdraw`)),

  // ── 사장님 승인 (S09·S10)
  share: (shiftId: string) =>
    mo(SHARE_VIEW, async (): Promise<ShareView> => {
      const [link0, s, bids] = await Promise.all([
        get<{ link: ApprovalLinkView | null }>(`/shifts/${shiftId}/approval-link`).then((r) => r.link),
        rawShift(shiftId),
        get<{ bids: BidView[] }>(`/shifts/${shiftId}/bids`).then((r) => r.bids),
      ]);
      const link = link0 ?? (await post<{ link: ApprovalLinkView }>(`/shifts/${shiftId}/approval-link`)).link;
      const url = `${location.origin}${link.path}`;
      const live = bids.filter((b) => b.status === "active");
      return {
        shiftId,
        link: url.replace(/^https?:\/\//, ""),
        url,
        applicantCount: s.applicantCount,
        pendingCount: live.filter((b) => b.ownerApproval === "pending").length,
        validUntil: mdhm(link.expiresAt),
      };
    }),
  rotateLink: (shiftId: string) => act({ token: "own-r1", path: "/approve/own-r1", createdAt: "", expiresAt: "" } as ApprovalLinkView, () => post<{ link: ApprovalLinkView }>(`/shifts/${shiftId}/approval-link`).then((r) => r.link)),
  ownerView: (token: string) => mo(OWNER_VIEW, async () => toOwnerView((await get<OwnerView>(`/approvals/${token}`)))),
  decide: (token: string, approve: string[], reject: string[]) =>
    act(OWNER_VIEW, () => post<OwnerView>(`/approvals/${token}/decisions`, { approve, reject }).then(toOwnerView)),

  // ── 거래 (S11·S12·A06·A07·S13)
  selectView: (shiftId: string) =>
    mo(SELECT_VIEW, async (): Promise<SelectView> => {
      const [s, bids] = await Promise.all([rawShift(shiftId), get<{ bids: BidView[] }>(`/shifts/${shiftId}/bids?sort=approved`).then((r) => r.bids)]);
      const live = bids.filter((b) => b.status === "active");
      return {
        shiftId,
        basePay: s.basePay,
        approved: live.filter((b) => b.ownerApproval === "approved").map(toSelectPerson),
        notApproved: live.filter((b) => b.ownerApproval !== "approved").map(toSelectPerson),
      };
    }),
  select: (shiftId: string, bidId: string) => act({ id: "d1" }, () => post<{ deal: DealView }>(`/shifts/${shiftId}/select`, { bidId }).then((r) => r.deal)),
  /** S12: 이 공고의 거래 (확정 대기 → 확정 순으로 찾는다) */
  dealForShift: (shiftId: string) =>
    mo<DealSummary | null>(DEAL_SUMMARY, async () => {
      const deals = (await rawDeals()).filter((d) => d.shiftId === shiftId && (d.status === "pending" || d.status === "confirmed"));
      const d = deals.find((x) => x.status === "pending") ?? deals[0];
      if (!d) return null;
      return toDealSummary(d, { shift: await rawShift(shiftId) });
    }),
  /** A06: 지원 ID로 거래 */
  dealForBid: (bidId: string) =>
    mo<DealSummary | null>(DEAL_SUMMARY_BEFORE_AGREE, async () => {
      const bid = (await get<{ bid: BidDetailView }>(`/bids/${bidId}`)).bid;
      if (!bid.deal) return null;
      const [d, s] = await Promise.all([rawDeal(bid.deal.id), rawShift(bid.shiftId)]);
      return toDealSummary(d, { shift: s });
    }),
  /** A07-a: 거래 ID(없으면 가장 최근 확정 거래) */
  wonDeal: (dealId: string | undefined) =>
    mo<DealSummary | null>(DEAL_SUMMARY_WON, async () => {
      const d = dealId ? await rawDeal(dealId) : (await rawDeals("confirmed"))[0];
      if (!d) return null;
      return toDealSummary(d);
    }),
  confirmDeal: (dealId: string) => act({ status: "confirmed" as DealView["status"], chatRoomId: "c1" as string | null, id: dealId }, () => post<{ deal: DealView }>(`/deals/${dealId}/confirm`).then((r) => r.deal)),
  /** 확정 대기면 선택 취소(환불), 확정 뒤면 요청자 취소(보증금은 근무자에게) */
  cancelDeal: (dealId: string) => act(null, () => post(`/deals/${dealId}/cancel`)),
  /** 근무 완료 확인 (양쪽) → 보증금 환불 */
  completeDeal: (dealId: string) => act(null, () => post(`/deals/${dealId}/complete`)),
  /** 노쇼 신고 (요청자) → 보증금 환불 + 근무자 제재 */
  reportNoShow: (dealId: string) => act(null, () => post(`/deals/${dealId}/no-show`)),
  /** S13: 역할에 맞는 목록 + 보낸·받은 제안 전부 */
  myDeals: (role: "requester" | "worker", meId: string) =>
    mo(DEAL_CARDS, async (): Promise<DealCardData[]> => {
      const [deals, offers, shifts, bids] = await Promise.all([
        rawDeals(),
        get<{ offers: OfferView[] }>("/offers").then((r) => r.offers),
        role === "requester" ? rawShifts({ mine: true }) : Promise.resolve([] as ShiftView[]),
        role === "worker" ? get<{ bids: BidDetailView[] }>("/bids/me").then((r) => r.bids) : Promise.resolve([] as BidDetailView[]),
      ]);
      // 공고마다 진행 중 거래, 없으면 확정 뒤 취소된 거래(보증금 몰수)
      const byShift = new Map(deals.filter((d) => d.shiftId && d.status === "canceled" && d.depositStatus === "forfeited").map((d) => [d.shiftId!, d]));
      for (const d of deals) if (d.shiftId && d.status !== "canceled") byShift.set(d.shiftId, d);
      return [
        ...shifts.map((s) => dealCardFromShift(s, byShift.get(s.id))),
        ...bids.map((b) => dealCardFromBid(b, deals.find((d) => d.id === b.deal?.id))),
        ...offers.map((o) => dealCardFromOffer(o, meId)),
        ...deals.filter((d) => d.status === "confirmed" || (d.status === "canceled" && d.depositStatus === "forfeited")).map(dealCardConfirmed),
      ];
    }),
  recentNotis: () =>
    mo(RECENT_NOTIS, async (): Promise<RecentNoti[]> =>
      (await get<{ notifications: Notification[] }>("/notifications?limit=4")).notifications.map((n) => ({ id: String(n.id), when: relTime(n.createdAt), text: n.text, to: n.link ?? undefined })),
    ),
  acceptDirectOffer: (offerId: string) => act(null, () => post(`/offers/${offerId}/accept`)),
  rejectDirectOffer: (offerId: string) => act(null, () => post(`/offers/${offerId}/reject`)),
  /** S13 보낸 제안 취소 (요청자) */
  cancelDirectOffer: (offerId: string) => act(null, () => post(`/offers/${offerId}/cancel`)),
  result: (kind: "unsold" | "expired" | "lost") =>
    mo<ResultView | null>(RESULT_VIEW, async () => {
      if (kind === "lost") {
        const b = (await get<{ bids: BidDetailView[] }>("/bids/me")).bids.find((x) => x.status === "lost");
        return b ? { store: b.shift.storeName, time: timeRange(b.shift.date, b.shift.startTime, b.shift.endTime, " – "), firstExtra: `+${won(b.shift.extraPay)}원`, applicants: "", closedAt: mdhm(b.shift.auctionDeadline), lastOffer: `+${won(b.amount)}원` } : null;
      }
      const s = (await rawShifts({ mine: true })).find((x) => x.status === kind);
      return s ? { store: s.storeName, time: timeRange(s.date, s.startTime, s.endTime, " – "), firstExtra: `+${won(s.extraPay)}원`, applicants: `${s.applicantCount}명`, closedAt: mdhm(s.auctionDeadline), lastOffer: "" } : null;
    }),

  // ── 근무자·직접 제안 (S01B·S14·S15·S05)
  workers: () => mo({ list: WORKERS, total: WORKERS_TOTAL }, async () => {
    const list = (await get<{ workers: WorkerSummaryView[] }>("/workers")).workers.map(toWorkerRow);
    return { list, total: list.length };
  }),
  worker: (id: string) => mo(WORKER_DETAIL, async () => toWorkerDetail((await get<{ worker: WorkerDetailView }>(`/workers/${id}`)).worker)),
  myOpenShifts: () => mo<MyShiftOption[]>([MY_SHIFT_OPTION], async () => (await rawShifts({ mine: true })).filter((s) => s.status === "open").map(toMyShiftOption)),
  sendOffer: (input: {
    workerId: string;
    shiftId?: string | null;
    storeName?: string;
    date?: string;
    startTime: string;
    endTime: string;
    tasks?: string | null;
    basePay?: number;
    extraPay: number;
    message?: string | null;
  }) => act({ id: "o1" }, () => post<{ offer: OfferView }>("/offers", input).then((r) => r.offer)),
  availability: () =>
    mo({ form: AVAILABILITY_FORM, resume: RESUME_BRIEF }, async () => {
      const [a, r] = await Promise.all([
        get<{ availability: Availability }>("/availability/me").then((x) => x.availability).catch((e) => (notFound(e) ? null : Promise.reject(e))),
        get<{ resume: ResumeRecord }>("/resumes/me").then((x) => x.resume).catch((e) => (notFound(e) ? null : Promise.reject(e))),
      ]);
      return { form: a ? toAvailabilityForm(a) : AVAILABILITY_FORM, resume: resumeBrief(r) };
    }),
  saveAvailability: (f: AvailabilityForm, date = "2026-12-25") =>
    act(null, () =>
      put("/availability/me", {
        date,
        startHour: f.range[0],
        endHour: f.range[1],
        minHours: MIN_HOURS[f.minHours] ?? null,
        areas: f.areas,
        distanceKm: DIST[f.distance] ?? null,
        fields: f.fields,
        payType: f.payType === "시급" ? "hourly" : "total",
        minPay: Number(f.minPay.replace(/[^0-9]/g, "")) || 0,
        workType: WT[f.workType] ?? "any",
        arrivalMinutes: ARRIVE[f.urgent] ?? null,
        isPublic: f.isPublic,
      }),
    ),

  // ── 이력서 (RS1·RS2·MY)
  /** 내 이력서 (없으면 null) */
  myResume: () =>
    mo<Resume | null>(MY_RESUME, async () => {
      try {
        const r = (await get<{ resume: ResumeRecord }>("/resumes/me")).resume;
        return { name: r.name, fields: r.fields, experiences: r.experiences.map(({ order: _o, ...e }) => e), documents: r.documents, intro: r.intro ?? "" };
      } catch (e) {
        if (notFound(e)) return null;
        throw e;
      }
    }),
  saveResume: (r: Resume) =>
    act(null, () =>
      put("/resumes/me", {
        ...r,
        intro: r.intro || null,
        experiences: r.experiences
          .filter((e) => e.place.trim() && e.role.trim())
          .map((e) => ({ ...e, period: e.period.trim() || "-", duration: e.duration.trim() || "-" })),
      }),
    ),

  // ── 알림 (N01, 홈 알림 점)
  notifications: () =>
    mo({ list: NOTIFICATIONS, unread: NOTIFICATIONS.filter((n) => n.unread).length }, async () => {
      const r = await get<{ notifications: Notification[]; unreadCount: number }>("/notifications?limit=50");
      return { list: r.notifications.map(toNotiRow), unread: r.unreadCount };
    }),
  unreadCount: () => mo(0, async () => (await get<{ unreadCount: number }>("/notifications?unread=true&limit=1", { quiet: true })).unreadCount),
  markRead: (id: number) => act(null, () => post(`/notifications/${id}/read`)),
  markAllRead: () => act(null, () => post("/notifications/read-all")),

  // ── 채팅 (C01·C02)
  rooms: () => mo(ROOMS, async () => (await get<{ rooms: RoomView[] }>("/chat/rooms")).rooms.map(toRoomRow)),
  room: (roomId: string, myId: string) =>
    mo({ header: ROOM_HEADER, messages: MESSAGES }, async () => {
      const [room, msgs] = await Promise.all([
        get<{ room: RoomView }>(`/chat/rooms/${roomId}`).then((r) => r.room),
        get<{ messages: Message[] }>(`/chat/rooms/${roomId}/messages?limit=200`).then((r) => r.messages),
      ]);
      return { header: toRoomHeader(room), messages: msgs.map((m) => toChatMessage(m, myId)) };
    }),
  /** 읽음 처리 (새 메시지를 받은 뒤) */
  readRoom: (roomId: string, after: number) => act(null, () => get(`/chat/rooms/${roomId}/messages${qs({ after, limit: 1 })}`).then(() => null)),
  sendMessage: (roomId: string, body: string) => act(null as Message | null, () => post<{ message: Message }>(`/chat/rooms/${roomId}/messages`, { body }).then((r) => r.message)),
};

export const deleteResume = () => act(null, () => del("/resumes/me"));
export const updateMe = (body: { name?: string; phone?: string }) => act(null, () => patch("/auth/me", body));

function toOwnerView(v: OwnerView): OwnerApprovalView {
  return {
    shiftId: v.shift.id,
    requesterName: v.shift.requesterName,
    store: v.shift.storeName,
    time: timeRange(v.shift.date, v.shift.startTime, v.shift.endTime, " – "),
    tasks: v.shift.tasks ?? "",
    base: `${won(v.shift.basePay)}원`,
    applicants: v.applicants.map((a) => ({
      id: a.bidId,
      name: a.name,
      character: toCharacter(a.character),
      meta: [...(a.resume?.experiences[0] ? [`${a.resume.experiences[0].field} ${a.resume.experiences[0].duration}`] : []), ...(a.resume?.documents.slice(0, 1) ?? []), ...(a.resume ? [] : ["신규"])],
      approval: a.ownerApproval,
    })),
  };
}
