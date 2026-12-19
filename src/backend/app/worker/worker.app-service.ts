import type { AuthUser } from "../../common/context.ts";
import type { Tx } from "../../common/transaction.ts";
import type { DealService } from "../../domain/auction/index.ts";
import {
  AvailabilityService,
  type Availability,
  type ListWorkersQuery,
  type Profile,
  type Resume,
  type ResumeService,
  type UpsertAvailabilityInput,
  type UpsertResumeInput,
  type UserService,
} from "../../domain/member/index.ts";

export type WorkerSummaryView = Omit<Profile, "role"> & { availability: Availability };
export type WorkerListItem = WorkerSummaryView & { completedDeals: number };
export type WorkerDetailView = WorkerSummaryView & { stats: { completedDeals: number; canceledDeals: number } };

/** 근무자 쪽: 내 이력서(RS1·RS2)·근무 가능 시간(S05), 요청자 쪽: 근무 가능 인력(S01B·S14) */
export class WorkerAppService {
  constructor(
    private readonly users: UserService,
    private readonly resumes: ResumeService,
    private readonly availability: AvailabilityService,
    private readonly deals: DealService,
    private readonly tx: Tx,
  ) {}

  myResume(user: AuthUser): Resume {
    return this.resumes.get(user.id);
  }

  saveResume(user: AuthUser, input: UpsertResumeInput): Resume {
    return this.tx(() => this.resumes.replace(user.id, input));
  }

  deleteResume(user: AuthUser): void {
    this.resumes.remove(user.id);
  }

  myAvailability(user: AuthUser): Availability {
    return this.availability.get(user.id);
  }

  saveAvailability(user: AuthUser, input: UpsertAvailabilityInput): Availability {
    return this.availability.upsert(user.id, input);
  }

  deleteAvailability(user: AuthUser): void {
    this.availability.remove(user.id);
  }

  /**
   * 근무 가능 인력. 지금 역할과 상관없이 가능 시간을 공개한 회원 (요청자로 바꿔도 보인다), 나 자신은 뺀다.
   * 정렬·페이지는 여기서 (신뢰도는 member, 완료 거래는 auction 이라 앱 레이어에서 합친다).
   */
  list(viewer: AuthUser, q: ListWorkersQuery): { workers: WorkerListItem[]; total: number; page: number; limit: number } {
    const list = this.availability.listPublic(q).filter((a) => a.userId !== viewer.id);
    const profiles = this.users.profiles(list.map((a) => a.userId));
    const rows = list.flatMap((a) => {
      const p = profiles.get(a.userId);
      return p ? [{ ...summary(p, a), completedDeals: this.deals.workerStats(a.userId).completedDeals }] : [];
    });
    if (q.sort === "pay") rows.sort((x, y) => AvailabilityService.hourlyOf(x.availability) - AvailabilityService.hourlyOf(y.availability));
    else if (q.sort === "rating") rows.sort((x, y) => (y.trust ?? 0) - (x.trust ?? 0) || y.completedDeals - x.completedDeals);
    else rows.sort((x, y) => y.availability.updatedAt.localeCompare(x.availability.updatedAt));
    const start = (q.page - 1) * q.limit;
    return { workers: rows.slice(start, start + q.limit), total: rows.length, page: q.page, limit: q.limit };
  }

  /** 근무자 상세: 프로필(member) + 거래 통계(auction). 역할과 상관없이 가능 시간을 공개했으면 보인다 */
  detail(workerId: string): WorkerDetailView {
    const profile = this.users.profile(workerId);
    const a = this.availability.getPublic(workerId);
    return { ...summary(profile, a), stats: this.deals.workerStats(workerId) };
  }
}

const summary = ({ role: _role, ...p }: Profile, a: Availability): WorkerSummaryView => ({ ...p, availability: a });
