// C01 채팅 목록 — Figma 69:1145 (거래가 확정된 상대와의 1:1 채팅방만 보인다)
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AppBar, Badge, Body, BottomNav, Icon, Meta, Screen, SectionTitle } from "../ds/index.ts";
import { CharAvatar, InitialAvatar } from "./_charAvatar.tsx";
import { confirmedApplicant } from "../mocks/demo.ts";
import "./C01.css";

type Room = { id: string; avatar: ReactNode; name: string; role: string; deal: string[]; last: string; time: string; unread?: number };

const rooms = (): Room[] => [
  {
    id: "c1",
    avatar: <CharAvatar character={confirmedApplicant().character} size={44} />,
    name: confirmedApplicant().name,
    role: "근무자",
    deal: ["카페 소복 성수점", "12/25 10:00 – 18:00"],
    last: "오픈 30분 전에 도착할게요!",
    time: "방금",
    unread: 2,
  },
  {
    id: "c2",
    avatar: <InitialAvatar initial="윈" size={44} />,
    name: "윈터마켓 팝업 사장님",
    role: "제안자",
    deal: ["직접 제안", "12/25 12:00 – 20:00"],
    last: "유니폼은 현장에서 드릴게요.",
    time: "1시간 전",
  },
];

export default function C01() {
  const list = rooms();
  return (
    <Screen>
      <AppBar title="채팅" />
      <Body gap={16} className="c01-body">
        <div className="c01-info">
          <Icon name="lock" size={18} />
          <p className="t-body-xs c-alt">근무가 확정되면 채팅할 수 있어요.</p>
        </div>

        <section className="ds-stack">
          <SectionTitle title={`진행 중인 거래 ${list.length}`} />
          {list.map((r) => (
            <Link key={r.id} to={`/chat/${r.id}`} className="c01-room">
              {r.avatar}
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
