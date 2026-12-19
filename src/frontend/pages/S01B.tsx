// S01-B 홈 · 근무 가능 인력 — Figma 38:587
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, BottomNav, Button, Chip, Icon, Meta, Screen, SectionTitle, Segmented } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { WORKERS } from "../mocks/people.ts";
import "./S01B.css";

const FILTERS = ["성수동 3km", "12/25 오후", "카페", "긴급 가능"];

export default function S01B() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"대타 찾기" | "근무자 찾기">("근무자 찾기");
  const [filters, setFilters] = useState<string[]>(["성수동 3km"]);

  return (
    <Screen bg="home">
      <AppBar title="SOLO EXCHANGE" brand />
      <main className="ds-body">
        <Segmented
          options={["대타 찾기", "근무자 찾기"]}
          value={tab}
          onChange={(v) => {
            setTab(v);
            if (v === "대타 찾기") navigate({ to: "/" });
          }}
        />

        <div className="s01b-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter", state: { filterFrom: "workers" } })}>
            <Icon name="tune" />
          </button>
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={f}
              selected={filters.includes(f)}
              onClick={() => setFilters((c) => (c.includes(f) ? c.filter((x) => x !== f) : [...c, f]))}
            />
          ))}
        </div>

        <SectionTitle title="크리스마스에 일할 수 있는 24명" action="희망 시급순" />
        <div className="ds-stack">
          {WORKERS.map((w) => (
            <Link key={w.id} to={`/workers/${w.id}`} className="s01b-worker">
              <CharAvatar character={w.character} size={40} />
              <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <p className="t-heading-s c-strong s01b-ellipsis">{w.name}</p>
                <Meta items={w.meta} className="t-body-xs c-alt" />
              </div>
              <div className="s01b-right">
                <p className="t-heading-s c-strong">{w.pay}</p>
                <p className="t-label-xs-md c-assist">{w.note}</p>
              </div>
            </Link>
          ))}
        </div>

        <div className="s01b-mine">
          <div className="ds-stack" style={{ gap: 4 }}>
            <p className="t-heading-s c-strong">나도 크리스마스에 일할 수 있어요</p>
            <p className="t-body-xs c-neutral">
              가능 시간을 등록하면
              <br />
              사장님과 알바생이 먼저 제안해요.
            </p>
          </div>
          <Button variant="secondary" onClick={() => navigate({ to: "/availability" })}>
            근무 가능 시간 등록
          </Button>
        </div>
      </main>
      <BottomNav active="home" />
    </Screen>
  );
}
