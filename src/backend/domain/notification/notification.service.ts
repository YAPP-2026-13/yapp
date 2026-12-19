import { iso, type Clock } from "../../common/clock.ts";
import { notFound } from "../../common/errors.ts";
import type { NotificationRepository } from "./notification.repository.ts";
import type { ListNotificationsQuery, NewNotification, Notification } from "./notification.schema.ts";

export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly now: Clock,
  ) {}

  create(n: NewNotification): Notification {
    return this.repo.insert({ userId: n.userId, kind: n.kind, text: n.text, link: n.link ?? null, refId: n.refId ?? null, createdAt: iso(this.now()) });
  }

  list(userId: string, q: ListNotificationsQuery): { notifications: Notification[]; unreadCount: number } {
    return { notifications: this.repo.list(userId, q.unread === "true", q.limit), unreadCount: this.repo.unreadCount(userId) };
  }

  markRead(userId: string, id: number): void {
    if (!this.repo.exists(userId, id)) throw notFound("알림을 찾을 수 없어요.", "NOTIFICATION_NOT_FOUND");
    this.repo.markRead(userId, id, iso(this.now()));
  }

  markAllRead(userId: string): number {
    return this.repo.markAllRead(userId, iso(this.now()));
  }
}
