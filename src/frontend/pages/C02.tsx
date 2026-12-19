// C02 채팅방 — Figma 69:1210 (거래 확정 후 1:1 채팅)
// GET /chat/rooms/:id(+/messages: 최신 50개·읽음 처리, 위에서 "이전 메시지 보기" = ?before) · POST 보내기 · chat:<roomId> message.created 실시간 수신
// 빠른 답장 칩은 칩 글자를 그대로 보낸다. "거래 상세"는 내 역할에 맞는 거래 화면으로 (lib/api.chat.ts dealDetailPath).
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Button, Chip, Icon, Meta, Screen } from "../ds/index.ts";
import { useChatRoom } from "../lib/api.chat.ts";
import { useMe } from "../lib/session.ts";
import { Pending } from "./_pending.tsx";
import { CharAvatar } from "./_charAvatar.tsx";
import addIcon from "../assets/icons/c02-add.svg";
import sendIcon from "../assets/icons/c02-arrow-send.svg";
import "./C02.css";

const QUICK = ["근무 정보", "매장 위치", "근무 완료 확인"];

export default function C02() {
  const navigate = useNavigate();
  const { roomId = "c1" } = useParams({ strict: false }) as { roomId?: string };
  const { me } = useMe();
  const room = useChatRoom(roomId, me?.id);
  const messages = room.data?.messages ?? [];
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // 새 메시지(맨 뒤)가 바뀔 때만 아래로. 이전 기록을 앞에 붙일 때는 그대로 둔다.
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  const send = (text: string) => {
    if (!text.trim()) return;
    setDraft("");
    setSendError(null);
    room.send(text).catch((e: Error) => {
      setSendError(e.message || "메시지를 보내지 못했어요.");
      setDraft(text);
    });
  };

  if (!room.data) return <Pending q={room} title="채팅" />;
  const H = room.data.header;

  return (
    <Screen>
      <AppBar title={H.partnerName} back />

      <div className="c02-pin">
        <div className="ds-row" style={{ gap: 12 }}>
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4, alignItems: "flex-start" }}>
            <span className="c02-badge t-label-xs-md">{H.badge}</span>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-heading-s c-strong">{H.store}</p>
              <p className="t-heading-s c-strong">{H.time}</p>
            </div>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-body-xs c-alt">{H.total}</p>
              {H.breakdown && <p className="t-body-xs c-alt">{H.breakdown}</p>}
            </div>
          </div>
          <Button variant="secondary" block={false} onClick={() => navigate({ to: H.detailTo ?? "/deals" })}>
            거래 상세
          </Button>
        </div>
        <div className="ds-row" style={{ gap: 6, alignItems: "flex-start" }}>
          <Icon name="lock" size={18} />
          <p className="t-label-xs-md c-alt" style={{ flex: 1 }}>
            보상과 근무 시간은 채팅으로 바꿀 수 없어요. 변경은 거래 상세에서 다시 합의하고 사장님 승인을 받아요. 연락처, 계좌 같은 개인정보는 공유하지 마세요.
          </p>
        </div>
      </div>

      <div className="c02-messages">
        {room.data.hasMore && (
          <button type="button" className="c02-older t-label-xs-md c-alt" onClick={() => void room.loadOlder()}>
            이전 메시지 보기
          </button>
        )}
        <div className="c02-system">
          <Meta items={[H.openedAt, "거래가 확정돼 채팅이 열렸어요"]} className="t-label-xs-md c-alt" />
        </div>
        {messages.map((m) =>
          m.from === "other" ? (
            <div key={m.id} className="c02-line">
              <CharAvatar character={H.partnerCharacter} size={28} />
              <p className="c02-bubble other t-body-s">{m.text}</p>
              <span className="t-label-xs-md c-assist">{m.time}</span>
            </div>
          ) : (
            <div key={m.id} className="c02-line me">
              <span className="t-label-xs-md c-assist">{m.time}</span>
              <p className="c02-bubble me t-body-s">{m.text}</p>
            </div>
          ),
        )}
        <div ref={endRef} className="c02-end" />
      </div>

      <form
        className="c02-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <div className="c02-quick">
          {QUICK.map((q) => (
            <Chip key={q} label={q} onClick={() => send(q)} />
          ))}
        </div>
        {sendError && <p className="t-body-xs" style={{ color: "var(--status-negative, #e5484d)" }}>{sendError}</p>}
        <div className="ds-row" style={{ gap: 8 }}>
          <button type="button" className="c02-icon-btn" aria-label="첨부">
            <img src={addIcon} width={24} height={24} alt="" />
          </button>
          <input className="c02-field t-body-s" placeholder="메시지 보내기" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" className="c02-send" aria-label="보내기" disabled={!draft.trim()}>
            <img src={sendIcon} width={18} height={18} alt="" />
          </button>
        </div>
      </form>
    </Screen>
  );
}
