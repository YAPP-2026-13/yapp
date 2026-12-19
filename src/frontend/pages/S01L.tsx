// S01-L 대타 전체 목록 — Figma 214:3348 (S01 '전체보기'에서 진입)
// S02 필터에서 오면 ?category=카페,판매&minTotal=90000&negotiable=1&sort=total 이 붙는다.
import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { AppBar, Chip, Empty, ErrorBox, Icon, Loading, Screen, ShiftCard } from "../ds/index.ts";
import { api, type ShiftQuery } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import "./S01.css";

const SORTS = ["마감 임박순", "총 보상순", "가까운 순"] as const;
const SORT_KEY: Record<(typeof SORTS)[number], ShiftQuery["sort"]> = { "마감 임박순": "deadline", "총 보상순": "total", "가까운 순": "latest" };

export default function S01L() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { category?: string; minTotal?: string | number; negotiable?: string | number; sort?: string };
  const [sort, setSort] = useState<(typeof SORTS)[number]>(search.sort === "total" ? "총 보상순" : "마감 임박순");
  const query: ShiftQuery = {
    category: search.category,
    minTotal: search.minTotal ? Number(search.minTotal) : undefined,
    negotiable: !!search.negotiable,
    sort: SORT_KEY[sort],
  };
  const q = useQuery(() => api.shifts(query), [JSON.stringify(query)]);
  const chips = [search.category?.split(",").join("·"), query.minTotal ? `총 ${query.minTotal.toLocaleString("ko-KR")}원 이상` : null].filter(Boolean) as string[];
  return (
    <Screen bg="alt">
      <AppBar title="곧 마감되는 대타" back />
      <main className="ds-body" style={{ gap: 16 }}>
        <div className="s01-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter" })}>
            <Icon name="tune" />
          </button>
          {chips.length ? (
            chips.map((c) => <Chip key={c} label={c} selected onClick={() => navigate({ to: "/filter" })} />)
          ) : (
            <>
              <Chip label="성수동 외 2" selected />
              <Chip label="12/25 오후" />
              <Chip label="카페" />
              <Chip label="총 보상순" />
            </>
          )}
        </div>
        <div className="ds-row" style={{ justifyContent: "space-between" }}>
          <p className="t-heading-s c-strong">전체 {q.data?.total ?? "-"}건</p>
          <button
            className="t-body-xs c-alt"
            style={{ border: 0, background: "none", cursor: "pointer" }}
            onClick={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]!)}
          >
            {sort} ▾
          </button>
        </div>
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : !q.data ? (
          <Loading />
        ) : q.data.list.length === 0 ? (
          <Empty title="조건에 맞는 대타가 없어요" description="필터를 바꿔 보세요." />
        ) : (
          q.data.list.map((s, i) => <ShiftCard key={`${s.id}-${i}`} shift={s} to={`/shifts/${s.id}`} />)
        )}
      </main>
    </Screen>
  );
}
