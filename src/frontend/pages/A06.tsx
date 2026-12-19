// A06 최종 낙찰 확인 · 근무자 — Figma 55:1008
import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Dot, InfoRow, Screen } from "../ds/index.ts";
import heroCheck from "../assets/icons/a06-hero-check.svg";
import checkWhite from "../assets/icons/a06-check-white.svg";
import checkDark from "../assets/icons/a06-check-dark.svg";
import stepCurrent from "../assets/icons/a06-step-current.svg";
import "./A06.css";

// 가짜 데이터 (Figma 예시 값)
type StepState = "done" | "current" | "pending";
const STEPS: { label: string; meta: string; state: StepState }[] = [
  { label: "사장님 승인", meta: "12/24 15:10", state: "done" },
  { label: "대타 선택", meta: "12/24 16:02", state: "done" },
  { label: "나의 최종 동의", meta: "확정 기한 12/25 08:00까지", state: "current" },
  { label: "추가 보상 예치", meta: "동의 후 요청자가 진행", state: "pending" },
  { label: "근무 시간 확인", meta: "겹치는 확정 근무 없음", state: "done" },
];

export default function A06() {
  const navigate = useNavigate();
  const [agree, setAgree] = useState(true);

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

      <CtaBar hint="동의하면 겹치는 시간의 다른 제안은 자동으로 종료돼요.">
        <Button variant="secondary" onClick={() => navigate({ to: "/deals" })}>
          제안 거절
        </Button>
        <Button className="a06-cta" disabled={!agree} onClick={() => navigate({ to: "/result/won" })}>
          조건에 동의하기
        </Button>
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
