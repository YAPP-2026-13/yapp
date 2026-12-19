// chat 도메인: 거래 당사자 채팅방과 메시지
import { z } from "zod";

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, "메시지를 입력해 주세요").max(1000),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const listMessagesQuery = z.object({
  /** 이 ID보다 뒤의 메시지만 (폴링) */
  after: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
export type ListMessagesQuery = z.infer<typeof listMessagesQuery>;

export type Message = { id: number; roomId: string; senderId: string; body: string; createdAt: string };

export type Room = {
  id: string;
  dealId: string;
  /** 참여자 두 명 [요청자, 근무자] */
  memberIds: [string, string];
  createdAt: string;
};

export type RoomSummary = Room & {
  lastMessage: { id: number; body: string; senderId: string; createdAt: string } | null;
  unreadCount: number;
};
