// A07d 경매 종료 · 낙찰 실패 (근무자) — Figma 57:1203
import { useNavigate } from "@tanstack/react-router";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { RESULT_VIEW } from "../mocks/data.ts";
import { Pending } from "./_pending.tsx";
import { Button, Dot, InfoRow } from "../ds/index.ts";
import heroPerson from "../assets/img/hero-person.svg";
import { A07Result, ResultCard } from "./_A07Result.tsx";

export default function A07d() {
  const navigate = useNavigate();
  // 실제 모드: 가장 최근 미선정된 내 지원 (없으면 목 값으로 안내)
  const q = useQuery(() => api.result("lost"), []);
  if (q.data === undefined) return <Pending q={q} title="경매 결과" back={false} />;
  const r = q.data ?? RESULT_VIEW;
  return (
    <A07Result
      hero={heroPerson}
      badge="미선정"
      title="이번에는 다른 지원자가 선택됐어요."
      subtitle={
        <>
          <span>{r.store}</span>
          <Dot />
          <span>{r.time}</span>
        </>
      }
      actions={<Button onClick={() => navigate({ to: "/" })}>다른 대타 찾기</Button>}
    >
      <ResultCard title="내 제안">
        <InfoRow label="마지막 제안" value={r.lastOffer} />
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
