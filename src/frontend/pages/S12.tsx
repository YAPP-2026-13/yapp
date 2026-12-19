// S12 거래 확정 · 낙찰 조건 — Figma 37:619
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, ChipGroup, CtaBar, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import moneySafeHero from "../assets/icons/money-safe-hero.svg";
import checkDark from "../assets/icons/check-dark.svg";
import { StepCard, StripeBar, type Step } from "./_A07Result.tsx";
import { depositForSelected, selectedApplicant } from "../mocks/demo.ts";
import { BASE_PAY } from "../mocks/people.ts";
import "./S12.css";

const STEPS = ["승인", "최종 선택", "합의와 예치", "근무 확정"];
const CURRENT_STEP = 2; // 0부터. "합의와 예치"

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

const conditions = (name: string, extra: number): Step[] => [
  { label: "사장님 승인", meta: ["12/24 15:10", "사장님의 OK를 받았어요"] },
  { label: "대타 선택", meta: ["12/24 16:02", name] },
  { label: "근무 시간 확인", meta: ["겹치는 확정 근무 없음"] },
  { label: "지원자 동의", meta: ["12/24 16:20"] },
  { label: "추가 보상 예치", meta: ["지금 내 차례", `${won(extra)} 예치`], state: "current" },
];

const METHODS = ["카드", "계좌이체", "간편결제"];

const AGREEMENTS = [
  { id: "terms", label: "근무 조건에 동의해요 (양측 모두 동의 필요)", required: true },
  { id: "policy", label: "취소와 정산 정책을 확인했어요", required: true },
  { id: "alarm", label: "알림 수신에 동의해요 (선택)", required: false },
];

export default function S12() {
  const navigate = useNavigate();
  const { name, extra } = selectedApplicant();
  const [method, setMethod] = useState(["카드"]);
  const [agreed, setAgreed] = useState<Record<string, boolean>>({ terms: true, policy: true, alarm: false });
  const canSubmit = AGREEMENTS.every((a) => !a.required || agreed[a.id]);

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
          <h2 className="t-heading-l c-strong">추가 보상을 예치하면 대타 근무가 확정돼요</h2>
        </div>

        <StepCard title="근무 확정까지 1단계 남았어요" caption="추가 보상을 예치하면 바로 확정돼요." steps={conditions(name, extra)} />

        <section className="ds-card" style={{ gap: 8 }}>
          <p className="t-heading-s c-strong">근무 계약 요약</p>
          <InfoRow label="근무지" value="카페 소복 성수점" />
          <InfoRow label="일시" value="12/25 10:00 – 18:00" />
          <InfoRow label="근무자" value={name} />
          <InfoRow label="요청자" value="이지민" />
          <InfoRow label="사장님" value={<Meta items={["카페 소복", "승인 완료"]} className="" />} />
        </section>

        <section className="s12-payment">
          <p className="t-heading-s c-strong">보상과 지급 흐름</p>
          <InfoRow label="기본 급여" value={<Meta items={[won(BASE_PAY), "사장님 → 근무자"]} className="" />} />
          <InfoRow label="추가 보상" value={<Meta items={[won(extra), "요청자 → 근무자"]} className="" />} />
          <InfoRow label="총 보상" value={<span className="total">{won(BASE_PAY + extra)}</span>} />
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 8 }}>
          <SectionTitle title="취소와 분쟁 처리" action="자세히" />
          <InfoRow label="요청자 취소" value="취소 시점과 합의 조건에 따라 처리" />
          <InfoRow label="근무자 취소" value={<Meta items={["대체 인력 모집", "신뢰도 반영"]} className="" />} />
          <InfoRow label="승인 취소" value={<Meta items={["거래 취소", "예치금 환불"]} className="" />} />
          <InfoRow label="분쟁" value="증빙 확인 후 정산" />
        </section>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <p className="t-heading-s c-normal">예치 수단 (모의)</p>
          <ChipGroup options={METHODS} value={method} onChange={setMethod} />
          <p className="t-body-xs c-alt">테스트 결제이며 실제 금액은 청구되지 않아요.</p>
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
      <CtaBar hint={`${name}님이 동의했어요. 예치하면 근무가 확정돼요.`}>
        <Button
          disabled={!canSubmit}
          onClick={() => {
            depositForSelected();
            navigate({ to: "/result/won" });
          }}
        >
          {won(extra)} 예치하고 확정하기
        </Button>
      </CtaBar>
    </Screen>
  );
}
