// A07c 경매 종료 · 거래 만료 — Figma 57:1144
import { useNavigate } from "@tanstack/react-router";
import { Button } from "../ds/index.ts";
import heroClock from "../assets/img/hero-clock.svg";
import { A07Result, StepCard, type Step } from "./_A07Result.tsx";

const STEPS: Step[] = [
  { label: "사장님 승인", meta: ["12/24 15:10"] },
  { label: "대타 선택", meta: ["12/24 16:02"] },
  { label: "근무 시간 확인" },
  { label: "지원자 동의", meta: ["응답 없음"], state: "pending" },
  { label: "추가 보상 예치", meta: ["진행 안 됨", "결제되지 않았어요"], state: "pending" },
];

export default function A07c() {
  const navigate = useNavigate();
  return (
    <A07Result
      hero={heroClock}
      badge="거래 만료"
      title="근무를 확정하지 못했어요."
      subtitle={<p>근무 확정 기한이 지났어요.</p>}
      actions={
        <>
          <Button onClick={() => navigate({ to: "/shifts/new" })}>다시 등록하기</Button>
          <Button variant="secondary" onClick={() => navigate({ to: "/deals" })}>
            내 거래 보기
          </Button>
        </>
      }
    >
      <StepCard title="3단계에서 멈췄어요" caption="지원자가 기한 안에 동의하지 않아 거래가 만료됐어요." steps={STEPS} stopped />
    </A07Result>
  );
}
