import { addDays, iso, type Clock } from "../../common/clock.ts";
import { newToken } from "../../common/ids.ts";
import type { SessionRepository } from "./session.repository.ts";

export const SESSION_DAYS = 30;

/** 로그인 세션 (쿠키의 httpOnly 세션 ID) */
export class SessionService {
  constructor(
    private readonly repo: SessionRepository,
    private readonly now: Clock,
  ) {}

  start(userId: string): { id: string; expiresAt: string } {
    const now = this.now();
    const session = { id: newToken(), userId, createdAt: iso(now), expiresAt: iso(addDays(now, SESSION_DAYS)) };
    this.repo.deleteExpired(iso(now));
    this.repo.insert(session);
    return { id: session.id, expiresAt: session.expiresAt };
  }

  resolve(sessionId: string): string | null {
    return this.repo.findUserId(sessionId, iso(this.now()));
  }

  end(sessionId: string): void {
    this.repo.delete(sessionId);
  }
}
