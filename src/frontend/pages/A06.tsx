// A06 최종 낙찰 확인 · 근무자 — Figma 55:1008
import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, ConfirmSheet, CtaBar, Dot, InfoRow, Screen } from "../ds/index.ts";
import heroCheck from "../assets/icons/a06-hero-check.svg";
import checkDark from "../assets/icons/a06-check-dark.svg";
import { StepCard, type Step } from "./_A07Result.tsx";
import { agreeFinal, endApplication } from "../mocks/demo.ts";
import "./A06.css";

// 가짜 데이터 (Figma 예시 값)
const STEPS: Step[] = [
  { label: "사장님 승인", meta: ["12/24 15:10"] },
  { label: "대타 선택", meta: ["12/24 16:02"] },
  { label: "근무 시간 확인", meta: ["겹치는 확정 근무 없음"] },
  { label: "나의 최종 동의", meta: ["지금 내 차례", "12/25 08:00까지"], state: "current" },
  { label: "추가 보상 예치", meta: ["동의 후 요청자가 진행"], state: "pending" },
];

export default function A06() {
  const navigate = useNavigate();
  const [agree, setAgree] = useState(true);
  const [asking, setAsking] = useState(false);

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
                <span>카페 소복 성수점</span>
                <Dot />
                <span>성수동</span>
              </span>
            }
          />
          <InfoRow label="일시" value="12/25 10:00 – 18:00" />
          <InfoRow label="휴게" value="1시간" />
          <InfoRow label="업무" value="음료 제조, 포스 계산" />
        </section>

        <section className="a06-pay">
          <p className="t-heading-s c-strong">합의된 보상</p>
          <Row label="기본 급여">
            <span className="ds-meta">
              <span>75,000원</span>
              <Dot />
              <span>사장님 지급</span>
            </span>
          </Row>
          <Row label="추가 보상">
            +28,000원
            <br />
            예치 후 근무 완료 시 지급
          </Row>
          <Row label="예상 총 보상" highlight>
            103,000원
          </Row>
          <Row label="시간당 환산">약 14,700원 (휴게 제외 7시간)</Row>
        </section>

        <StepCard
          title="근무 확정까지 2단계 남았어요"
          caption="내가 동의하면 요청자가 추가 보상을 예치해요."
          steps={STEPS}
          note="확정 후에는 어느 한쪽도 조건을 일방적으로 바꿀 수 없어요."
        />

        <label className="a06-agree">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span className="box">{agree && <img src={checkDark} width={18} height={18} alt="" />}</span>
          <span className="t-body-s c-normal">근무 조건과 합의된 보상에 동의해요</span>
        </label>
      </main>

      <CtaBar hint="동의하면 겹치는 시간의 다른 제안은 자동으로 종료돼요.">
        <Button variant="secondary" onClick={() => setAsking(true)}>
          제안 거절
        </Button>
        {/* 요청자가 예치해야 확정되므로 결과 화면이 아니라 내 거래로 간다 */}
        <Button
          className="a06-cta"
          disabled={!agree}
          onClick={() => {
            agreeFinal("r1", 28_000);
            navigate({ to: "/deals" });
          }}
        >
          조건에 동의하기
        </Button>
      </CtaBar>

      {asking && (
        <ConfirmSheet
          title="최종 제안을 거절할까요?"
          description="거절하면 이 대타 근무는 확정되지 않아요."
          confirmLabel="거절하기"
          onClosed={() => setAsking(false)}
          onConfirm={() => {
            endApplication("r1", "reject");
            navigate({ to: "/deals" });
          }}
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
