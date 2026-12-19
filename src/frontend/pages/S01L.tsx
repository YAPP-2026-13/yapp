// S01-L 대타 전체 목록 — Figma 214:3348 (S01 '전체보기'에서 진입)
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Chip, Icon, Screen, ShiftCard } from "../ds/index.ts";
import { SHIFTS } from "../mocks/data.ts";
import "./S01.css";

const SORTS = ["마감 임박순", "총 보상순", "가까운 순"] as const;

export default function S01L() {
  const navigate = useNavigate();
  const [sort, setSort] = useState<(typeof SORTS)[number]>("마감 임박순");
  const list = [...SHIFTS, { ...SHIFTS[0]!, id: "r4" }];
  return (
    <Screen bg="alt">
      <AppBar title="곧 마감되는 대타" back />
      <main className="ds-body" style={{ gap: 16 }}>
        <div className="s01-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter", state: { filterFrom: "shifts" } })}>
            <Icon name="tune" />
          </button>
          <Chip label="성수동 외 2" selected />
          <Chip label="12/25 오후" />
          <Chip label="카페" />
          <Chip label="총 보상순" />
        </div>
        <div className="ds-row" style={{ justifyContent: "space-between" }}>
          <p className="t-heading-s c-strong">전체 128건</p>
          <button
            className="t-body-xs c-alt"
            style={{ border: 0, background: "none", cursor: "pointer" }}
            onClick={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]!)}
          >
            {sort} ▾
          </button>
        </div>
        {list.map((s) => (
          <ShiftCard key={s.id} shift={s} to={`/shifts/${s.id === "r4" ? "r1" : s.id}`} />
        ))}
      </main>
    </Screen>
  );
}
