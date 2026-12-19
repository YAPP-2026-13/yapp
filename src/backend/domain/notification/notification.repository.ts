import type { Database } from "bun:sqlite";
import type { Notification } from "./notification.schema.ts";

type Row = {
  id: number;
  user_id: string;
  kind: string;
  text: string;
  link: string | null;
  ref_id: string | null;
  read_at: string | null;
  created_at: string;
};

const toNotification = (r: Row): Notification => ({
  id: r.id,
  userId: r.user_id,
  kind: r.kind,
  text: r.text,
  link: r.link,
  refId: r.ref_id,
  readAt: r.read_at,
  createdAt: r.created_at,
});

export class NotificationRepository {
  constructor(private readonly db: Database) {}

  insert(n: { userId: string; kind: string; text: string; link: string | null; refId: string | null; createdAt: string }): Notification {
    return toNotification(
      this.db
        .query<Row, typeof n>(
          `INSERT INTO notifications (user_id, kind, text, link, ref_id, created_at)
           VALUES ($userId, $kind, $text, $link, $refId, $createdAt) RETURNING *`,
        )
        .get(n)!,
    );
  }

  list(userId: string, unreadOnly: boolean, limit: number): Notification[] {
    const filter = unreadOnly ? "AND read_at IS NULL" : "";
    return this.db
      .query<Row, [string, number]>(`SELECT * FROM notifications WHERE user_id = ? ${filter} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(userId, limit)
      .map(toNotification);
  }

  unreadCount(userId: string): number {
    return this.db.query<{ n: number }, [string]>("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL").get(userId)!.n;
  }

  markRead(userId: string, id: number, at: string): number {
    return this.db.query("UPDATE notifications SET read_at = ? WHERE user_id = ? AND id = ? AND read_at IS NULL").run(at, userId, id).changes;
  }

  markAllRead(userId: string, at: string): number {
    return this.db.query("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(at, userId).changes;
  }

  exists(userId: string, id: number): boolean {
    return !!this.db.query("SELECT 1 FROM notifications WHERE user_id = ? AND id = ?").get(userId, id);
  }
}
