import type { Database } from "bun:sqlite";

export type SessionRecord = { id: string; userId: string; createdAt: string; expiresAt: string };

export class SessionRepository {
  constructor(private readonly db: Database) {}

  insert(s: SessionRecord): void {
    this.db.query("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES ($id, $userId, $createdAt, $expiresAt)").run(s);
  }

  /** 만료 안 된 세션의 회원 ID */
  findUserId(sessionId: string, nowIso: string): string | null {
    return (
      this.db
        .query<{ user_id: string }, [string, string]>("SELECT user_id FROM sessions WHERE id = ? AND expires_at > ?")
        .get(sessionId, nowIso)?.user_id ?? null
    );
  }

  delete(sessionId: string): void {
    this.db.query("DELETE FROM sessions WHERE id = ?").run(sessionId);
  }

  deleteExpired(nowIso: string): void {
    this.db.query("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso);
  }
}
