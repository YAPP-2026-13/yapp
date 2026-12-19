// S08 지원자 상세 · A05 보상 협상 — Figma 36:462
import { useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, Chip, CtaBar, Dot, Icon, InfoRow, Input, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { CharacterAvatar, CROPS } from "./S07.tsx";
import personOther from "../assets/icons/s08-person-other.svg";
import personMe from "../assets/icons/s08-person-me.svg";
import auctionVector from "../assets/icons/s08-auction-vector.svg";
import moneyUp from "../assets/icons/money-up.svg";
import infoIcon from "../assets/icons/s08-info.svg";
import "./S08.css";

const BASE_PAY = 75000;
const won = (n: number) => n.toLocaleString("ko-KR");

type Offer = {
  from: "me" | "other";
  status: "pending" | "expired";
  who: string;
  at: string;
  kind: string;
  amount: number;
  delta?: string;
  reason?: string;
};

const INITIAL_OFFERS: Offer[] = [
  { from: "me", status: "expired", who: "나", at: "12/19 14:00", kind: "첫 추가 보상", amount: 20000 },
  { from: "other", status: "expired", who: "김하린", at: "14:02", kind: "새 제안", amount: 30000, delta: "최초 조건과 10,000원 차이", reason: "카페 마감 경력 2년이에요." },
  { from: "me", status: "expired", who: "나", at: "15:10", kind: "다시 제안", amount: 25000, delta: "김하린 제안과 5,000원 차이", reason: "마감 청소까지 부탁드려요." },
  { from: "other", status: "pending", who: "김하린", at: "15:32", kind: "새 제안", amount: 28000, delta: "내 다시 제안과 3,000원 차이", reason: "오픈 준비도 같이 할게요." },
];

const REASONS = ["오픈 준비 부탁해요", "경력을 우대해요", "마감까지 가능해요"];

export default function S08() {
  const navigate = useNavigate();
  const router = useRouter();
  const [offers, setOffers] = useState(INITIAL_OFFERS);
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const last = offers[offers.length - 1]!;
  const theirs = [...offers].reverse().find((o) => o.from === "other")!;
  const hope = theirs.amount;
  const draft = amount ?? 26000; // 입력 전엔 Figma 예시 값으로 미리 보여준다
  const diff = draft - hope;
  const waitingMe = last.from === "other" && last.status === "pending";

  const sendCounter = () => {
    setOffers((prev) => [
      ...prev.map((o) => ({ ...o, status: "expired" as const })),
      {
        from: "me",
        status: "pending",
        who: "나",
        at: "방금",
        kind: "다시 제안",
        amount: draft,
        delta: `김하린 제안과 ${won(Math.abs(diff))}원 차이`,
        reason: reason || undefined,
      },
    ]);
    setAmount(null);
    setReason("");
  };

  return (
    <Screen>
      <AppBar title="지원자 상세" back />
      <Body gap={24}>
        <section className="s08-profile">
          <CharacterAvatar crop={CROPS.rudolph} size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">김하린</p>
            <Meta items={["신뢰도 4.8", "완료 거래 12건", "취소 0건"]} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              <Badge>본인 인증</Badge>
              <Badge>보건증</Badge>
              <span className="ds-badge t-label-xs-md s08-badge-wait">승인 대기</span>
            </div>
          </div>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="경력과 자격" />
          <InfoRow label="카페" value={<Meta items={["2년", "블루밍커피 바리스타"]} className="t-body-s c-strong" />} />
          <InfoRow label="자격" value="바리스타 2급" />
          <InfoRow label="가능 업무" value="음료 제조, 포스, 오픈과 마감" />
          <InfoRow label="가능 시간" value="12/25 08:00 – 20:00" />
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="보상 제안 내역" />
          {offers.map((o, i) => (
            <OfferCard key={i} offer={o} />
          ))}
          <p className="t-body-xs c-alt">협상 내역은 양측 모두 볼 수 있어요. 새 제안이 오면 이전 제안은 만료돼요.</p>
        </section>

        <section className="ds-card s08-counter">
          <div className="s08-counter-head">
            <span className="s08-auction" aria-hidden>
              <img src={auctionVector} width={16} height={18} alt="" />
            </span>
            <p className="t-heading-s c-strong" style={{ flex: 1 }}>
              역제안 보내기
            </p>
            <span className="ds-row" style={{ gap: 4 }}>
              <Icon name="christmas-clock" size={18} />
              <span className="t-label-xs-md c-primary">마감 3시간 전</span>
            </span>
          </div>

          <div className="s08-summary">
            <p className="t-label-xs-md">김하린님 제안을 수락하면</p>
            <div className="s08-metrics">
              <div>
                <span className="t-label-xs-md">기본 급여</span>
                <span className="t-body-s v">{won(BASE_PAY)}</span>
              </div>
              <div>
                <span className="t-label-xs-md">추가 보상</span>
                <span className="t-body-s v">+{won(hope)}</span>
              </div>
              <div>
                <span className="t-label-xs-md">총 보상</span>
                <span className="t-body-s v total">{won(BASE_PAY + hope)}원</span>
              </div>
            </div>
            <p className="t-label-xs-md">기본 급여는 사장님이, 추가 보상은 내가 지급해요</p>
          </div>

          <Input
            label="다른 금액 제안하기"
            placeholder="+26,000"
            suffix="원"
            inputMode="numeric"
            value={amount === null ? "" : `+${won(amount)}`}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^0-9]/g, "");
              setAmount(digits ? Number(digits) : null);
            }}
          />
          <div className="s08-chips">
            <Chip label="−1,000" onClick={() => setAmount(Math.max(0, draft - 1000))} />
            <Chip label="+1,000" onClick={() => setAmount(draft + 1000)} />
            <Chip label="+3,000" onClick={() => setAmount(draft + 3000)} />
            <Chip label="희망가로 맞추기" onClick={() => setAmount(hope)} />
          </div>

          <div className="s08-delta">
            <img src={moneyUp} width={20} height={20} alt="" />
            <div className="ds-meta">
              <span className="t-label-xs-md c-strong s08-semibold">
                {diff === 0 ? "희망과 같아요" : `희망보다 ${won(Math.abs(diff))}원 ${diff < 0 ? "낮아요" : "높아요"}`}
              </span>
              <Dot />
              <span className="t-label-xs-md c-neutral">총 보상 {won(BASE_PAY + draft)}원</span>
            </div>
          </div>

          <div className="ds-meta t-body-xs c-alt">
            <img src={infoIcon} width={18} height={18} alt="" />
            <span>1,000원 단위</span>
            <Dot />
            <span>12/24 22:00까지 유효해요</span>
          </div>

          <Input label="제안 사유 (선택)" placeholder="예) 오픈 준비까지 해주시면 좋겠어요." value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="s08-chips">
            {REASONS.map((r) => (
              <Chip key={r} label={r} selected={reason === r} onClick={() => setReason(reason === r ? "" : r)} />
            ))}
          </div>
        </section>
      </Body>
      <CtaBar hint="수락하면 추가 보상에 합의돼요. 근무 확정은 사장님 승인과 최종 선택 뒤에 이뤄져요.">
        <Button variant="secondary" onClick={() => navigate({ to: "/shifts/$shiftId/applicants", params: { shiftId: "r1" } })}>
          제안 거절
        </Button>
        <Button variant="secondary" disabled={!amount} onClick={sendCounter}>
          다시 제안하기
        </Button>
        <Button disabled={!waitingMe} onClick={() => navigate({ to: "/shifts/r1/share" })}>
          제안 수락
        </Button>
      </CtaBar>
    </Screen>
  );
}

/** WF/Offer Card — 상대 제안은 왼쪽(초록), 내 제안은 오른쪽(연한 라임). 만료되면 흐리게. */
function OfferCard({ offer: o }: { offer: Offer }) {
  const cls = ["s08-bubble", o.from, o.status].join(" ");
  const status = o.status === "expired" ? "만료" : o.from === "other" ? "응답 필요" : "응답 대기";
  const big = o.from === "other" && o.status === "pending";
  return (
    <div className={`s08-offer ${o.from}`}>
      <div className={cls}>
        <div className="head">
          <img src={o.from === "me" ? personMe : personOther} width={20} height={20} alt="" />
          <div className="ds-meta t-label-xs-md who">
            <span>{o.who}</span>
            <Dot />
            <span>{o.at}</span>
          </div>
          <span className="status t-label-xs-md">{status}</span>
        </div>
        <p className="t-body-s kind">{o.kind}</p>
        <div className="amount-row">
          <span className={big ? "t-heading-xl amount" : "t-heading-m amount"}>+{won(o.amount)}원</span>
          {o.delta && <span className="t-label-xs-md delta">{o.delta}</span>}
        </div>
        {o.reason && <p className="t-body-s reason">{o.reason}</p>}
      </div>
    </div>
  );
}
