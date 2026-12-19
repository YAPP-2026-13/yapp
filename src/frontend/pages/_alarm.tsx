// 앱바 알림 아이콘 — 안 읽은 알림이 있으면 빨간 점. user:<id> 알림이 오면 다시 센다.
import { Link } from "@tanstack/react-router";
import { Icon } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";

export function AlarmLink() {
  const { me } = useMe();
  const q = useQuery(() => api.unreadCount(), [me?.id], { enabled: !!me });
  useTopic(me ? `user:${me.id}` : null, (e) => {
    if (e.event === "notification.created") q.reload();
  });
  const unread = me ? (q.data ?? 0) : 0;
  return (
    <Link to="/notifications" className="icon-btn" aria-label={unread ? `알림 ${unread}개` : "알림"} style={{ position: "relative" }}>
      <Icon name="bell" size={26} />
      {unread > 0 && (
        <span
          data-testid="alarm-dot"
          style={{ position: "absolute", top: 3, right: 3, width: 8, height: 8, borderRadius: 999, background: "var(--accent-red-default)", border: "1.5px solid #fff" }}
        />
      )}
    </Link>
  );
}
