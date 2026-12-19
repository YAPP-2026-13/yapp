import { iso, type Clock } from "../../common/clock.ts";
import { forbidden, notFound } from "../../common/errors.ts";
import { newId } from "../../common/ids.ts";
import type { ChatRepository } from "./chat.repository.ts";
import type { ListMessagesQuery, Message, Room, RoomSummary, SendMessageInput } from "./chat.schema.ts";

/** 채팅 (C01·C02). 실시간 연결 없이 ?after= 로 폴링한다. */
export class ChatService {
  constructor(
    private readonly repo: ChatRepository,
    private readonly now: Clock,
  ) {}

  /** 거래가 확정되면 방을 연다 (이미 있으면 그 방) */
  openRoom(dealId: string, requesterId: string, workerId: string): Room {
    const existing = this.repo.findRoomByDeal(dealId);
    if (existing) return existing;
    this.repo.insertRoom({ id: newId("room"), dealId, user1Id: requesterId, user2Id: workerId, createdAt: iso(this.now()) });
    return this.repo.findRoomByDeal(dealId)!;
  }

  roomIdOfDeal(dealId: string): string | null {
    return this.repo.findRoomByDeal(dealId)?.id ?? null;
  }

  summaries(userId: string): RoomSummary[] {
    return this.repo.listSummaries(userId);
  }

  /** 참여자만 */
  getRoomFor(roomId: string, userId: string): Room {
    const room = this.repo.findRoom(roomId);
    if (!room) throw notFound("채팅방을 찾을 수 없어요.", "ROOM_NOT_FOUND");
    if (!room.memberIds.includes(userId)) throw forbidden("내 채팅방이 아니에요.");
    return room;
  }

  /**
   * 메시지를 읽으면 읽음 표시도 같이 한다.
   * - after 가 있으면: 그 뒤의 메시지 (오래된 순, 폴링)
   * - 없으면: before 앞(없으면 끝)에서 최신 limit 개 (오래된 순). hasMore = 더 앞의 메시지가 있는지
   */
  readMessages(room: Room, userId: string, q: ListMessagesQuery): { messages: Message[]; hasMore: boolean } {
    let messages: Message[];
    let hasMore = false;
    if (q.after !== undefined) messages = this.repo.listMessages(room.id, q.after, q.limit);
    else {
      messages = this.repo.listLatest(room.id, q.before ?? null, q.limit + 1);
      hasMore = messages.length > q.limit;
      if (hasMore) messages = messages.slice(1);
    }
    const last = messages.at(-1);
    if (last) this.repo.markRead(room.id, userId, last.id);
    return { messages, hasMore };
  }

  send(room: Room, senderId: string, input: SendMessageInput): Message {
    const message = this.repo.insertMessage({ roomId: room.id, senderId, body: input.body, createdAt: iso(this.now()) });
    this.repo.markRead(room.id, senderId, message.id);
    return message;
  }
}
