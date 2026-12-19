// S08 지원자 상세 · A05 보상 협상 — Figma 36:462
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, Chip, CtaBar, Dot, Icon, InfoRow, Input, Meta, OfferCard, Screen, SectionDivider, SectionTitle, SpeechBubble, signedWon, type Offer } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import auctionVector from "../assets/icons/s08-auction-vector.svg";
import addSmall from "../assets/icons/add-small.svg";
import equalIcon from "../assets/icons/equal.svg";
import moneyUp from "../assets/icons/money-up.svg";
import { approvedIds } from "../mocks/demo.ts";
import { BASE_PAY, findApplicant, type Applicant } from "../mocks/people.ts";
import "./S08.css";

const won = (n: number) => n.toLocaleString("ko-KR");

const REASONS = ["오픈 준비 부탁해요", "경력을 우대해요", "마감까지 가능해요"];

export default function S08() {
  const { applicantId } = useParams({ strict: false }) as { applicantId?: string };
  const person = findApplicant(applicantId);
  return <ApplicantDetail key={person.id} person={person} />;
}

function ApplicantDetail({ person }: { person: Applicant }) {
  const navigate = useNavigate();
  const approved = approvedIds(["a2"]).includes(person.id);
  const [offers, setOffers] = useState<Offer[]>(person.offers);
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const last = offers[offers.length - 1]!;
  const theirs = [...offers].reverse().find((o) => o.from === "other")!;
  const hope = theirs.amount;
  const draft = amount ?? hope - 2000; // 입력 전엔 Figma 예시처럼 희망보다 2,000원 낮은 값으로 미리 보여준다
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
        delta: `${person.name} 제안과 ${signedWon(diff)}원 차이`,
        request: reason || undefined,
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
          <CharAvatar character={person.character} size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">{person.name}</p>
            <Meta items={person.stats} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              {person.badges.map((b) => (
                <Badge key={b}>{b}</Badge>
              ))}
              {approved ? <Badge tone="mint">사장님 승인</Badge> : <span className="ds-badge t-label-xs-md s08-badge-wait">승인 대기</span>}
            </div>
          </div>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="경력과 자격" />
          {person.profile.map((p) => (
            <InfoRow key={p.label} label={p.label} value={<Meta items={p.values} className="t-body-s c-strong" />} />
          ))}
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="보상 제안 내역" />
          {offers.map((o, i) => (
            <OfferCard key={i} offer={o} />
          ))}
          <p className="t-body-xs c-alt">양측 모두 볼 수 있고, 새 제안이 오면 이전 제안은 만료돼요.</p>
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
            <SpeechBubble label={`${person.name}님 제안을 수락하면`} tail="left" />
            <div className="s08-metrics">
              <div className="metric">
                <span className="t-label-xs-md">기본 급여</span>
                <span className="t-body-s v">{won(BASE_PAY)}</span>
              </div>
              <img src={addSmall} width={18} height={18} alt="더하기" />
              <div className="metric">
                <span className="t-label-xs-md">추가 보상</span>
                <span className="t-body-s v">+{won(hope)}</span>
              </div>
              <div className="s08-equal">
                <span className="icon">
                  <img src={equalIcon} width={18} height={18} alt="합계" />
                </span>
              </div>
              <div className="metric sum">
                <span className="t-label-xs-md">총 보상</span>
                <span className="t-body-s v total">{won(BASE_PAY + hope)}원</span>
              </div>
            </div>
            <p className="t-label-xs-md">기본 급여는 사장님이, 추가 보상은 내가 지급해요</p>
          </div>

          <Input
            label="다른 금액 제안하기"
            placeholder={`+${won(hope - 2000)}`}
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

          <Input label="제안 사유 (선택)" placeholder="예) 오픈 준비까지 해주시면 좋겠어요." value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="s08-chips">
            {REASONS.map((r) => (
              <Chip key={r} label={r} selected={reason === r} onClick={() => setReason(reason === r ? "" : r)} />
            ))}
          </div>
        </section>
      </Body>
      <CtaBar hint="수락해도 사장님 승인과 최종 선택 뒤에 근무가 확정돼요.">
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
