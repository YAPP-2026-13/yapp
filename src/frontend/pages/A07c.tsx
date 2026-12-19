// A07c 경매 종료 · 거래 만료 — Figma 57:1144
import { useNavigate } from "@tanstack/react-router";
import { Button } from "../ds/index.ts";
import heroClock from "../assets/img/hero-clock.svg";
import { A07Result, CheckStep, ResultCard } from "./_A07Result.tsx";

const STEPS: { label: string; meta?: string[]; state: "done" | "pending" }[] = [
  { label: "사장님 승인", meta: ["12/24 15:10"], state: "done" },
  { label: "대타 선택", meta: ["12/24 16:02"], state: "done" },
  { label: "지원자 동의", meta: ["응답 없음"], state: "pending" },
  { label: "추가 보상 예치", meta: ["진행 안 됨", "결제되지 않았어요"], state: "pending" },
  { label: "근무 시간 확인", state: "done" },
];

export default function A07c() {
  const navigate = useNavigate();
  const done = STEPS.filter((s) => s.state === "done").length;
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
      <ResultCard title={`최종 낙찰 조건 ${done}/${STEPS.length}`} gap={10}>
        {STEPS.map((s) => (
          <CheckStep key={s.label} label={s.label} meta={s.meta} state={s.state} />
        ))}
      </ResultCard>
    </A07Result>
  );
}
