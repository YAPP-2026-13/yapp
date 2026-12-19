import type { AuthUser } from "../../common/context.ts";
import type { Tx } from "../../common/transaction.ts";
import type { LoginInput, SessionService, SignupInput, SwitchRoleInput, UpdateMeInput, User, UserService } from "../../domain/member/index.ts";

type Session = { id: string; expiresAt: string };

/** 회원가입·로그인·세션 (L01·L02·L03, MY·S16 프로필) */
export class AuthAppService {
  constructor(
    private readonly users: UserService,
    private readonly sessions: SessionService,
    private readonly tx: Tx,
  ) {}

  /** 가입하면 바로 로그인된다 */
  async signup(input: SignupInput): Promise<{ user: User; session: Session }> {
    const { password, ...rest } = input;
    const hash = await this.users.hashPassword(password);
    return this.tx(() => {
      const user = this.users.register(rest, hash);
      return { user, session: this.sessions.start(user.id) };
    });
  }

  async login(input: LoginInput): Promise<{ user: User; session: Session }> {
    const user = await this.users.verifyCredentials(input.loginId, input.password);
    return { user, session: this.sessions.start(user.id) };
  }

  logout(sessionId: string | null): void {
    if (sessionId) this.sessions.end(sessionId);
  }

  /** 세션 미들웨어가 부른다 */
  resolveSession(sessionId: string): AuthUser | null {
    const userId = this.sessions.resolve(sessionId);
    const user = userId ? this.users.find(userId) : null;
    return user ? { id: user.id, loginId: user.loginId, name: user.name, role: user.role, character: user.character } : null;
  }

  me(user: AuthUser): User {
    return this.users.get(user.id);
  }

  updateMe(user: AuthUser, patch: UpdateMeInput): User {
    return this.users.update(user.id, patch);
  }

  switchRole(user: AuthUser, input: SwitchRoleInput): User {
    return this.users.switchRole(user.id, input.role);
  }
}
