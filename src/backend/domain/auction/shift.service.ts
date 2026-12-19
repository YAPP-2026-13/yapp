import { iso, toIso, type Clock } from "../../common/clock.ts";
import { badRequest, conflict, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import {
  MIN_WAGE,
  type CreateShiftInput,
  type ListShiftsQuery,
  type Shift,
  type UpdateShiftInput,
} from "./auction.schema.ts";
import type { ShiftRepository, ShiftWrite, SweptShift } from "./shift.repository.ts";

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h! * 60 + m!;
};

/** 휴게를 뺀 근무 시간(시간). 끝이 시작보다 이르면 자정을 넘긴 근무. */
export function paidHours(startTime: string, endTime: string, breakMinutes: number): number {
  let span = minutesOf(endTime) - minutesOf(startTime);
  if (span <= 0) span += 24 * 60;
  return Math.max(0, span - breakMinutes) / 60;
}

/** "카페 6개월 이상" → 6, "1년 6개월" → 18, "경력 무관"·빈 값 → null */
export function parseRequiredMonths(text: string | null | undefined): number | null {
  if (!text) return null;
  const years = Number(/(\d+(?:\.\d+)?)\s*년/.exec(text)?.[1] ?? 0);
  const months = Number(/(\d+)\s*개월/.exec(text)?.[1] ?? 0);
  const total = Math.round(years * 12 + months);
  return total > 0 ? total : null;
}

/** 기본 급여 ≥ 최저임금 × 근무 시간 */
export function assertMinWage(basePay: number, startTime: string, endTime: string, breakMinutes: number): void {
  const hours = paidHours(startTime, endTime, breakMinutes);
  if (hours <= 0) throw badRequest("근무 시간이 휴게시간보다 길어야 해요.", "INVALID_HOURS");
  const minBase = Math.ceil(MIN_WAGE * hours);
  if (basePay < minBase) {
    throw badRequest(
      `기본 급여가 최저임금(시급 ${MIN_WAGE.toLocaleString("ko-KR")}원 × ${hours}시간 = ${minBase.toLocaleString("ko-KR")}원)보다 적어요. 기본 급여를 올려 주세요.`,
      "BELOW_MIN_WAGE",
    );
  }
}

/**
 * 대타 협상. 상태: open → selected(최종 선택) → won(낙찰)
 *                  open → unsold(마감까지 지원 없음) / expired(확정 기한 넘김) / canceled
 */
export class ShiftService {
  constructor(
    private readonly repo: ShiftRepository,
    private readonly now: Clock,
  ) {}

  /** 기한이 지난 협상을 정리한다. 앱 서비스가 읽기·쓰기 전에 부른다. */
  sweep(): SweptShift[] {
    return this.repo.sweep(iso(this.now()));
  }

  bidderIds(shiftId: string): string[] {
    return this.repo.activeBidderIds(shiftId);
  }

  list(q: ListShiftsQuery, requesterId?: string): Shift[] {
    const urgentBefore = q.urgentHours !== undefined ? iso(new Date(this.now().getTime() + q.urgentHours * 3_600_000)) : undefined;
    return this.repo.list(q, { requesterId, urgentBefore });
  }

  get(id: string): Shift {
    const shift = this.repo.findById(id);
    if (!shift) throw notFound("대타를 찾을 수 없어요.", "SHIFT_NOT_FOUND");
    return shift;
  }

  create(requesterId: string, input: CreateShiftInput): Shift {
    const at = iso(this.now());
    const shift: ShiftWrite = {
      id: newId("shf"),
      requesterId,
      storeName: input.storeName,
      address: input.address,
      region: input.region,
      category: input.category,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      breakMinutes: input.breakMinutes,
      tasks: input.tasks ?? null,
      requiredExperience: input.requiredExperience ?? null,
      requiredMonths: input.requiredMonths ?? parseRequiredMonths(input.requiredExperience),
      basePay: input.basePay,
      extraPay: input.extraPay,
      maxExtra: input.maxExtra ?? null,
      negotiable: input.negotiable,
      auctionDeadline: toIso(input.auctionDeadline),
      confirmBy: toIso(input.confirmBy),
      earlyConfirm: input.earlyConfirm,
      notes: input.notes ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      status: "open",
      createdAt: at,
      updatedAt: at,
    };
    this.validate(shift, at);
    this.repo.insert(shift);
    return this.get(shift.id);
  }

