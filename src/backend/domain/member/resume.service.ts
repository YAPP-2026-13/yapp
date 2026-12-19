import { iso, type Clock } from "../../common/clock.ts";
import { notFound } from "../../common/errors.ts";
import type { Resume, UpsertResumeInput } from "./member.schema.ts";
import type { ResumeRepository } from "./resume.repository.ts";

/** 이력서: 근무자당 하나, 경력 여러 건 */
export class ResumeService {
  constructor(
    private readonly repo: ResumeRepository,
    private readonly now: Clock,
  ) {}

  get(userId: string): Resume {
    const resume = this.repo.findByUser(userId);
    if (!resume) throw notFound("아직 등록한 이력서가 없어요.", "RESUME_NOT_FOUND");
    return resume;
  }

  find(userId: string): Resume | null {
    return this.repo.findByUser(userId);
  }

  /** 통째로 바꾼다 (경력 포함). 트랜잭션은 앱 서비스가 잡는다. */
  replace(userId: string, input: UpsertResumeInput): Resume {
    const at = iso(this.now());
    const prev = this.repo.findByUser(userId);
    this.repo.replace({
      userId,
      name: input.name,
      fields: [...new Set(input.fields)],
      experiences: input.experiences.map((e, i) => ({ ...e, order: i })),
      documents: [...new Set(input.documents)],
      intro: input.intro ?? null,
      createdAt: prev?.createdAt ?? at,
      updatedAt: at,
    });
    return this.get(userId);
  }

  remove(userId: string): void {
    this.repo.delete(userId);
  }
}
