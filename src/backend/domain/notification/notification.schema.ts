// notification 도메인: 사용자별 알림
import { z } from "zod";

export const listNotificationsQuery = z.object({
  unread: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;

export type Notification = {
  id: number;
  userId: string;
  kind: string;
  text: string;
  link: string | null;
  refId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NewNotification = { userId: string; kind: string; text: string; link?: string | null; refId?: string | null };
