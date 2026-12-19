// A07b 협상 종료 · 유찰 — Figma 57:1107
import { useNavigate } from "@tanstack/react-router";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { RESULT_VIEW } from "../mocks/data.ts";
import { Pending } from "./_pending.tsx";
import { Button, Dot, InfoRow } from "../ds/index.ts";
import heroEmptyGift from "../assets/img/hero-empty-gift.svg";
import { A07Result, ResultCard } from "./_A07Result.tsx";

export default function A07b() {
  const navigate = useNavigate();
  // 실제 모드: 가장 최근 유찰된 내 공고 (없으면 목 값으로 안내)
  const q = useQuery(() => api.result("unsold"), []);
  if (q.data === undefined) return <Pending q={q} title="협상 결과" backTo="/deals" />;
  const r = q.data ?? RESULT_VIEW;
  return (
    <A07Result
      hero={heroEmptyGift}
      badge="유찰"
      title="아직 대타를 찾지 못했어요."
      subtitle={
        <>
          <span>협상이 지원자 없이 마감됐어요</span>
          <Dot />
          <span>{r.closedAt}</span>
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
      <ResultCard title="마감된 협상">
        <InfoRow
          label="근무"
          value={
            <>
              {r.store}
              <br />
              {r.time}
            </>
          }
        />
        <InfoRow label="첫 추가 보상" value={r.firstExtra} />
        <InfoRow label="지원자" value={r.applicants} />
      </ResultCard>

      <section className="a07-hint">
        <p className="t-heading-s c-strong">조건을 바꿔 다시 모집해 보세요.</p>
        <div className="ds-stack t-body-xs c-alt" style={{ gap: 2 }}>
          <p>성수동 카페</p>
          <p>진행 중인 협상의 평균 추가 보상 +32,000원 (예시 데이터)</p>
        </div>
      </section>
    </A07Result>
  );
}
