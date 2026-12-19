// S12 거래 확정 · 낙찰 조건 — Figma 37:619
// 이 공고의 확정 대기 거래(GET /deals). 동의 POST /deals/:id/confirm — 양쪽 다 동의하면 낙찰(A07-a).
// shift:<id> 의 deal.* 가 오면 다시 부른다 (근무자가 A06에서 동의하면 바로 반영).
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, ChipGroup, CtaBar, Empty, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { won } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { DealSummary } from "../mocks/deals.ts";
import { Pending } from "./_pending.tsx";
import moneySafeHero from "../assets/icons/money-safe-hero.svg";
import checkDark from "../assets/icons/check-dark.svg";
import { StepCard, StripeBar, type Step } from "./_A07Result.tsx";
import "./S12.css";

const STEPS = ["승인", "최종 선택", "합의와 예치", "근무 확정"];
const CURRENT_STEP = 2; // 0부터. "합의와 예치"

const METHODS = ["카드", "계좌이체", "간편결제"];

const AGREEMENTS = [
  { id: "terms", label: "근무 조건에 동의해요 (양쪽 모두 필요)", required: true },
  { id: "policy", label: "취소와 정산 정책을 확인했어요", required: true },
  { id: "alarm", label: "알림 받기에 동의해요 (선택)", required: false },
];

export default function S12() {
  const navigate = useNavigate();
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const q = useQuery(() => api.dealForShift(shiftId), [shiftId]);
  const { me } = useMe();
  useTopic(`shift:${shiftId}`, (e) => e.event.startsWith("deal.") && q.reload());
  // 근무자 동의(deal.agreed)는 공고 토픽이 아니라 내 알림으로만 온다
  useTopic(me ? `user:${me.id}` : null, (e) => e.event === "notification.created" && String(e.data?.kind ?? "").startsWith("deal.") && q.reload());
  if (q.data === undefined) return <Pending q={q} title="거래 확정" />;
  if (q.data === null)
    return (
      <Screen>
        <AppBar title="거래 확정" back />
        <Body>
          <Empty
            title="확정을 기다리는 거래가 없어요"
            description="지원자를 최종 선택하면 여기서 확정할 수 있어요."
            action={<Button onClick={() => navigate({ to: `/shifts/${shiftId}/select` })}>최종 선택하러 가기</Button>}
          />
        </Body>
      </Screen>
    );
  return <Confirm d={q.data} reload={q.reload} />;
}

