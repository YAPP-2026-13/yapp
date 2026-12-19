// N01 알림 — Figma 214:3160 (S01 앱바 알림 아이콘에서 진입)
import { Link } from "@tanstack/react-router";
import { AppBar, Screen } from "../ds/index.ts";
import "./N01.css";

// 목 데이터 (API 연결 전)
const NOTI: { emoji: string; title: string; sub: string; time: string; unread: boolean; to: string; search?: Record<string, string> }[] = [
  { emoji: "💸", title: "김하린 님이 보상을 다시 제안했어요", sub: "카페 소복 성수점 · 추가 보상 +28,000원", time: "방금", unread: true, to: "/applicants/a1" },
  { emoji: "✅", title: "사장님이 지원자 2명을 승인했어요", sub: "카페 소복 성수점 · 이제 최종 선택만 남았어요", time: "12분 전", unread: true, to: "/shifts/r1/select" },
  { emoji: "⏰", title: "파스타공방 건대점 경매가 곧 마감돼요", sub: "마감까지 5시간 · 지원자 2명", time: "1시간 전", unread: false, to: "/shifts/r2" },
  { emoji: "🎉", title: "거래가 확정됐어요", sub: "윈터마켓 팝업스토어 · 12/25 12:00–20:00", time: "어제", unread: false, to: "/result/won", search: { work: "r3" } },
  { emoji: "💬", title: "김하린 님이 메시지를 보냈어요", sub: "복장은 검정 상의면 될까요?", time: "어제", unread: false, to: "/chat/c1" },
];

export default function N01() {
  const unread = NOTI.filter((n) => n.unread).length;
  return (
    <Screen>
      <AppBar title="알림" back bell={false} />
      <main className="ds-body" style={{ gap: 16 }}>
        <p className="t-body-xs c-alt">새 알림 {unread}개</p>
        <div className="n01-list">
          {NOTI.map((n) => (
            <Link key={n.title} to={n.to} search={n.search} className={n.unread ? "n01-row unread" : "n01-row"}>
              <span className="icon">{n.emoji}</span>
              <span className="txt">
                <strong className="t-heading-s c-strong">{n.title}</strong>
                <span className="t-body-xs c-alt">{n.sub}</span>
                <span className="time">{n.time}</span>
              </span>
              {n.unread && <span className="dot" aria-label="안 읽음" />}
            </Link>
          ))}
        </div>
      </main>
    </Screen>
  );
}
