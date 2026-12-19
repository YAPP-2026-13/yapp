// 채팅 API (C01 채팅 목록 · C02 채팅방). 화면은 fetch를 직접 쓰지 않고 이 파일을 쓴다.
// - 읽기: 목 모드(?mock=1)면 mocks/chat.ts 값을 바로(동기로) 돌려줘 첫 렌더부터 그대로 보인다.
// - 실시간: chat:<roomId> 의 message.created 를 받아 붙인다(내가 보낸 것은 id로 중복 제거).
import { useCallback, useRef } from "react";
import type { RoomView } from "../../backend/app/chat/chat.app-service.ts";
import type { Message } from "../../backend/domain/chat/chat.schema.ts";
import { MESSAGES, ROOM_HEADER, ROOMS, type ChatMessage, type RoomHeader, type RoomRow } from "../mocks/chat.ts";
import type { Character } from "../pages/_charAvatar.tsx";
import { hm, mdhm, relTime, timeRange, won } from "./format.ts";
import { get, post, qs } from "./http.ts";
import { isMock, mockOr } from "./mockMode.ts";
import { useQuery, type Loadable } from "./query.ts";
import { useTopic } from "./realtime.ts";

const CHARS: Character[] = ["santa", "snowman", "reindeer", "elf", "gingerman", "penguin"];
const toChar = (c: string | null | undefined): Character => (CHARS.includes(c as Character) ? (c as Character) : "santa");

/** 목 모드면 mock을 동기로 (useQuery가 깜빡이지 않게) */
function mo<T>(mock: T, real: () => Promise<T>): Loadable<T> {
  return isMock() ? mock : real();
}

const toRoomRow = (r: RoomView): RoomRow => ({
  id: r.id,
  avatar: { character: toChar(r.partner.character) },
  name: r.partner.name,
  role: r.partner.role === "worker" ? "근무자" : "요청자",
  deal: [r.deal.storeName, timeRange(r.deal.date, r.deal.startTime, r.deal.endTime, " – ")],
  last: r.lastMessage?.body.replace(/\n/g, " ") ?? "채팅이 열렸어요. 먼저 인사해 보세요!",
  time: relTime(r.lastMessage?.createdAt ?? r.createdAt),
  unread: r.unreadCount || undefined,
});

const DEAL_BADGE: Record<string, string> = { confirmed: "거래 확정", pending: "확정 대기", canceled: "거래 취소", expired: "거래 만료" };

/** C02 "거래 상세": 채팅방은 확정 거래에만 열리니 양쪽 모두 확정 거래 상세(A07-a)로 간다. 노쇼 보증금·완료 확인·노쇼 신고가 거기 있다. */
export const dealDetailPath = (r: RoomView): string => `/result/won?deal=${r.deal.id}`;

const DEPOSIT_TEXT: Record<RoomView["deal"]["depositStatus"], string> = { none: "", held: "예치 중", refunded: "돌려드림", forfeited: "근무자에게 보상" };

const toRoomHeader = (r: RoomView): RoomHeader => ({
  id: r.id,
  partnerName: r.partner.name,
  partnerCharacter: toChar(r.partner.character),
  badge: r.deal.outcome === "completed" ? "근무 완료" : r.deal.outcome === "no_show" ? "노쇼 신고" : (DEAL_BADGE[r.deal.status] ?? "거래 확정"),
  store: r.deal.storeName,
  time: timeRange(r.deal.date, r.deal.startTime, r.deal.endTime, " – "),
  total: `총 보상 ${won(r.deal.totalPay)}원`,
  breakdown: [
    `기본 ${won(r.deal.basePay)} + 추가 ${won(r.deal.extraPay)}${r.deal.status === "confirmed" ? " (예치 완료)" : ""}`,
    DEPOSIT_TEXT[r.deal.depositStatus] && `노쇼 보증금 ${won(r.deal.depositAmount)} ${DEPOSIT_TEXT[r.deal.depositStatus]}`,
  ]
    .filter(Boolean)
    .join(" · "),
  openedAt: mdhm(r.createdAt),
  detailTo: dealDetailPath(r),
  dealId: r.deal.id,
  canComplete: r.deal.status === "confirmed" && !r.deal.outcome,
});

const toChatMessage = (m: Message, myId: string | undefined): ChatMessage => ({
  id: m.id,
  from: m.senderId === myId ? "me" : "other",
  text: m.body,
  time: hm(m.createdAt),
});

