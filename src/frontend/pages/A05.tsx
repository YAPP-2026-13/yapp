// A05 보상 협상 · 근무자 — Figma 55:911
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, ConfirmSheet, CtaBar, Dot, Input, OfferCard, Screen, SectionDivider, SectionTitle, signedWon, type Offer } from "../ds/index.ts";
import heroVector from "../assets/icons/a05-hero-vector.svg";
import { acceptOffer, endApplication } from "../mocks/demo.ts";
import "./A05.css";

// 가짜 데이터 (Figma 예시 값)
const BASE = 75_000;
const WORK_HOURS = 7;

const INITIAL: Offer[] = [
  { from: "other", status: "expired", who: "대타 요청자", at: "12/19 14:00", kind: "첫 추가 보상", amount: 20_000 },
  { from: "me", status: "expired", who: "나", at: "14:02", kind: "새 제안", amount: 30_000, delta: "최초 조건과 +10,000원 차이", request: "마감 정리까지 맡을게요." },
  { from: "other", status: "pending", who: "대타 요청자", at: "15:10", kind: "다시 제안", amount: 25_000, delta: "내 제안과 −5,000원 차이", request: "마감 청소까지 부탁드려요." },
];

const won = (n: number) => n.toLocaleString("ko-KR");
const ASK = {
  reject: { title: "보상 제안을 거절할까요?", description: "거절하면 이 대타의 보상 협상이 끝나요.", confirmLabel: "거절하기" },
  withdraw: { title: "지원을 철회할까요?", description: "철회하면 이 대타의 지원과 보상 협상이 끝나요.", confirmLabel: "철회하기" },
};
const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function A05() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState(INITIAL);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState<keyof typeof ASK | null>(null);

  const latestOther = [...offers].reverse().find((o) => o.from === "other")!;
  const waitingMe = offers[offers.length - 1]!.from === "me";
  const accepted = latestOther.amount;
  const total = BASE + accepted;
  const amountNum = Number(amount.replace(/[^0-9]/g, ""));

  const counter = () => {
    if (!amountNum) return;
    setOffers((list) => [
      ...list.map((o) => ({ ...o, status: "expired" as const })),
      { from: "me", status: "pending", who: "나", at: now(), kind: "새 제안", amount: amountNum, delta: `상대 제안과 ${signedWon(amountNum - latestOther.amount)}원 차이`, request: reason || undefined },
    ]);
    setAmount("");
    setReason("");
  };

  return (
    <Screen>
      <AppBar title="보상 협상" back />
      <main className="ds-body a05-body">
        <section className="ds-stack" style={{ gap: 4 }}>
          <span className="a05-hero">
            <img src={heroVector} alt="" />
          </span>
          <h2 className="t-heading-l c-strong">새로운 보상 제안이 도착했어요.</h2>
          <p className="t-body-s c-alt">대타 요청자가 다시 제안을 보냈어요. 경매 마감(12/24 22:00) 전까지 응답할 수 있어요.</p>
        </section>

        <section className="a05-summary">
          <div className="ds-row" style={{ gap: 6 }}>
            <span className="a05-badge-green t-label-xs-md">경매 진행 중</span>
            <span className="a05-badge-muted t-label-xs-md">마감까지 3시간</span>
          </div>
          <div className="ds-meta t-heading-s c-strong">
            <span>카페 소복 성수점</span>
            <Dot />
            <span>카페</span>
          </div>
          <div className="ds-stack t-body-xs c-alt" style={{ gap: 2 }}>
            <span>12/25 10:00 – 18:00</span>
            <span>기본 급여 {won(BASE)}원 (사장님 지급)</span>
          </div>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="보상 제안 내역" />
          {offers.map((o, i) => (
            <OfferCard key={i} offer={o} />
          ))}
          <p className="t-body-xs c-alt">양측 모두 볼 수 있고, 다른 지원자의 제안은 공개되지 않아요.</p>
        </section>

        <section className="a05-accept">
          <p className="t-heading-s c-strong">+{won(accepted)}원을 수락하면</p>
          <Row label="기본 급여" value={[`${won(BASE)}원`, "사장님 지급"]} />
          <Row label="추가 보상" value={[`+${won(accepted)}원`, "요청자 지급"]} />
          <Row label="예상 총 보상" value={[`${won(total)}원`]} highlight />
          <Row label="시간당 환산" value={[`약 ${won(Math.round(total / WORK_HOURS / 100) * 100)}원 (휴게 제외 ${WORK_HOURS}시간)`]} />
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <p className="t-heading-s c-strong">다시 제안하기</p>
          <Input
            inputMode="numeric"
            placeholder="+28,000"
            suffix="원"
            value={amount}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/[^0-9]/g, ""));
              setAmount(n ? `+${won(n)}` : "");
            }}
          />
          <div className="ds-meta t-body-xs c-alt">
            <span>1,000원 단위</span>
            <Dot />
            <span>새 제안을 보내면 이전 제안은 만료돼요</span>
          </div>
          <Input label="제안 사유 (선택)" placeholder="예) 오픈 준비도 같이 할게요." value={reason} onChange={(e) => setReason(e.target.value)} />
        </section>

        <div className="a05-withdraw">
          <Button variant="text" block={false} onClick={() => setAsking("withdraw")}>
            지원 철회하기
          </Button>
          <p className="t-body-xs c-assist">최종 확정 전까지 철회할 수 있어요</p>
        </div>
      </main>

      <CtaBar hint="수락해도 사장님 승인과 최종 선택 뒤에 근무가 확정돼요.">
        <Button variant="secondary" onClick={() => setAsking("reject")}>
          제안 거절
        </Button>
        <Button variant="secondary" disabled={!amountNum} onClick={counter}>
          다시 제안
        </Button>
        <Button
          disabled={waitingMe}
          onClick={() => {
            acceptOffer("r1", accepted);
            navigate({ to: "/deals" });
          }}
        >
          제안 수락
        </Button>
      </CtaBar>

      {asking && (
        <ConfirmSheet
          {...ASK[asking]}
          onClosed={() => setAsking(null)}
          onConfirm={() => {
            endApplication("r1", asking);
            navigate({ to: "/deals" });
          }}
        />
      )}
    </Screen>
  );
}

function Row({ label, value, highlight = false }: { label: string; value: string[]; highlight?: boolean }) {
  return (
    <div className="a05-row">
      <span className="k t-body-s">{label}</span>
      <span className={`v t-body-s${highlight ? " hl" : ""}`}>
        {value.map((v, i) => (
          <span key={v} className="ds-row" style={{ gap: 6 }}>
            {i > 0 && <Dot />}
            {v}
          </span>
        ))}
      </span>
    </div>
  );
}
