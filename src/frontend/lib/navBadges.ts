// 하단 탭 표시: 채팅 안 읽은 수 + 내 거래에서 내가 할 일이 있는지
import { api } from "./api.ts";
import { useQuery } from "./query.ts";
import { useTopic } from "./realtime.ts";
import { useMe } from "./session.ts";

type Badges = { chat: number; deals: boolean };
const NONE: Badges = { chat: 0, deals: false };

// 탭을 옮기면 하단 탭이 새로 그려진다. 다시 불러오는 동안 표시가 깜빡이지 않게 마지막 값을 들고 있는다.
let last: { key: string; badges: Badges } | null = null;

export function useNavBadges(): Badges {
  const { me } = useMe();
  const key = me ? `${me.id}:${me.role}` : "";
  const enabled = !!me?.role;
  const rooms = useQuery(() => api.rooms(), [key], { enabled });
  const deals = useQuery(() => api.myDeals(me!.role!, me!.id), [key], { enabled });
  useTopic(me ? `user:${me.id}` : null, (e) => {
    if (e.event === "chat.message") rooms.reload();
    if (e.event === "notification.created") deals.reload();
  });
  if (!enabled) return NONE;
  const prev = last?.key === key ? last.badges : NONE;
  const badges = {
    chat: rooms.data ? rooms.data.reduce((n, r) => n + (r.unread ?? 0), 0) : prev.chat,
    deals: deals.data ? deals.data.some((d) => d.needsMe) : prev.deals,
  };
  last = { key, badges };
  return badges;
}
