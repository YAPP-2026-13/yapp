import type { Database } from "bun:sqlite";
import type { Message, Room, RoomSummary } from "./chat.schema.ts";

type RoomRow = { id: string; deal_id: string; user1_id: string; user2_id: string; created_at: string };
type SummaryRow = RoomRow & {
  m_id: number | null;
  m_body: string | null;
  m_sender: string | null;
  m_at: string | null;
  unread: number;
};
type MessageRow = { id: number; room_id: string; sender_id: string; body: string; created_at: string };

const toRoom = (r: RoomRow): Room => ({
  id: r.id,
  dealId: r.deal_id,
  memberIds: [r.user1_id, r.user2_id],
  createdAt: r.created_at,
});

const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  roomId: r.room_id,
  senderId: r.sender_id,
  body: r.body,
  createdAt: r.created_at,
});

export class ChatRepository {
  constructor(private readonly db: Database) {}

  insertRoom(r: { id: string; dealId: string; user1Id: string; user2Id: string; createdAt: string }): void {
    this.db
      .query(
        `INSERT OR IGNORE INTO chat_rooms (id, deal_id, user1_id, user2_id, created_at)
         VALUES ($id, $dealId, $user1Id, $user2Id, $createdAt)`,
      )
      .run(r);
  }

  findRoom(id: string): Room | null {
    const row = this.db.query<RoomRow, [string]>("SELECT * FROM chat_rooms WHERE id = ?").get(id);
    return row ? toRoom(row) : null;
  }

  findRoomByDeal(dealId: string): Room | null {
    const row = this.db.query<RoomRow, [string]>("SELECT * FROM chat_rooms WHERE deal_id = ?").get(dealId);
    return row ? toRoom(row) : null;
  }

  /** 내가 들어 있는 방 (최근 메시지 순) */
  listSummaries(userId: string): RoomSummary[] {
    return this.db
      .query<SummaryRow, { userId: string }>(
        `SELECT c.*, m.id AS m_id, m.body AS m_body, m.sender_id AS m_sender, m.created_at AS m_at,
                (SELECT COUNT(*) FROM chat_messages x
                  WHERE x.room_id = c.id AND x.sender_id != $userId
                    AND x.id > COALESCE((SELECT last_read_message_id FROM chat_reads r
                                         WHERE r.room_id = c.id AND r.user_id = $userId), 0)) AS unread
         FROM chat_rooms c
         LEFT JOIN chat_messages m ON m.id = (SELECT MAX(id) FROM chat_messages WHERE room_id = c.id)
         WHERE c.user1_id = $userId OR c.user2_id = $userId
         ORDER BY COALESCE(m.created_at, c.created_at) DESC`,
      )
      .all({ userId })
      .map((r) => ({
        ...toRoom(r),
        lastMessage: r.m_id !== null ? { id: r.m_id, body: r.m_body!, senderId: r.m_sender!, createdAt: r.m_at! } : null,
        unreadCount: r.unread,
      }));
  }

  listMessages(roomId: string, afterId: number, limit: number): Message[] {
    return this.db
      .query<MessageRow, [string, number, number]>("SELECT * FROM chat_messages WHERE room_id = ? AND id > ? ORDER BY id ASC LIMIT ?")
      .all(roomId, afterId, limit)
      .map(toMessage);
  }

  /** before 보다 앞(없으면 전체)에서 최신 limit 개를 오래된 순으로 */
  listLatest(roomId: string, beforeId: number | null, limit: number): Message[] {
    return this.db
      .query<MessageRow, [string, number, number]>(
        "SELECT * FROM (SELECT * FROM chat_messages WHERE room_id = ? AND id < ? ORDER BY id DESC LIMIT ?) ORDER BY id ASC",
      )
      .all(roomId, beforeId ?? Number.MAX_SAFE_INTEGER, limit)
      .map(toMessage);
  }

  insertMessage(m: { roomId: string; senderId: string; body: string; createdAt: string }): Message {
    const row = this.db
      .query<MessageRow, typeof m>(
        `INSERT INTO chat_messages (room_id, sender_id, body, created_at) VALUES ($roomId, $senderId, $body, $createdAt)
         RETURNING *`,
      )
      .get(m)!;
    return toMessage(row);
  }

  markRead(roomId: string, userId: string, messageId: number): void {
    this.db
      .query(
        `INSERT INTO chat_reads (room_id, user_id, last_read_message_id) VALUES (?1, ?2, ?3)
         ON CONFLICT (room_id, user_id) DO UPDATE SET
           last_read_message_id = MAX(last_read_message_id, excluded.last_read_message_id)`,
      )
      .run(roomId, userId, messageId);
  }
}
