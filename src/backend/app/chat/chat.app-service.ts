import type { AuthUser } from "../../common/context.ts";
import type { DealService } from "../../domain/auction/index.ts";
import type { ChatService, ListMessagesQuery, Message, RoomSummary, SendMessageInput } from "../../domain/chat/index.ts";
import type { UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { Events } from "../shared/events.ts";
import type { PersonView } from "../shared/views.ts";

export type RoomView = Omit<RoomSummary, "memberIds"> & {
  partner: PersonView & { role: "requester" | "worker" };
  deal: {
    id: string;
    source: "auction" | "offer";
    shiftId: string | null;
    bidId: string | null;
    storeName: string;
    date: string;
    startTime: string;
    endTime: string;
    status: string;
    basePay: number;
    extraPay: number;
    totalPay: number;
    /** 노쇼 보증금 (거래 상세·완료 확인) */
    depositAmount: number;
    depositStatus: "none" | "held" | "refunded" | "forfeited";
    outcome: "completed" | "no_show" | null;
  };
  /** 이 방에서 내가 어느 쪽인지 (C02 "거래 상세" 이동) */
  myRole: "requester" | "worker";
};

/** 채팅 (C01·C02). 메시지는 POST 로 저장하고 chat:<roomId> 로 실시간 전달. */
export class ChatAppService {
  constructor(
    private readonly chat: ChatService,
    private readonly deals: DealService,
    private readonly users: UserService,
    private readonly events: Events,
  ) {}

  rooms(user: AuthUser): RoomView[] {
    const list = this.chat.summaries(user.id);
    const partnerIds = list.map((r) => r.memberIds.find((id) => id !== user.id)!);
    const profiles = this.users.profiles(partnerIds);
    return list.map(({ memberIds: _m, ...r }, i) => {
      const p = profiles.get(partnerIds[i]!);
      const d = this.deals.get(r.dealId);
      return {
        ...r,
        partner: { id: partnerIds[i]!, name: p?.name ?? "", character: p?.character ?? "santa", role: p?.role ?? "worker" },
        deal: {
          id: d.id,
          source: d.source,
          shiftId: d.shiftId,
          bidId: d.bidId,
          storeName: d.storeName,
          date: d.date,
          startTime: d.startTime,
          endTime: d.endTime,
          status: d.status,
          basePay: d.basePay,
          extraPay: d.extraPay,
          totalPay: d.basePay + d.extraPay,
          depositAmount: d.depositAmount,
          depositStatus: d.depositStatus,
          outcome: d.outcome,
        },
        myRole: d.requesterId === user.id ? "requester" : "worker",
      };
    });
  }

  room(user: AuthUser, roomId: string): RoomView {
    this.chat.getRoomFor(roomId, user.id);
    return this.rooms(user).find((r) => r.id === roomId)!;
  }

  /** 웹소켓 구독 권한 확인용 */
  canJoin(user: AuthUser, roomId: string): boolean {
    try {
      this.chat.getRoomFor(roomId, user.id);
      return true;
    } catch {
      return false;
    }
  }

  messages(user: AuthUser, roomId: string, q: ListMessagesQuery): { messages: Message[]; hasMore: boolean } {
    const room = this.chat.getRoomFor(roomId, user.id);
    const page = this.chat.readMessages(room, user.id, q);
    const last = page.messages.at(-1);
    if (last) this.events.publish(topics.chat(roomId), "read", { roomId, userId: user.id, lastReadMessageId: last.id });
    return page;
  }

  send(user: AuthUser, roomId: string, input: SendMessageInput): Message {
    const room = this.chat.getRoomFor(roomId, user.id);
    const message = this.chat.send(room, user.id, input);
    this.events.publish(topics.chat(roomId), "message.created", message);
    const partner = room.memberIds.find((id) => id !== user.id)!;
    this.events.publish(topics.user(partner), "chat.message", { roomId, message, senderName: user.name });
    return message;
  }
}