function Confirm({ d, reload }: { d: DealSummary; reload: () => void }) {
  const navigate = useNavigate();
  const [method, setMethod] = useState(["카드"]);
  const workerOk = !!d.workerAgreedAt;
  const iAgreed = !!d.requesterAgreedAt;
  // 지금 예치할 금액 = 추가 보상 + 노쇼 보증금(기본 급여의 절반)
  const toDeposit = d.extra + d.deposit;
  const confirm = useAction(async () => {
    if (isMock()) return navigate({ to: "/result/won", replace: true });
    const deal = await api.confirmDeal(d.dealId);
    if (deal.status === "confirmed") navigate({ to: `/result/won?deal=${deal.id}`, replace: true });
    else reload();
  });
  const [agreed, setAgreed] = useState<Record<string, boolean>>({ terms: true, policy: true, alarm: false });
  const canSubmit = AGREEMENTS.every((a) => !a.required || agreed[a.id]);
  const CONDITIONS: Step[] = [
    { label: "사장님 승인", meta: [d.approvedAt, "사장님이 승인했어요"].filter(Boolean) },
    { label: "대타 선택", meta: [d.selectedAt, d.worker] },
    { label: "근무 시간 확인", meta: ["겹치는 근무가 없어요"] },
    { label: "지원자 동의", meta: [d.workerAgreedAt ?? "동의를 기다려요"], state: workerOk ? "done" : "current" },
    { label: "추가 보상·보증금 예치", meta: iAgreed ? [d.requesterAgreedAt!, `${won(toDeposit)}원 예치`] : ["내 차례예요", `${won(toDeposit)}원 예치`], state: iAgreed ? "done" : workerOk ? "current" : "pending" },
  ];
  const left = CONDITIONS.filter((s) => (s.state ?? "done") !== "done").length;

  return (
    <Screen>
      <AppBar title="거래 확정" back />
      <Body gap={24} className="s12 a07-info96">
        <div className="s12-steps">
          {STEPS.map((s, i) => (
            <div key={s} className="step">
              {i <= CURRENT_STEP ? <StripeBar /> : <span className="s12-step-empty" />}
              <span className={`t-label-xs-md ${i === CURRENT_STEP ? "c-strong" : "c-assist"}`}>{s}</span>
            </div>
          ))}
        </div>

        <div className="ds-stack" style={{ gap: 8 }}>
          <img src={moneySafeHero} width={44} height={44} alt="" />
          <h2 className="t-heading-l c-strong">추가 보상과 보증금을 예치하면 대타 근무가 확정돼요</h2>
        </div>

        <StepCard
          title={left ? `근무 확정까지 ${left}단계 남았어요` : "근무가 확정됐어요"}
          caption={iAgreed ? `${d.worker} 님이 동의하면 바로 확정돼요.` : workerOk ? "이제 추가 보상 예치만 남았어요." : "먼저 예치해 두면 지원자가 동의하는 순간 확정돼요."}
          steps={CONDITIONS}
        />

        <section className="ds-card" style={{ gap: 8 }}>
          <p className="t-heading-s c-strong">근무 계약 요약</p>
          <InfoRow label="근무지" value={d.store} />
          <InfoRow label="일시" value={d.time} />
          <InfoRow label="근무자" value={d.worker} />
          <InfoRow label="요청자" value={d.requester} />
          <InfoRow label="사장님" value={<Meta items={[d.store.replace(/\s+\S+점$/, ""), "승인했어요"]} className="" />} />
        </section>

        <section className="s12-payment">
          <p className="t-heading-s c-strong">보상과 지급 흐름</p>
          <InfoRow label="기본 급여" value={<Meta items={[`${won(d.base)}원`, "사장님 → 근무자"]} className="" />} />
          <InfoRow label="추가 보상" value={<Meta items={[`${won(d.extra)}원`, "요청자 → 근무자"]} className="" />} />
          <InfoRow label="총 보상" value={<span className="total">{won(d.total)}원</span>} />
          <InfoRow label="노쇼 보증금" value={<Meta items={[`${won(d.deposit)}원`, "기본 급여의 절반, 근무가 끝나면 돌려드려요"]} className="" />} />
          <InfoRow label="지금 예치할 금액" value={<span className="total">{won(toDeposit)}원</span>} />
          <p className="t-body-xs c-alt">추가 보상 {won(d.extra)}원과 노쇼 보증금 {won(d.deposit)}원을 같이 예치해요.</p>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 8 }}>
          <SectionTitle title="취소와 분쟁 처리" action="자세히" />
          <InfoRow label="근무자 노쇼" value="노쇼를 신고하면 보증금을 모두 돌려드려요" />
          <InfoRow label="요청자 취소" value="확정 후 취소하면 보증금은 근무자에게 보상으로 가요" />
          <InfoRow label="근무자 취소" value={<Meta items={["새 근무자 모집", "신뢰도에 반영"]} className="" />} />
          <InfoRow label="승인 취소" value={<Meta items={["거래 취소", "예치금 환불"]} className="" />} />
          <InfoRow label="분쟁" value="증빙을 확인하고 정산해요" />
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <p className="t-heading-s c-normal">예치 수단 (테스트)</p>
          <ChipGroup options={METHODS} value={method} onChange={setMethod} />
          <p className="t-body-xs c-alt">테스트 결제라서 실제로 돈이 나가지 않아요.</p>
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 12 }}>
          {AGREEMENTS.map((a) => (
            <label key={a.id} className="s12-check">
              <input type="checkbox" checked={!!agreed[a.id]} onChange={(e) => setAgreed({ ...agreed, [a.id]: e.target.checked })} />
              <span className="box">{agreed[a.id] && <img src={checkDark} width={18} height={18} alt="" />}</span>
              <span className="t-body-s c-normal">{a.label}</span>
            </label>
          ))}
        </section>
      </Body>
      <CtaBar
        hint={
          confirm.error ??
          (d.status === "confirmed"
            ? "근무가 확정됐어요."
            : iAgreed
              ? `예치했어요. ${d.worker} 님이 동의하면 근무가 확정돼요.`
              : workerOk
                ? `${d.worker} 님이 조건에 동의했어요.`
                : `${d.worker} 님의 동의를 기다리고 있어요.`)
        }
      >
        {d.status === "confirmed" ? (
          <Button onClick={() => navigate({ to: `/result/won?deal=${d.dealId}` })}>확정된 거래 보기</Button>
        ) : (
          <Button disabled={!canSubmit || iAgreed || confirm.pending} onClick={() => confirm.run()}>
            {won(toDeposit)}원 예치하고 확정하기
          </Button>
        )}
      </CtaBar>
    </Screen>
  );
}
