// A05 보상 협상 · 근무자 — Figma 55:911
// GET /bids/:id (근무자 쪽). 다시 제안·수락·거절·철회. 최종 선택되면 A06으로 안내.
// shift:<id> 의 offer.countered(이 지원)·deal.selected 가 오면 다시 부른다.
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, Dot, Input, Screen, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import type { BidForWorker, Offer } from "../mocks/bids.ts";
import { Pending } from "./_pending.tsx";
import heroVector from "../assets/icons/a05-hero-vector.svg";
import avatarOther from "../assets/icons/a05-avatar-other.svg";
import avatarMe from "../assets/icons/a05-avatar-me.svg";
import "./A05.css";

const won = (n: number) => n.toLocaleString("ko-KR");
const now = () => new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function A05() {
  const { bidId = "b1" } = useParams({ strict: false }) as { bidId?: string };
  const q = useQuery(() => api.bidForWorker(bidId), [bidId]);
  useTopic(q.data ? `shift:${q.data.shiftId}` : null, (e) => {
    const d = e.data as { bidId?: string } | undefined;
    if (d?.bidId === bidId || e.event.startsWith("deal.") || e.event === "approval.updated" || e.event === "shift.closed") q.reload();
  });
  if (!q.data) return <Pending q={q} title="보상 협상" />;
  return <Negotiate v={q.data} reload={q.reload} />;
}

