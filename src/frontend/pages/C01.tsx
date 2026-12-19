// C01 채팅 목록 — Figma 69:1145 (거래가 확정된 상대와의 1:1 채팅방만 보인다)
// GET /chat/rooms — 상대·마지막 메시지·안 읽은 수. 새 메시지(user:<나> chat.message)가 오면 다시 불러온다.
import { Link } from "@tanstack/react-router";
import { AppBar, Badge, Body, BottomNav, Empty, ErrorBox, Icon, Loading, Meta, Screen, SectionTitle } from "../ds/index.ts";
import { chatApi } from "../lib/api.chat.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import { CharAvatar, InitialAvatar } from "./_charAvatar.tsx";
import "./C01.css";

export default function C01() {
  const q = useQuery(() => chatApi.rooms(), []);
  const { me } = useMe();
  useTopic(me ? `user:${me.id}` : null, (e) => {
    if (e.event === "chat.message") q.reload();
  });
  const ROOMS = q.data ?? [];

  return (
    <Screen>
      <AppBar title="채팅" />
      <Body gap={16} className="c01-body">
        <div className="c01-info">
          <Icon name="lock" size={18} />
          <p className="t-body-xs c-alt">근무가 확정되면 채팅할 수 있어요. 확정 전에는 보상을 제안해 주세요.</p>
        </div>

        <section className="ds-stack">
          <SectionTitle title={`진행 중인 거래 ${ROOMS.length}`} />
          {q.error && <ErrorBox message={q.error.message} onRetry={q.reload} />}
          {!q.data && !q.error && <Loading />}
          {q.data?.length === 0 && <Empty title="아직 열린 채팅방이 없어요" />}
          {ROOMS.map((r) => (
            <Link key={r.id} to={`/chat/${r.id}`} className="c01-room">
              {"character" in r.avatar ? <CharAvatar character={r.avatar.character} size={44} /> : <InitialAvatar initial={r.avatar.initial} size={44} />}
              <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <div className="ds-row" style={{ gap: 6 }}>
                  <span className="t-heading-s c-strong c01-ellipsis">{r.name}</span>
                  <Badge tone="outline">{r.role}</Badge>
                </div>
                <Meta items={r.deal} className="t-label-xs-md c-assist" />
                <p className="t-body-s c-neutral c01-ellipsis">{r.last}</p>
              </div>
              <div className="c01-meta">
                <span className="t-label-xs-md c-assist">{r.time}</span>
                {r.unread ? <span className="c01-unread t-label-xs-md">{r.unread}</span> : null}
              </div>
            </Link>
          ))}
        </section>

        <p className="t-body-xs c-assist" style={{ textAlign: "center" }}>
          새 거래가 확정되면 상대방과의 채팅방이 자동으로 열려요.
        </p>
      </Body>
      <BottomNav active="chat" />
    </Screen>
  );
}
