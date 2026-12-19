import type { Database } from "bun:sqlite";
import type { ApprovalLink } from "./auction.schema.ts";

type LinkRow = { token: string; shift_id: string; created_at: string; expires_at: string; revoked_at: string | null };

const toLink = (r: LinkRow): ApprovalLink => ({
  token: r.token,
  shiftId: r.shift_id,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  revokedAt: r.revoked_at,
});

export class ApprovalRepository {
  constructor(private readonly db: Database) {}

  findByToken(token: string): ApprovalLink | null {
    const row = this.db.query<LinkRow, [string]>("SELECT * FROM approval_links WHERE token = ?").get(token);
    return row ? toLink(row) : null;
  }

  /** 끊기지 않고 아직 유효한 링크 */
  findActive(shiftId: string, nowIso: string): ApprovalLink | null {
    const row = this.db
      .query<LinkRow, [string, string]>(
        `SELECT * FROM approval_links WHERE shift_id = ? AND revoked_at IS NULL AND expires_at > ?
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(shiftId, nowIso);
    return row ? toLink(row) : null;
  }

  insert(l: Omit<ApprovalLink, "revokedAt">): void {
    this.db
      .query("INSERT INTO approval_links (token, shift_id, created_at, expires_at) VALUES ($token, $shiftId, $createdAt, $expiresAt)")
      .run(l);
  }

  revokeAll(shiftId: string, at: string): void {
    this.db.query("UPDATE approval_links SET revoked_at = ? WHERE shift_id = ? AND revoked_at IS NULL").run(at, shiftId);
  }
}
