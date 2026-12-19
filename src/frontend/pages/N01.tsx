// N01 알림 — Figma 214:3160 (S01 앱바 알림 아이콘에서 진입)
// GET /notifications, user:<id> 토픽 notification.created 가 오면 맨 위에 붙인다. 누르면 읽음 처리 후 link로.
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Empty, ErrorBox, Loading, Screen } from "../ds/index.ts";
import { api, toNotiRow } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { Notification } from "../../backend/domain/notification/notification.schema.ts";
import "./N01.css";

export default function N01() {
  const navigate = useNavigate();
  const { me } = useMe();
  const q = useQuery(() => api.notifications(), []);
  useTopic<Notification>(me ? `user:${me.id}` : null, (e) => {
    if (e.event !== "notification.created") return;
    const row = toNotiRow(e.data);
    q.setData((d) => (d ? { list: [row, ...d.list.filter((n) => n.id !== row.id)], unread: d.unread + 1 } : { list: [row], unread: 1 }));
  });

  const open = (id: number, to: string, unread: boolean) => {
    if (unread) {
      void api.markRead(id);
      q.setData((d) => d && { list: d.list.map((n) => (n.id === id ? { ...n, unread: false } : n)), unread: Math.max(0, d.unread - 1) });
    }
    navigate({ to });
  };

  const readAll = async () => {
    await api.markAllRead();
    q.setData((d) => d && { list: d.list.map((n) => ({ ...n, unread: false })), unread: 0 });
  };

  return (
    <Screen>
      <AppBar
        title="알림"
        back
        bell={false}
        action={
          q.data?.unread && !isMock() ? (
            <button type="button" className="t-body-xs c-alt" style={{ border: 0, background: "none", cursor: "pointer" }} onClick={readAll}>
              모두 읽음
            </button>
          ) : undefined
        }
      />
      <main className="ds-body" style={{ gap: 16 }}>
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : !q.data ? (
          <Loading />
        ) : q.data.list.length === 0 ? (
          <Empty title="아직 알림이 없어요" description="지원·제안·거래 소식이 생기면 여기에 알려드려요." />
        ) : (
          <>
            <p className="t-body-xs c-alt">새 알림 {q.data.unread}개</p>
            <div className="n01-list">
              {q.data.list.map((n) => (
                <a
                  key={n.id}
                  href={n.to}
                  className={n.unread ? "n01-row unread" : "n01-row"}
                  onClick={(e) => {
                    e.preventDefault();
                    open(n.id, n.to, n.unread);
                  }}
                >
                  <span className="icon">{n.emoji}</span>
                  <span className="txt">
                    <strong className="t-heading-s c-strong">{n.title}</strong>
                    {n.sub && <span className="t-body-xs c-alt">{n.sub}</span>}
                    <span className="time">{n.time}</span>
                  </span>
                  {n.unread && <span className="dot" aria-label="안 읽음" />}
                </a>
              ))}
            </div>
          </>
        )}
      </main>
    </Screen>
  );
}
