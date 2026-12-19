import type { AuthUser } from "../../common/context.ts";
import type { ListNotificationsQuery, Notification, NotificationService } from "../../domain/notification/index.ts";

/** 알림 목록·읽음 (S13 알림) */
export class NotificationAppService {
  constructor(private readonly notifications: NotificationService) {}

  list(user: AuthUser, q: ListNotificationsQuery): { notifications: Notification[]; unreadCount: number } {
    return this.notifications.list(user.id, q);
  }

  markRead(user: AuthUser, id: number): void {
    this.notifications.markRead(user.id, id);
  }

  markAllRead(user: AuthUser): number {
    return this.notifications.markAllRead(user.id);
  }
}
