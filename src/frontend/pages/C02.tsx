// C02 채팅방 — Figma 69:1210 (거래 확정 후 1:1 채팅)
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Button, ChatBubble, Chip, Icon, Meta, Screen } from "../ds/index.ts";
import { CharAvatar, InitialAvatar } from "./_charAvatar.tsx";
import addIcon from "../assets/icons/c02-add.svg";
import sendIcon from "../assets/icons/c02-arrow-send.svg";
import { confirmedApplicant } from "../mocks/demo.ts";
import { BASE_PAY } from "../mocks/people.ts";
import "./C02.css";

type Message = { id: number; from: "me" | "other"; text: string; time: string };

type Room = { name: string; avatar: ReactNode; store: string; time: string; total: string; pay: string; opened: string; messages: Message[] };

const won = (n: number) => n.toLocaleString("ko-KR");

/** c2는 직접 제안한 사장님, 나머지는 내 대타로 확정된 근무자와의 채팅 */
const findRoom = (id?: string): Room => {
  if (id === "c2")
    return {
      name: "윈터마켓 팝업 사장님",
      avatar: <InitialAvatar initial="윈" size={28} />,
      store: "윈터마켓 팝업스토어",
      time: "12/25 12:00 – 20:00",
      total: "90,000",
      pay: "기본 80,000 + 추가 10,000 (예치 완료)",
      opened: "12/24 15:10",
      messages: [
        { id: 1, from: "other", text: "안녕하세요! 제안 수락해\n주셔서 감사해요.", time: "15:12" },
        { id: 2, from: "me", text: "안녕하세요! 따로 챙겨갈\n준비물이 있을까요?", time: "15:20" },
        { id: 3, from: "other", text: "유니폼은 현장에서 드릴게요.", time: "15:24" },
      ],
    };
  const who = confirmedApplicant();
  return {
    name: who.name,
    avatar: <CharAvatar character={who.character} size={28} />,
    store: "카페 소복 성수점",
    time: "12/25 10:00 – 18:00",
    total: won(BASE_PAY + who.extra),
    pay: `기본 ${won(BASE_PAY)} + 추가 ${won(who.extra)} (예치 완료)`,
    opened: "12/24 16:40",
    messages: [
      { id: 1, from: "other", text: `안녕하세요! 내일 대타 맡은\n${who.name}이에요.`, time: "16:42" },
      { id: 2, from: "me", text: "감사해요! 오픈 30분 전인\n9시 30분까지 와주시면 돼요.", time: "16:45" },
      { id: 3, from: "other", text: "복장은 검정 상의면 될까요?", time: "16:46" },
      { id: 4, from: "me", text: "네, 앞치마는 매장에 있어요.\n매니저님께도 말해둘게요.", time: "16:47" },
      { id: 5, from: "other", text: "오픈 30분 전에 도착할게요!", time: "16:48" },
    ],
  };
};

const QUICK = ["근무 정보", "매장 위치", "근무 완료 확인"];

const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function C02() {
  const { roomId } = useParams({ strict: false }) as { roomId?: string };
  return <ChatRoom key={roomId} room={findRoom(roomId)} />;
}

function ChatRoom({ room }: { room: Room }) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>(room.messages);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setMessages((m) => [...m, { id: Date.now(), from: "me", text: t, time: now() }]);
    setDraft("");
  };

  return (
    <Screen>
      <AppBar title={room.name} back />

      <div className="c02-pin">
        <div className="ds-row" style={{ gap: 12 }}>
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4, alignItems: "flex-start" }}>
            <span className="c02-badge t-label-xs-md">거래 확정</span>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-heading-s c-strong">{room.store}</p>
              <p className="t-heading-s c-strong">{room.time}</p>
            </div>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-body-xs c-alt">총 보상 {room.total}원</p>
              <p className="t-body-xs c-alt">{room.pay}</p>
            </div>
          </div>
          <Button variant="secondary" block={false} onClick={() => navigate({ to: "/deals" })}>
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
        <div className="c02-system">
          <Meta items={[room.opened, "거래가 확정돼 채팅이 열렸어요"]} className="t-label-xs-md c-alt" />
        </div>
        {messages.map((m) => (
          <ChatBubble key={m.id} from={m.from} message={m.text} time={m.time} avatar={room.avatar} />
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
            <Chip key={q} label={q} />
          ))}
        </div>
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
