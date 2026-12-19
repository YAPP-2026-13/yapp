// C02 채팅방 — Figma 69:1210 (거래 확정 후 1:1 채팅)
// GET /chat/rooms/:id(+/messages: 최신 50개·읽음 처리, 위에서 "이전 메시지 보기" = ?before) · POST 보내기 · chat:<roomId> message.created 실시간 수신
// 빠른 답장 칩은 칩 글자를 그대로 보낸다. "근무 완료 확인"은 거래 완료(POST /deals/:id/complete, 노쇼 보증금 환불)도 같이 하고 방 정보를 다시 부른다. "거래 상세"는 내 역할에 맞는 거래 화면으로 (lib/api.chat.ts dealDetailPath).
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Button, ChatBubble, Chip, Icon, Meta, Screen } from "../ds/index.ts";
import { chatApi, useChatRoom } from "../lib/api.chat.ts";
import { useMe } from "../lib/session.ts";
import { Pending } from "./_pending.tsx";
import { CharAvatar } from "./_charAvatar.tsx";
import addIcon from "../assets/icons/c02-add.svg";
import sendIcon from "../assets/icons/c02-arrow-send.svg";
import "./C02.css";

const COMPLETE = "근무 완료 확인";
const QUICK = ["근무 정보", "매장 위치", COMPLETE];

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
      setSendError(e.message || "메시지를 보내지 못했어요. 다시 보내 주세요.");
      setDraft(text);
    });
  };

  const quick = (text: string) => {
    const h = room.data?.header;
    if (text !== COMPLETE || !h?.dealId || !h.canComplete) return send(text);
    setSendError(null);
    chatApi
      .completeDeal(h.dealId)
      .then(() => {
        send("근무를 마쳤어요. 완료를 확인했어요.");
        room.reload();
      })
      .catch((e: Error) => setSendError(e.message || "근무 완료를 확인하지 못했어요. 거래 상세에서 다시 해 주세요."));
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
            보상과 근무 시간은 채팅으로 바꿀 수 없어요. 바꾸려면 거래 상세에서 다시 합의하고 사장님 승인을 받아 주세요. 연락처나 계좌 같은 개인정보는 보내지 않는 게 안전해요.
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
        {messages.map((m) => (
          <ChatBubble key={m.id} from={m.from} message={m.text} time={m.time} avatar={<CharAvatar character={H.partnerCharacter} size={28} />} />
        ))}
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
            <Chip key={q} label={q} onClick={() => quick(q)} />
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
