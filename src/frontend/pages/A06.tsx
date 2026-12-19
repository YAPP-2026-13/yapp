// A06 최종 낙찰 확인 · 근무자 — Figma 55:1008
// 지원 ID → 확정 대기 거래(GET /bids/:id → /deals/:id). 동의 POST /deals/:id/confirm, 거절 /cancel.
import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, ConfirmSheet, CtaBar, Dot, Empty, InfoRow, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { won } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { DealSummary } from "../mocks/deals.ts";
import { Pending } from "./_pending.tsx";
import heroCheck from "../assets/icons/a06-hero-check.svg";
import checkDark from "../assets/icons/a06-check-dark.svg";
import { StepCard, type Step } from "./_A07Result.tsx";
import "./A06.css";

export default function A06() {
  const navigate = useNavigate();
  const { bidId = "b1" } = useParams({ strict: false }) as { bidId?: string };
  const q = useQuery(() => api.dealForBid(bidId), [bidId]);
  // 요청자가 예치(동의)·취소하면 내 알림(user:<me>)으로 온다 → 다시 불러서 대기/확정 상태를 바꾼다
  const { me } = useMe();
  useTopic(me ? `user:${me.id}` : null, (e) => e.event === "notification.created" && String(e.data?.kind ?? "").startsWith("deal.") && q.reload());
  if (q.data === undefined) return <Pending q={q} title="최종 확인" />;
  if (q.data === null)
    return (
      <Screen>
        <AppBar title="최종 확인" back />
        <Body>
          <Empty title="아직 최종 선택되지 않았어요" description="요청자가 나를 선택하면 알려드릴게요." action={<Button onClick={() => navigate({ to: `/bids/${bidId}/negotiate` })}>협상 내역 보기</Button>} />
        </Body>
      </Screen>
    );
  return <Final d={q.data} reload={q.reload} />;
}

