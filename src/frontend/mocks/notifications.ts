// N01 알림 화면 데이터 (Figma 예시 값)
export type NotiRow = { id: number; emoji: string; title: string; sub: string; time: string; unread: boolean; to: string };

export const NOTIFICATIONS: NotiRow[] = [
  { id: 1, emoji: "💸", title: "김하린 님이 보상을 다시 제안했어요", sub: "카페 소복 성수점 · 추가 보상 +25,000원", time: "방금", unread: true, to: "/applicants/a1" },
  { id: 2, emoji: "✅", title: "사장님이 지원자 2명을 승인했어요", sub: "카페 소복 성수점 · 이제 최종 선택만 남았어요", time: "12분 전", unread: true, to: "/shifts/r1/select" },
  { id: 3, emoji: "⏰", title: "윈터마켓 팝업스토어 협상이 곧 마감돼요", sub: "마감까지 3시간 · 지원자 7명", time: "1시간 전", unread: false, to: "/shifts/r3" },
  { id: 4, emoji: "🎉", title: "거래가 확정됐어요", sub: "파스타공방 건대점 · 12/25 17:00–22:00", time: "어제", unread: false, to: "/result/won" },
  { id: 5, emoji: "💬", title: "박도윤 님이 메시지를 보냈어요", sub: "내일 몇 시까지 가면 될까요?", time: "어제", unread: false, to: "/chat/c1" },
];
