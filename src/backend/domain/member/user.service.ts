import { iso, type Clock } from "../../common/clock.ts";
import { conflict, notFound, unauthorized } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import type { Profile, Role, SignupInput, UpdateMeInput, User } from "./member.schema.ts";
import type { ResumeRepository } from "./resume.repository.ts";
import type { UserRecord, UserRepository } from "./user.repository.ts";

/** 노쇼 한 번에 깎는 신뢰도 (5점 만점) */
export const NO_SHOW_TRUST_PENALTY = 0.5;

const toUser = ({ passwordHash: _hash, ...u }: UserRecord): User => u;

/** 회원: 가입·비밀번호 확인·프로필 */
export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly resumes: ResumeRepository,
    private readonly now: Clock,
  ) {}

  /** 비밀번호 해시는 트랜잭션 밖에서 먼저 만든다 (async) */
  hashPassword(password: string): Promise<string> {
    return Bun.password.hash(password);
  }

  register(input: Omit<SignupInput, "password">, passwordHash: string): User {
    if (this.users.findByLoginId(input.loginId)) throw conflict("이미 쓰고 있는 아이디예요. 다른 아이디를 입력해 주세요.", "LOGIN_ID_TAKEN");
    const user: UserRecord = {
      id: newId("usr"),
      loginId: input.loginId,
      passwordHash,
      name: input.name,
      age: input.age,
      birthDate: input.birthDate,
      phone: input.phone,
      role: input.role,
      character: "santa",
      trust: null,
      noShowCount: 0,
      createdAt: iso(this.now()),
    };
    this.users.insert(user);
    return toUser(user);
  }

  async verifyCredentials(loginId: string, password: string): Promise<User> {
    const user = this.users.findByLoginId(loginId);
    const ok = user ? await Bun.password.verify(password, user.passwordHash) : false;
    if (!user || !ok) throw unauthorized("아이디나 비밀번호가 맞지 않아요. 다시 확인해 주세요.", "INVALID_CREDENTIALS");
    return toUser(user);
  }

  find(id: string): User | null {
    const u = this.users.findById(id);
    return u ? toUser(u) : null;
  }

  get(id: string): User {
    const u = this.find(id);
    if (!u) throw notFound("회원을 찾을 수 없어요.", "USER_NOT_FOUND");
    return u;
  }

  /** 이력서가 있는지 (역할을 요청자로 바꾼 근무자도 제안받을 수 있게) */
  hasResume(id: string): boolean {
    return this.resumes.findMany([id]).length > 0;
  }

  getWorker(id: string): User {
    const u = this.find(id);
    if (!u || u.role !== "worker") throw notFound("근무자를 찾을 수 없어요.", "WORKER_NOT_FOUND");
    return u;
  }

  /** 근무자 노쇼 제재: 노쇼 횟수 +1, 신뢰도(있으면) 0.5 내림 */
  recordNoShow(id: string): User {
    this.get(id);
    this.users.recordNoShow(id, NO_SHOW_TRUST_PENALTY);
    return this.get(id);
  }

  update(id: string, patch: UpdateMeInput): User {
    this.users.update(id, patch);
    return this.get(id);
  }

  /** 지금 쓰는 역할 바꾸기 (한 계정이 요청자·근무자를 오간다). requireRole은 이 값을 본다. */
  switchRole(id: string, role: Role): User {
    this.users.update(id, { role });
    return this.get(id);
  }

  /** 여러 회원의 짧은 프로필 (이력서 요약 포함). 다른 도메인 화면에 이름·캐릭터를 붙일 때 쓴다. */
  profiles(ids: string[]): Map<string, Profile> {
    const unique = [...new Set(ids)];
    const resumes = new Map(this.resumes.findMany(unique).map((r) => [r.userId, r]));
    return new Map(
      this.users.findMany(unique).map((u) => {
        const r = resumes.get(u.id);
        return [
          u.id,
          {
            id: u.id,
            name: u.name,
            role: u.role,
            character: u.character,
            trust: u.trust,
            noShowCount: u.noShowCount,
            resume: r ? (({ userId: _u, createdAt: _c, updatedAt: _up, ...rest }) => rest)(r) : null,
          },
        ];
      }),
    );
  }

  profile(id: string): Profile {
    const p = this.profiles([id]).get(id);
    if (!p) throw notFound("회원을 찾을 수 없어요.", "USER_NOT_FOUND");
    return p;
  }
}
