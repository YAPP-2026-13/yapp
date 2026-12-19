import type { AuthUser } from "../../common/context.ts";
import type { Tx } from "../../common/transaction.ts";
import type { DealService } from "../../domain/auction/index.ts";
import type {
  Availability,
  AvailabilityService,
  ListWorkersQuery,
  Profile,
  Resume,
  ResumeService,
  UpsertAvailabilityInput,
  UpsertResumeInput,
  UserService,
} from "../../domain/member/index.ts";

export type WorkerSummaryView = Omit<Profile, "role"> & { availability: Availability };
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

  list(q: ListWorkersQuery): WorkerSummaryView[] {
    const list = this.availability.listPublic(q);
    const profiles = this.users.profiles(list.map((a) => a.userId));
    return list.flatMap((a) => {
      const p = profiles.get(a.userId);
      return p && p.role === "worker" ? [summary(p, a)] : [];
    });
  }

  /** 근무자 상세: 프로필(member) + 거래 통계(auction) */
  detail(workerId: string): WorkerDetailView {
    const profile = this.users.profile(this.users.getWorker(workerId).id);
    const a = this.availability.getPublic(workerId);
    return { ...summary(profile, a), stats: this.deals.workerStats(workerId) };
  }
}

const summary = ({ role: _role, ...p }: Profile, a: Availability): WorkerSummaryView => ({ ...p, availability: a });
