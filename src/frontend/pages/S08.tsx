// S08 지원자 상세 · A05 보상 협상 — Figma 36:462
// GET /bids/:id (요청자 쪽). 다시 제안 POST /bids/:id/offers, 수락 /accept → 승인 링크(S09), 거절 /reject.
// shift:<id> 의 offer.countered(이 지원)가 오면 다시 부른다.
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, Chip, CtaBar, Dot, Icon, InfoRow, Input, Meta, Screen, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import type { BidForRequester, Offer } from "../mocks/bids.ts";
import { Pending } from "./_pending.tsx";
import { CharacterAvatar, CROPS } from "./S07.tsx";
import personOther from "../assets/icons/s08-person-other.svg";
import personMe from "../assets/icons/s08-person-me.svg";
import auctionVector from "../assets/icons/s08-auction-vector.svg";
import moneyUp from "../assets/icons/money-up.svg";
import infoIcon from "../assets/icons/s08-info.svg";
import "./S08.css";

const won = (n: number) => n.toLocaleString("ko-KR");

const REASONS = ["오픈 준비 부탁해요", "경력을 우대해요", "마감까지 가능해요"];

export default function S08() {
  const { applicantId = "b1" } = useParams({ strict: false }) as { applicantId?: string };
  const q = useQuery(() => api.bidForRequester(applicantId), [applicantId]);
  useTopic(q.data ? `shift:${q.data.shiftId}` : null, (e) => {
    if ((e.data as { bidId?: string } | undefined)?.bidId === applicantId || e.event === "approval.updated") q.reload();
  });
  if (!q.data) return <Pending q={q} title="지원자 상세" />;
  return <Detail v={q.data} reload={q.reload} />;
}

function Detail({ v, reload }: { v: BidForRequester; reload: () => void }) {
  const navigate = useNavigate();
  const BASE_PAY = v.basePay;
  const [offers, setOffers] = useState<Offer[]>(v.offers);
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  // 서버에서 다시 받으면 내역을 바꾼다
  const [seen, setSeen] = useState(v.offers);
  if (seen !== v.offers) {
    setSeen(v.offers);
    setOffers(v.offers);
  }

  const last = offers[offers.length - 1]!;
  const theirs = [...offers].reverse().find((o) => o.from === "other") ?? last;
  const hope = theirs.amount;
  const draft = amount ?? (isMock() ? 26000 : hope - 1000); // 입력 전엔 Figma 예시 값으로 미리 보여준다
  const diff = draft - hope;
  const waitingMe = v.active && last.from === "other" && last.status === "pending";
  const mine = last.from === "me" && last.status === "pending";

  const act = useAction(async (kind: "counter" | "accept" | "reject") => {
    if (isMock()) {
      if (kind === "counter") sendCounterLocal();
      if (kind === "accept") navigate({ to: "/shifts/r1/share" });
      if (kind === "reject") navigate({ to: "/shifts/$shiftId/applicants", params: { shiftId: "r1" } });
      return;
    }
    if (kind === "counter") {
      await api.counter(v.bidId, draft, reason);
      setAmount(null);
      setReason("");
      reload();
    }
    if (kind === "accept") {
      await api.acceptOffer(v.bidId);
      navigate({ to: `/shifts/${v.shiftId}/share` });
    }
    if (kind === "reject") {
      if (waitingMe) await api.rejectOffer(v.bidId);
      navigate({ to: `/shifts/${v.shiftId}/applicants` });
    }
  });

  const sendCounterLocal = () => {
    setOffers((prev) => [
      ...prev.map((o) => ({ ...o, status: "expired" as const })),
      {
        from: "me",
        status: "pending",
        who: "나",
        at: "방금",
        kind: "다시 제안",
        amount: draft,
        delta: `${v.workerName} 제안과 ${won(Math.abs(diff))}원 차이`,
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
          <CharacterAvatar crop={CROPS[v.character]} size={64} />
          <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <p className="t-heading-l c-strong">{v.workerName}</p>
            <Meta items={v.stats} className="t-body-xs c-alt" />
            <div className="ds-row" style={{ gap: 6 }}>
              {v.badges.map((b) => (
                <Badge key={b}>{b}</Badge>
              ))}
              {v.approval === "사장님 승인" ? <Badge tone="green">{v.approval}</Badge> : <span className="ds-badge t-label-xs-md s08-badge-wait">{v.approval}</span>}
            </div>
          </div>
        </section>

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="경력과 자격" />
          {v.career.length === 0 && <p className="t-body-s c-alt">등록한 경력이 없어요.</p>}
          {v.career.map(([k, val], i) => (
            <InfoRow key={`${k}-${i}`} label={k} value={Array.isArray(val) ? <Meta items={val} className="t-body-s c-strong" /> : val} />
          ))}
        </section>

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
              <span className="t-label-xs-md c-primary">{v.deadline}</span>
            </span>
          </div>

          <div className="s08-summary">
            <p className="t-label-xs-md">{v.workerName}님 제안을 수락하면</p>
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
            <span>{v.validUntil}</span>
          </div>

          <Input label="제안 사유 (선택)" placeholder="예) 오픈 준비까지 해주시면 좋겠어요." value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="s08-chips">
            {REASONS.map((r) => (
              <Chip key={r} label={r} selected={reason === r} onClick={() => setReason(reason === r ? "" : r)} />
            ))}
          </div>
        </section>
      </Body>
      <CtaBar
        hint={
          act.error ??
          (v.agreed !== null
            ? `+${won(v.agreed)}원에 합의했어요. 사장님 승인 뒤 최종 선택할 수 있어요.`
            : mine && !isMock()
              ? `${v.workerName}님의 응답을 기다리고 있어요.`
              : "수락하면 추가 보상에 합의돼요. 근무 확정은 사장님 승인과 최종 선택 뒤에 이뤄져요.")
        }
      >
        <Button variant="secondary" disabled={act.pending} onClick={() => act.run("reject")}>
          제안 거절
        </Button>
        <Button variant="secondary" disabled={act.pending || (!isMock() && (!v.active || mine))} onClick={() => act.run("counter")}>
          다시 제안하기
        </Button>
        <Button disabled={!waitingMe || act.pending} onClick={() => act.run("accept")}>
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
