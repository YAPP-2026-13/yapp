// C02 채팅방 — Figma 69:1210 (거래 확정 후 1:1 채팅)
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, Chip, Icon, Meta, Screen } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import addIcon from "../assets/icons/c02-add.svg";
import sendIcon from "../assets/icons/c02-arrow-send.svg";
import "./C02.css";

type Message = { id: number; from: "me" | "other"; text: string; time: string };

const INITIAL: Message[] = [
  { id: 1, from: "other", text: "안녕하세요! 내일 대타 맡은\n김하린이에요.", time: "16:42" },
  { id: 2, from: "me", text: "감사해요! 오픈 30분 전인\n9시 30분까지 와주시면 돼요.", time: "16:45" },
  { id: 3, from: "other", text: "복장은 검정 상의면 될까요?", time: "16:46" },
  { id: 4, from: "me", text: "네, 앞치마는 매장에 있어요.\n매니저님께도 말해둘게요.", time: "16:47" },
  { id: 5, from: "other", text: "오픈 30분 전에 도착할게요!", time: "16:48" },
];

const QUICK = ["근무 정보", "매장 위치", "근무 완료 확인"];

const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function C02() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>(INITIAL);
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
      <AppBar title="김하린" back />

      <div className="c02-pin">
        <div className="ds-row" style={{ gap: 12 }}>
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4, alignItems: "flex-start" }}>
            <span className="c02-badge t-label-xs-md">거래 확정</span>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-heading-s c-strong">카페 소복 성수점</p>
              <p className="t-heading-s c-strong">12/25 10:00 – 18:00</p>
            </div>
            <div className="ds-stack" style={{ gap: 2 }}>
              <p className="t-body-xs c-alt">총 보상 103,000원</p>
              <p className="t-body-xs c-alt">기본 75,000 + 추가 28,000 (예치 완료)</p>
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
          <Meta items={["12/24 16:40", "거래가 확정돼 채팅이 열렸어요"]} className="t-label-xs-md c-alt" />
        </div>
        {messages.map((m) =>
          m.from === "other" ? (
            <div key={m.id} className="c02-line">
              <CharAvatar character="reindeer" size={28} />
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
