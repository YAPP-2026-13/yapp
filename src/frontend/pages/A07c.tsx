// A07c 경매 종료 · 거래 만료 — Figma 57:1144
// ?deal=<id> 또는 GET /deals?status=expired 의 가장 최근 거래로 조건 단계를 채운다.
import { useNavigate, useSearch } from "@tanstack/react-router";
import { dealsApi, EXPIRED_VIEW } from "../lib/api.deals.ts";
import { useQuery } from "../lib/query.ts";
import { Pending } from "./_pending.tsx";
import { Button } from "../ds/index.ts";
import heroClock from "../assets/img/hero-clock.svg";
import { A07Result, CheckStep, ResultCard } from "./_A07Result.tsx";

export default function A07c() {
  const navigate = useNavigate();
  // 실제 모드: ?deal=<id> 또는 가장 최근 만료 거래 (없으면 Figma 예시 값)
  const { deal } = useSearch({ strict: false }) as { deal?: string };
  const q = useQuery(() => dealsApi.expired(deal), [deal]);
  if (q.data === undefined) return <Pending q={q} title="경매 결과" back={false} />;
  const STEPS = (q.data ?? EXPIRED_VIEW).steps;
  const done = STEPS.filter((s) => s.state === "done").length;
  return (
    <A07Result
      hero={heroClock}
      badge="거래 만료"
      title="근무를 확정하지 못했어요."
      subtitle={<p>{q.data?.store ? `${q.data.store} · ` : ""}근무 확정 기한이 지났어요.</p>}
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
