// C01 채팅 목록 · C02 채팅방 화면 데이터 (Figma 예시 값)
import type { Character } from "../pages/_charAvatar.tsx";

export type RoomRow = {
  id: string;
  avatar: { character: Character } | { initial: string };
  name: string;
  role: string;
  deal: string[];
  last: string;
  time: string;
  unread?: number;
};

export const ROOMS: RoomRow[] = [
  {
    id: "c1",
    avatar: { character: "reindeer" },
    name: "김하린",
    role: "근무자",
    deal: ["카페 소복 성수점", "12/25 10:00 – 18:00"],
    last: "오픈 30분 전에 도착할게요!",
    time: "방금",
    unread: 2,
  },
  {
    id: "c2",
    avatar: { initial: "윈" },
    name: "윈터마켓 팝업 사장님",
    role: "제안자",
    deal: ["직접 제안", "12/25 12:00 – 20:00"],
    last: "유니폼은 현장에서 드릴게요.",
    time: "1시간 전",
  },
];

export type ChatMessage = { id: number; from: "me" | "other"; text: string; time: string };

export type RoomHeader = {
  id: string;
  partnerName: string;
  partnerCharacter: Character;
  badge: string;
  store: string;
  time: string;
  total: string;
  breakdown: string;
  openedAt: string;
  /** C02 "거래 상세" 이동 경로 (없으면 /deals) */
  detailTo?: string;
  /** 거래 ID와 "근무 완료 확인"을 지금 할 수 있는지 (확정됐고 결과 전) */
  dealId?: string;
  canComplete?: boolean;
};

export const ROOM_HEADER: RoomHeader = {
  id: "c1",
  partnerName: "김하린",
  partnerCharacter: "reindeer",
  badge: "거래 확정",
  store: "카페 소복 성수점",
  time: "12/25 10:00 – 18:00",
  total: "총 보상 103,000원",
  breakdown: "기본 75,000 + 추가 28,000 (예치 완료) · 노쇼 보증금 37,500 예치 중",
  openedAt: "12/24 16:40",
};

export const MESSAGES: ChatMessage[] = [
  { id: 1, from: "other", text: "안녕하세요! 내일 대타 맡은\n김하린이에요.", time: "16:42" },
  { id: 2, from: "me", text: "감사해요! 오픈 30분 전인\n9시 30분까지 와주시면 돼요.", time: "16:45" },
  { id: 3, from: "other", text: "복장은 검정 상의면 될까요?", time: "16:46" },
  { id: 4, from: "me", text: "네, 앞치마는 매장에 있어요.\n매니저님께도 말해둘게요.", time: "16:47" },
  { id: 5, from: "other", text: "오픈 30분 전에 도착할게요!", time: "16:48" },
];