  /** 근무 조건(날짜·시간·휴게·기본 급여·업무)이 바뀌면 conditionsChanged=true → 사장님 재승인 */
  update(id: string, patch: UpdateShiftInput): { shift: Shift; conditionsChanged: boolean } {
    const prev = this.get(id);
    if (prev.status !== "open") throw conflict("진행 중인 협상만 고칠 수 있어요.", "SHIFT_NOT_OPEN");
    const at = iso(this.now());
    const pick = <K extends keyof UpdateShiftInput>(k: K, fallback: Shift[K & keyof Shift]) =>
      (patch[k] !== undefined ? (patch[k] ?? null) : fallback) as Shift[K & keyof Shift];
    const next: ShiftWrite = {
      ...prev,
      storeName: patch.storeName ?? prev.storeName,
      address: patch.address ?? prev.address,
      region: patch.region ?? prev.region,
      category: patch.category ?? prev.category,
      date: patch.date ?? prev.date,
      startTime: patch.startTime ?? prev.startTime,
      endTime: patch.endTime ?? prev.endTime,
      breakMinutes: patch.breakMinutes ?? prev.breakMinutes,
      basePay: patch.basePay ?? prev.basePay,
      extraPay: patch.extraPay ?? prev.extraPay,
      negotiable: patch.negotiable ?? prev.negotiable,
      earlyConfirm: patch.earlyConfirm ?? prev.earlyConfirm,
      tasks: pick("tasks", prev.tasks),
      requiredExperience: pick("requiredExperience", prev.requiredExperience),
      requiredMonths:
        patch.requiredMonths !== undefined
          ? (patch.requiredMonths ?? null)
          : patch.requiredExperience !== undefined
            ? parseRequiredMonths(patch.requiredExperience)
            : prev.requiredMonths,
      maxExtra: pick("maxExtra", prev.maxExtra),
      notes: pick("notes", prev.notes),
      lat: pick("lat", prev.lat),
      lng: pick("lng", prev.lng),
      auctionDeadline: patch.auctionDeadline ? toIso(patch.auctionDeadline) : prev.auctionDeadline,
      confirmBy: patch.confirmBy ? toIso(patch.confirmBy) : prev.confirmBy,
      updatedAt: at,
    };
    this.validate(next, at);
    this.repo.update(next);
    const keys = ["date", "startTime", "endTime", "breakMinutes", "basePay", "tasks"] as const;
    return { shift: this.get(id), conditionsChanged: keys.some((k) => next[k] !== prev[k]) };
  }

  cancel(id: string): Shift {
    const shift = this.get(id);
    if (!["open", "selected"].includes(shift.status)) throw conflict("이미 끝난 협상은 취소할 수 없어요.", "SHIFT_CLOSED");
    this.repo.setStatus(id, "canceled", iso(this.now()));
    return this.get(id);
  }

  // ── 상태 전이 (앱 서비스가 거래 흐름에 맞춰 부른다) ──

  /** 지금 새 지원·보상 변경이 되는지 (open 이고 협상 마감 전) */
  isBiddingOpen(shift: Shift): boolean {
    return shift.status === "open" && iso(this.now()) < shift.auctionDeadline;
  }

  assertBiddingOpen(shift: Shift): void {
    if (!this.isBiddingOpen(shift)) throw conflict("협상이 마감돼서 새 지원과 보상 변경을 받지 않아요.", "BIDDING_CLOSED");
  }

  assertOpen(shift: Shift): void {
    if (shift.status !== "open") throw conflict("이미 선택했거나 끝난 협상이에요.", "SHIFT_NOT_OPEN");
  }

  assertActive(shift: Shift): void {
    if (!["open", "selected"].includes(shift.status)) throw conflict("이미 끝난 대타 요청이에요.", "SHIFT_CLOSED");
  }

  /** 최종 선택: 마감 전이면 '마감 전 확정'이 켜져 있어야 한다 */
  markSelected(shift: Shift): void {
    this.assertOpen(shift);
    const at = iso(this.now());
    if (at < shift.auctionDeadline && !shift.earlyConfirm) {
      throw conflict("마감 전 확정을 켜지 않은 협상라 마감 후에 선택할 수 있어요.", "BEFORE_DEADLINE");
    }
    this.repo.setStatus(shift.id, "selected", at);
  }

  /** 선택이 풀리면 다시 고를 수 있게 */
  reopen(shiftId: string): void {
    this.repo.setStatus(shiftId, "open", iso(this.now()));
  }

  markWon(shiftId: string): void {
    this.repo.setStatus(shiftId, "won", iso(this.now()));
  }

  /** 확정된 거래를 요청자가 취소하면 공고도 취소로 닫는다 */
  markCanceledAfterWon(shiftId: string): void {
    if (this.get(shiftId).status === "won") this.repo.setStatus(shiftId, "canceled", iso(this.now()));
  }

  private validate(s: ShiftWrite, nowIso: string): void {
    assertMinWage(s.basePay, s.startTime, s.endTime, s.breakMinutes);
    if (s.maxExtra !== null && s.maxExtra < s.extraPay) {
      throw badRequest("최대 추가 보상은 추가 보상보다 크거나 같아야 해요.", "INVALID_MAX_EXTRA");
    }
    if (s.auctionDeadline <= nowIso) throw badRequest("협상 마감 시간은 지금보다 뒤여야 해요.", "INVALID_DEADLINE");
    if (s.confirmBy < s.auctionDeadline) {
      throw badRequest("근무 확정 기한은 협상 마감 시간과 같거나 뒤여야 해요.", "INVALID_CONFIRM_BY");
    }
  }
}
