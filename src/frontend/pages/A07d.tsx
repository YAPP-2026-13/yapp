// A07d 경매 종료 · 낙찰 실패 (근무자) — Figma 57:1203
import { useNavigate } from "@tanstack/react-router";
import { Button, Dot, InfoRow } from "../ds/index.ts";
import heroPerson from "../assets/img/hero-person.svg";
import { A07Result, ResultCard } from "./_A07Result.tsx";

export default function A07d() {
  const navigate = useNavigate();
  return (
    <A07Result
      hero={heroPerson}
      badge="미선정"
      title="이번에는 다른 지원자가 선택됐어요."
      subtitle={
        <>
          <span>카페 소복 성수점</span>
          <Dot />
          <span>12/25 10:00 – 18:00</span>
        </>
      }
      actions={<Button onClick={() => navigate({ to: "/" })}>다른 대타 찾기</Button>}
    >
      <ResultCard title="내 제안">
        <InfoRow label="마지막 제안" value="+35,000원" />
        <InfoRow label="상태" value="제안 종료" />
        <p className="t-body-xs c-alt">다른 지원자의 정보와 제안 금액은 공개되지 않아요.</p>
      </ResultCard>

      <section className="a07-hint">
        <p className="t-heading-s c-strong">먼저 제안받아 보세요</p>
        <p className="t-body-xs c-alt">근무 가능 시간을 등록하면 사장님이나 대타가 필요한 알바생이 먼저 근무를 제안해요.</p>
        <Button variant="secondary" onClick={() => navigate({ to: "/availability" })}>
          근무 가능 시간 등록
        </Button>
      </section>
    </A07Result>
  );
}
