// A06 최종 낙찰 확인 · 근무자 — Figma 55:1008
// 지원 ID → 확정 대기 거래(GET /bids/:id → /deals/:id). 동의 POST /deals/:id/confirm, 거절 /cancel.
import { useState, type ReactNode } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Dot, Empty, InfoRow, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { won } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { DealSummary } from "../mocks/deals.ts";
import { Pending } from "./_pending.tsx";
import heroCheck from "../assets/icons/a06-hero-check.svg";
import checkWhite from "../assets/icons/a06-check-white.svg";
import checkDark from "../assets/icons/a06-check-dark.svg";
import stepCurrent from "../assets/icons/a06-step-current.svg";
import "./A06.css";

type StepState = "done" | "current" | "pending";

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
          <Empty title="아직 최종 선택되지 않았어요" description="요청자가 나를 선택하면 알림으로 알려드려요." action={<Button onClick={() => navigate({ to: `/bids/${bidId}/negotiate` })}>협상 내역 보기</Button>} />
        </Body>
      </Screen>
    );
  return <Final d={q.data} reload={q.reload} />;
}

function Final({ d, reload }: { d: DealSummary; reload: () => void }) {
  const navigate = useNavigate();
  const [agree, setAgree] = useState(true);
  const agreed = !!d.workerAgreedAt;
  const STEPS: { label: string; meta: string; state: StepState }[] = [
    { label: "사장님 승인", meta: d.approvedAt, state: "done" },
    { label: "대타 선택", meta: d.selectedAt, state: "done" },
    { label: "나의 최종 동의", meta: agreed ? d.workerAgreedAt! : `확정 기한 ${d.confirmBy}까지`, state: agreed ? "done" : "current" },
    { label: "추가 보상 예치", meta: d.requesterAgreedAt ?? "동의 후 요청자가 진행", state: d.requesterAgreedAt ? "done" : agreed ? "current" : "pending" },
    { label: "근무 시간 확인", meta: "겹치는 확정 근무 없음", state: "done" },
  ];
  const hourly = Math.round(d.total / d.workHours / 100) * 100;
  const act = useAction(async (kind: "agree" | "reject") => {
    if (isMock()) return navigate({ to: kind === "agree" ? "/result/won" : "/deals" });
    if (kind === "reject") {
      await api.cancelDeal(d.dealId);
      return navigate({ to: "/deals" });
    }
    const deal = await api.confirmDeal(d.dealId);
    // 요청자가 아직 예치 전이면 이 화면에 남아 "기다리는 중"을 보여준다
    if (deal.status === "confirmed") navigate({ to: `/result/won?deal=${deal.id}` });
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
          <p className="t-heading-s c-white">합의된 보상</p>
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
            예치 후 근무 완료 시 지급
          </Row>
          <Row label="예상 총 보상" highlight>
            {won(d.total)}원
          </Row>
          <Row label="시간당 환산">
            약 {won(hourly)}원 (휴게 제외 {+d.workHours.toFixed(1)}시간)
          </Row>
        </section>

        <section className="a06-card" style={{ gap: 10 }}>
          <p className="t-heading-s c-strong">근무 확정 조건</p>
          {STEPS.map((s) => (
            <CheckStep key={s.label} {...s} />
          ))}
          <p className="t-body-xs c-alt">확정 후에는 어느 한쪽도 조건을 일방적으로 바꿀 수 없어요.</p>
        </section>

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
              ? "이 거래는 종료됐어요."
              : agreed
                ? `동의했어요. ${d.requester}님이 예치하면 근무가 확정돼요.`
                : d.requesterAgreedAt
                  ? `${d.requester}님이 예치를 마쳤어요. 동의하면 바로 확정돼요.`
                  : "동의하면 겹치는 시간의 다른 제안은 자동으로 종료돼요.")
        }
      >
        <Button variant="secondary" disabled={act.pending || d.status !== "pending"} onClick={() => act.run("reject")}>
          제안 거절
        </Button>
        {d.status === "confirmed" ? (
          <Button className="a06-cta" onClick={() => navigate({ to: `/result/won?deal=${d.dealId}` })}>
            확정된 거래 보기
          </Button>
        ) : (
          <Button className="a06-cta" disabled={!agree || agreed || act.pending || d.status !== "pending"} onClick={() => act.run("agree")}>
            {agreed ? "예치 기다리는 중" : "조건에 동의하기"}
          </Button>
        )}
      </CtaBar>
    </Screen>
  );
}

/** WF/Check Step — Done | Current | Pending */
function CheckStep({ label, meta, state }: { label: string; meta: string; state: StepState }) {
  return (
    <div className={`a06-step ${state}`}>
      {state === "done" ? (
        <span className="dot done">
          <img src={checkWhite} width={18} height={18} alt="" />
        </span>
      ) : state === "current" ? (
        <img src={stepCurrent} width={22} height={22} alt="" />
      ) : (
        <span className="dot pending" />
      )}
      <span className="txt">
        <span className={state === "current" ? "t-heading-s c-strong" : `t-body-s ${state === "done" ? "c-strong" : "c-assist"}`}>{label}</span>
        <span className="t-label-xs-md c-assist">{meta}</span>
      </span>
    </div>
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