export const chatApi = {
  /** C01: GET /chat/rooms */
  rooms: () => mo<RoomRow[]>(ROOMS, async () => (await get<{ rooms: RoomView[] }>("/chat/rooms")).rooms.map(toRoomRow)),

  /** C02: 방 정보 + 최신 메시지 PAGE개 (메시지를 읽으면 서버가 읽음 처리). hasMore = 더 앞의 기록이 있음 */
  room: (roomId: string, myId: string | undefined) =>
    mo({ header: ROOM_HEADER, messages: MESSAGES, hasMore: false }, async () => {
      const [room, page] = await Promise.all([
        get<{ room: RoomView }>(`/chat/rooms/${roomId}`).then((r) => r.room),
        get<MessagePage>(`/chat/rooms/${roomId}/messages${qs({ limit: PAGE })}`),
      ]);
      return { header: toRoomHeader(room), messages: page.messages.map((m) => toChatMessage(m, myId)), hasMore: page.hasMore };
    }),

  /** C02 위로 더 보기: beforeId 앞의 PAGE개 */
  older: (roomId: string, beforeId: number) => get<MessagePage>(`/chat/rooms/${roomId}/messages${qs({ limit: PAGE, before: beforeId })}`),

  /** POST 메시지. 목 모드면 서버에 안 보낸다(null). */
  send: (roomId: string, body: string) =>
    mockOr<Message | null>(null, () => post<{ message: Message }>(`/chat/rooms/${roomId}/messages`, { body }).then((r) => r.message)),

  /** C02 "근무 완료 확인" 칩: 거래 완료 처리 (노쇼 보증금 환불). 목 모드면 서버에 안 보낸다. */
  completeDeal: (dealId: string) => mockOr(null, () => post(`/deals/${dealId}/complete`).then(() => null)),

  /** 새로 받은 메시지까지 읽음 처리 (GET messages 가 읽음을 기록한다) */
  markRead: (roomId: string, messageId: number) =>
    mockOr(null, () => get(`/chat/rooms/${roomId}/messages${qs({ after: messageId - 1, limit: 1 })}`, { quiet: true }).then(() => null)),
};

const PAGE = 50;
type MessagePage = { messages: Message[]; hasMore: boolean };

const nowHm = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

/**
 * C02 채팅방 상태: 기록 불러오기 + 실시간 수신 + 보내기.
 * - 보내면 바로 화면에 붙이고(임시 id), 서버 응답이 오면 진짜 id로 바꾼다.
 * - message.created 는 id가 이미 있으면 무시 → 내 메시지가 두 번 붙지 않는다.
 */
export function useChatRoom(roomId: string, myId: string | undefined) {
  const q = useQuery(() => chatApi.room(roomId, myId), [roomId, myId]);
  const tmp = useRef(-1);
  const { setData } = q;

  const upsert = useCallback(
    (m: ChatMessage, replaceId?: number) =>
      setData((d) => {
        if (!d) return d;
        let list = d.messages;
        if (list.some((x) => x.id === m.id)) list = replaceId !== undefined ? list.filter((x) => x.id !== replaceId) : list;
        else if (replaceId !== undefined && list.some((x) => x.id === replaceId)) list = list.map((x) => (x.id === replaceId ? m : x));
        else list = [...list, m];
        return { ...d, messages: list };
      }),
    [setData],
  );

  useTopic<Message>(isMock() ? null : `chat:${roomId}`, (e) => {
    if (e.event !== "message.created") return; // "read" 이벤트는 지금 화면에 표시할 곳이 없다
    const m = e.data;
    upsert(toChatMessage(m, myId));
    if (m.senderId !== myId) void chatApi.markRead(roomId, m.id).catch(() => undefined);
  });

  const send = useCallback(
    async (text: string) => {
      const body = text.trim();
      if (!body) return;
      const tempId = tmp.current--;
      upsert({ id: tempId, from: "me", text: body, time: nowHm() });
      if (isMock()) return;
      try {
        const saved = await chatApi.send(roomId, body);
        if (saved) upsert(toChatMessage(saved, myId), tempId);
      } catch (e) {
        setData((d) => (d ? { ...d, messages: d.messages.filter((x) => x.id !== tempId) } : d));
        throw e;
      }
    },
    [roomId, myId, upsert, setData],
  );

  /** 위로 스크롤: 지금 가장 오래된 메시지 앞의 기록을 붙인다 */
  const loadingOlder = useRef(false);
  const loadOlder = useCallback(async () => {
    const d = q.data;
    const first = d?.messages.find((m) => m.id > 0);
    if (isMock() || !d?.hasMore || !first || loadingOlder.current) return;
    loadingOlder.current = true;
    try {
      const page = await chatApi.older(roomId, first.id);
      setData((cur) => {
        if (!cur) return cur;
        const have = new Set(cur.messages.map((m) => m.id));
        const older = page.messages.filter((m) => !have.has(m.id)).map((m) => toChatMessage(m, myId));
        return { ...cur, messages: [...older, ...cur.messages], hasMore: page.hasMore };
      });
    } finally {
      loadingOlder.current = false;
    }
  }, [q.data, roomId, myId, setData]);

  return { ...q, send, loadOlder };
}