function Final({ d, reload }: { d: DealSummary; reload: () => void }) {
  const navigate = useNavigate();
  const [agree, setAgree] = useState(true);
  const [asking, setAsking] = useState(false);
  const [mockAgreed, setMockAgreed] = useState(false); // 목 모드: 동의해도 예치 전이라 이 화면에 남는다
  const agreed = !!d.workerAgreedAt || mockAgreed;
  const steps: Step[] = [
    { label: "사장님 승인", meta: [d.approvedAt] },
    { label: "대타 선택", meta: [d.selectedAt] },
    { label: "근무 시간 확인", meta: ["겹치는 근무가 없어요"] },
    { label: "내 최종 동의", meta: agreed ? [d.workerAgreedAt ?? "방금"] : ["내 차례예요", `${d.confirmBy}까지`], state: agreed ? "done" : "current" },
    { label: "추가 보상 예치", meta: [d.requesterAgreedAt ?? (agreed ? "요청자 차례예요" : "동의하면 요청자가 진행해요")], state: d.requesterAgreedAt ? "done" : agreed ? "current" : "pending" },
  ];
  const left = steps.filter((s) => (s.state ?? "done") !== "done").length;
  const hourly = Math.round(d.total / d.workHours / 100) * 100;
  const act = useAction(async (kind: "agree" | "reject") => {
    if (isMock()) return kind === "agree" ? setMockAgreed(true) : navigate({ to: "/deals", replace: true });
    if (kind === "reject") {
      await api.cancelDeal(d.dealId);
      return navigate({ to: "/deals", replace: true });
    }
    const deal = await api.confirmDeal(d.dealId);
    // 요청자가 아직 예치 전이면 이 화면에 남아 "기다리는 중"을 보여준다
    if (deal.status === "confirmed") navigate({ to: `/result/won?deal=${deal.id}`, replace: true });
    else reload();
  });

  return (
    <Screen>
      <AppBar title="최종 확인" back />
      <main className="ds-body a06-body">
        <section className="ds-stack" style={{ gap: 6, alignItems: "flex-start" }}>
          <img src={heroCheck} width={44} height={44} alt="" />
          <span className="a06-badge t-label-xs-md">최종 선택됨</span>
          <h2 className="t-heading-l c-strong">대타 요청자가 나를 최종 선택했어요</h2>
          <p className="t-body-s c-alt">조건을 확인하고 동의하면 요청자가 추가 보상을 예치해요. 예치가 끝나면 근무가 확정돼요.</p>
        </section>

        <section className="a06-card">
          <p className="t-heading-s c-strong">근무 정보</p>
          <InfoRow
            label="근무지"
            value={
              <span className="ds-meta">
                <span>{d.store}</span>
                {d.region && (
                  <>
                    <Dot />
                    <span>{d.region}</span>
                  </>
                )}
              </span>
            }
          />
          <InfoRow label="일시" value={d.time} />
          <InfoRow label="휴게" value={d.breakTime} />
          {d.tasks && <InfoRow label="업무" value={d.tasks} />}
        </section>

        <section className="a06-pay">
          <p className="t-heading-s c-strong">합의된 보상</p>
          <Row label="기본 급여">
            <span className="ds-meta">
              <span>{won(d.base)}원</span>
              <Dot />
              <span>사장님 지급</span>
            </span>
          </Row>
          <Row label="추가 보상">
            +{won(d.extra)}원
            <br />
            근무를 마치면 받아요
          </Row>
          <Row label="예상 총 보상" highlight>
            {won(d.total)}원
          </Row>
          <Row label="시급">
            약 {won(hourly)}원 (휴게 제외 {+d.workHours.toFixed(1)}시간)
          </Row>
          <p className="t-body-xs c-alt">요청자가 노쇼 보증금 {won(d.deposit)}원을 같이 예치해요. 확정 후 요청자가 취소하면 이 보증금을 보상으로 받아요.</p>
        </section>

        <StepCard
          title={left ? `근무 확정까지 ${left}단계 남았어요` : "근무가 확정됐어요"}
          caption={!left ? undefined : agreed ? "요청자가 추가 보상을 예치하면 확정돼요." : d.requesterAgreedAt ? "내가 동의하면 바로 확정돼요." : "이제 내 동의만 남았어요."}
          steps={steps}
          note="확정한 뒤에는 한쪽이 혼자 조건을 바꿀 수 없어요."
        />

        <label className="a06-agree">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span className="box">{agree && <img src={checkDark} width={18} height={18} alt="" />}</span>
          <span className="t-body-s c-normal">근무 조건과 합의된 보상에 동의해요</span>
        </label>
      </main>

      <CtaBar
        hint={
          act.error ??
          (d.status === "confirmed"
            ? "근무가 확정됐어요."
            : d.status === "canceled" || d.status === "expired"
              ? "이 거래는 끝났어요."
              : agreed
                ? `동의했어요. ${d.requester} 님이 예치하면 근무가 확정돼요.`
                : d.requesterAgreedAt
                  ? `${d.requester} 님이 예치를 마쳤어요. 동의하면 바로 확정돼요.`
                  : "동의하면 시간이 겹치는 다른 제안은 자동으로 마감돼요.")
        }
      >
        <Button variant="secondary" disabled={act.pending || d.status !== "pending"} onClick={() => setAsking(true)}>
          거절하기
        </Button>
        {d.status === "confirmed" ? (
          <Button className="a06-cta" onClick={() => navigate({ to: `/result/won?deal=${d.dealId}` })}>
            확정된 거래 보기
          </Button>
        ) : (
          <Button className="a06-cta" disabled={!agree || agreed || act.pending || d.status !== "pending"} onClick={() => act.run("agree")}>
            {agreed ? "예치를 기다려요" : "조건에 동의하기"}
          </Button>
        )}
      </CtaBar>

      {asking && (
        <ConfirmSheet
          title="제안을 거절할까요?"
          description="거절하면 이 거래는 끝나고 되돌릴 수 없어요."
          confirmLabel="거절하기"
          onConfirm={() => {
            setAsking(false);
            void act.run("reject");
          }}
          onClosed={() => setAsking(false)}
        />
      )}
    </Screen>
  );
}

function Row({ label, children, highlight = false }: { label: string; children: ReactNode; highlight?: boolean }) {
  return (
    <div className="a06-row">
      <span className="k t-body-s">{label}</span>
      <span className={`v t-body-s${highlight ? " hl" : ""}`}>{children}</span>
    </div>
  );
}
