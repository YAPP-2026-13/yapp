// A07b 경매 종료 · 유찰 — Figma 57:1107
import { useNavigate } from "@tanstack/react-router";
import { Button, Dot, InfoRow } from "../ds/index.ts";
import heroEmptyGift from "../assets/img/hero-empty-gift.svg";
import { A07Result, ResultCard } from "./_A07Result.tsx";

export default function A07b() {
  const navigate = useNavigate();
  return (
    <A07Result
      hero={heroEmptyGift}
      badge="유찰"
      title="아직 대타를 찾지 못했어요."
      subtitle={
        <>
          <span>경매가 지원자 없이 마감됐어요</span>
          <Dot />
          <span>12/24 22:00</span>
        </>
      }
      actions={
        <>
          <Button onClick={() => navigate({ to: "/shifts/new" })}>조건 바꿔 다시 등록하기</Button>
          <Button variant="secondary" onClick={() => navigate({ to: "/deals" })}>
            대타 요청 닫기
          </Button>
        </>
      }
    >
      <ResultCard title="마감된 경매">
        <InfoRow
          label="근무"
          value={
            <>
              카페 소복 성수점
              <br />
              12/25 10:00 – 18:00
            </>
          }
        />
        <InfoRow label="첫 추가 보상" value="+20,000원" />
        <InfoRow label="지원자" value="0명" />
      </ResultCard>

      <section className="a07-hint">
        <p className="t-heading-s c-strong">조건을 바꿔 다시 모집해 보세요.</p>
        <div className="ds-stack t-body-xs c-alt" style={{ gap: 2 }}>
          <p>성수동 카페</p>
          <p>진행 중인 경매의 평균 추가 보상 +32,000원 (가상 데이터)</p>
        </div>
      </section>
    </A07Result>
  );
}