function Negotiate({ v, reload }: { v: BidForWorker; reload: () => void }) {
  const navigate = useNavigate();
  const BASE = v.base;
  const WORK_HOURS = +v.workHours.toFixed(1);
  const [offers, setOffers] = useState<Offer[]>(v.offers);
  const [seen, setSeen] = useState(v.offers);
  if (seen !== v.offers) {
    setSeen(v.offers);
    setOffers(v.offers);
  }
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const latestOther = [...offers].reverse().find((o) => o.from === "other")!;
  const last = offers[offers.length - 1]!;
  const waitingMe = isMock() ? last.from === "me" : !(v.active && last.from === "other" && last.status === "pending");
  const accepted = v.agreed ?? latestOther.amount;
  const total = BASE + accepted;
  const amountNum = Number(amount.replace(/[^0-9]/g, ""));
  const othersPending = v.active && last.from === "other" && last.status === "pending";

  const act = useAction(async (kind: "counter" | "accept" | "reject" | "withdraw") => {
    if (isMock()) {
      if (kind === "counter") counter();
      else navigate({ to: "/deals" });
      return;
    }
    if (kind === "counter") {
      await api.counter(v.bidId, amountNum, reason);
      setAmount("");
      setReason("");
    } else if (kind === "accept") await api.acceptOffer(v.bidId);
    else if (kind === "reject") await api.rejectOffer(v.bidId);
    else {
      await api.withdraw(v.bidId);
      return navigate({ to: "/deals" });
    }
    reload();
  });

  const counter = () => {
    if (!amountNum) return;
    const diff = Math.abs(amountNum - latestOther.amount);
    setOffers((list) => [
      ...list.map((o) => ({ ...o, status: "expired" as const })),
      { from: "me", status: "pending", who: "나", at: now(), kind: "새 제안", amount: amountNum, delta: `상대 제안과 ${won(diff)}원 차이`, reason: reason || undefined },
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
          <h2 className="t-heading-l c-strong">
            {v.deal?.status === "pending"
              ? "최종 선택됐어요!"
              : v.agreed !== null
                ? `+${won(v.agreed)}원에 합의했어요.`
                : othersPending
                  ? "새로운 보상 제안이 도착했어요."
                  : "보상 제안을 보냈어요."}
          </h2>
          <p className="t-body-s c-alt">
            {v.deal?.status === "pending"
              ? "조건을 확인하고 동의하면 근무가 확정돼요."
              : othersPending
                ? `대타 요청자가 다시 제안을 보냈어요. 경매 마감(${v.auctionEnd}) 전까지 응답할 수 있어요.`
                : `경매 마감(${v.auctionEnd}) 전까지 다시 제안할 수 있어요.`}
          </p>
        </section>

        <section className="a05-summary">
          <div className="ds-row" style={{ gap: 6 }}>
            <span className="a05-badge-green t-label-xs-md">{v.statusBadge}</span>
            <span className="a05-badge-muted t-label-xs-md">{v.deadline}</span>
          </div>
          <div className="ds-meta t-heading-s c-strong">
            <span>{v.store}</span>
            {v.category && (
              <>
                <Dot />
                <span>{v.category}</span>
              </>
            )}
          </div>
          <div className="ds-stack t-body-xs c-alt" style={{ gap: 2 }}>
            <span>{v.time}</span>
            <span>기본 급여 {won(BASE)}원 (사장님 지급)</span>
          </div>
        </section>

        <section className="ds-stack" style={{ gap: 10 }}>
          <SectionTitle title="보상 제안 내역" />
          {offers.map((o, i) => (
            <OfferCard key={i} offer={o} />
          ))}
          <p className="t-body-xs c-alt">협상 내역은 양측 모두 볼 수 있어요. 다른 지원자의 제안은 공개되지 않아요.</p>
        </section>

        <section className="a05-accept">
          <p className="t-heading-s c-white">+{won(accepted)}원을 수락하면</p>
          <Row label="기본 급여" value={[`${won(BASE)}원`, "사장님 지급"]} />
          <Row label="추가 보상" value={[`+${won(accepted)}원`, "요청자 지급"]} />
          <Row label="예상 총 보상" value={[`${won(total)}원`]} highlight />
          <Row label="시간당 환산" value={[`약 ${won(Math.round(total / WORK_HOURS / 100) * 100)}원 (휴게 제외 ${WORK_HOURS}시간)`]} />
        </section>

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
          <Button variant="text" block={false} disabled={!v.active && !isMock()} onClick={() => act.run("withdraw")}>
            지원 철회하기
          </Button>
          <p className="t-body-xs c-assist">최종 확정 전까지 철회할 수 있어요</p>
        </div>
      </main>

      {v.deal?.status === "pending" ? (
        <CtaBar hint="요청자가 나를 최종 선택했어요.">
          <Button onClick={() => navigate({ to: `/bids/${v.bidId}/final` })}>최종 조건 확인하기</Button>
        </CtaBar>
      ) : (
        <CtaBar hint={act.error ?? "수락해도 바로 확정되지 않아요. 사장님 승인과 최종 선택 뒤에 확정돼요."}>
          <Button variant="secondary" disabled={act.pending || (!isMock() && !othersPending)} onClick={() => act.run("reject")}>
            제안 거절
          </Button>
          <Button variant="secondary" disabled={!amountNum || act.pending || (!isMock() && (!v.active || (last.from === "me" && last.status === "pending")))} onClick={() => act.run("counter")}>
            다시 제안
          </Button>
          <Button disabled={waitingMe || act.pending} onClick={() => act.run("accept")}>
            제안 수락
          </Button>
        </CtaBar>
      )}
    </Screen>
  );
}

/** WF/Offer Card — 상대 제안은 왼쪽, 내 제안은 오른쪽 */
function OfferCard({ offer: o }: { offer: Offer }) {
  const tone = o.status === "expired" ? "expired" : o.from === "other" ? "other" : "me";
  return (
    <div className={`a05-offer ${o.from}`}>
      <div className={`bubble ${tone}`}>
        <div className="head">
          <img src={o.from === "me" ? avatarMe : avatarOther} width={20} height={20} alt="" />
          <span className="ds-meta who t-label-xs-md">
            <span>{o.who}</span>
            <Dot />
            <span>{o.at}</span>
          </span>
          {o.status === "expired" ? (
            <span className="status t-label-xs-md">만료</span>
          ) : o.from === "other" ? (
            <Badge tone="lime">응답 필요</Badge>
          ) : (
            <span className="status t-label-xs-md">상대 응답 대기</span>
          )}
        </div>
        <p className="kind t-body-s">{o.kind}</p>
        <div className="amount-row">
          <span className={`amount ${o.status === "pending" ? "t-heading-xl" : "t-heading-m"}`}>+{won(o.amount)}원</span>
          {o.delta && <span className="delta t-label-xs-md">{o.delta}</span>}
        </div>
        {o.reason && <p className="reason t-body-s">{o.reason}</p>}
      </div>
    </div>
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
