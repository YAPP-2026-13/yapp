import { iso, type Clock } from "../../common/clock.ts";
import { conflict, notFound } from "../../common/errors.ts";
import type { AvailabilityRepository } from "./availability.repository.ts";
import type { Availability, ListWorkersQuery, UpsertAvailabilityInput } from "./member.schema.ts";

const hourOf = (hhmm: string) => Number(hhmm.slice(0, 2)) + Number(hhmm.slice(3, 5)) / 60;

/** 근무 가능 시간: 근무자당 하나 */
export class AvailabilityService {
  constructor(
    private readonly repo: AvailabilityRepository,
    private readonly now: Clock,
  ) {}

  get(userId: string): Availability {
    const a = this.repo.findByUser(userId);
    if (!a) throw notFound("아직 등록한 근무 가능 시간이 없어요.", "AVAILABILITY_NOT_FOUND");
    return a;
  }

  find(userId: string): Availability | null {
    return this.repo.findByUser(userId);
  }

  upsert(userId: string, input: UpsertAvailabilityInput): Availability {
    this.repo.upsert({
      userId,
      date: input.date,
      startHour: input.startHour,
      endHour: input.endHour,
      minHours: input.minHours ?? null,
      areas: [...new Set(input.areas)],
      distanceKm: input.distanceKm ?? null,
      fields: [...new Set(input.fields)],
      payType: input.payType,
      minPay: input.minPay,
      workType: input.workType,
      arrivalMinutes: input.arrivalMinutes ?? null,
      isPublic: input.isPublic,
      updatedAt: iso(this.now()),
    });
    return this.get(userId);
  }

  remove(userId: string): void {
    this.repo.delete(userId);
  }

  listPublic(q: Omit<ListWorkersQuery, "sort" | "page" | "limit">): Availability[] {
    return this.repo.listPublic(q);
  }

  /** 공개한 근무자만 상세를 볼 수 있다 */
  getPublic(userId: string): Availability {
    const a = this.repo.findByUser(userId);
    if (!a || !a.isPublic) throw notFound("근무자를 찾을 수 없어요.", "WORKER_NOT_FOUND");
    return a;
  }

  /** 희망 시급 환산 (총 보상이면 최소 시간 또는 가능 시간으로 나눈다) — 희망 시급순 정렬용 */
  static hourlyOf(a: Availability): number {
    if (a.payType === "hourly") return a.minPay;
    return a.minPay / Math.max(1, a.minHours ?? a.endHour - a.startHour);
  }

  /** 직접 제안은 근무자가 올린 가능 시간 안에서만 (같은 날짜일 때) */
  assertWithin(userId: string, date: string, startTime: string, endTime: string): void {
    const a = this.repo.findByUser(userId);
    if (!a || a.date !== date) return;
    const start = hourOf(startTime);
    const end = hourOf(endTime);
    if (start < a.startHour || end > a.endHour || end <= start) {
      throw conflict(`근무자가 일할 수 있는 시간(${a.startHour}시–${a.endHour}시) 안에서 제안해 주세요.`, "OUTSIDE_AVAILABILITY");
    }
  }
}
