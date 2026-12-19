// S01-B 홈 · 근무 가능 인력 — Figma 38:587
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, BottomNav, Button, Chip, Icon, Meta, Screen, SectionTitle, Segmented } from "../ds/index.ts";
import { CharAvatar, type Character } from "./_charAvatar.tsx";
import "./S01B.css";

const WORKERS: { id: string; name: string; character: Character; meta: string[]; pay: string; note: string }[] = [
  { id: "w1", name: "정우진", character: "elf", meta: ["10–20시", "성수동 3km", "카페"], pay: "시급 13,000~", note: "30분 내 도착 가능" },
  { id: "w2", name: "한유나", character: "santa", meta: ["12–18시", "건대 5km", "음식점"], pay: "총 90,000~", note: "대기 가능" },
  { id: "w3", name: "윤재희", character: "penguin", meta: ["종일", "성수동 1km", "행사"], pay: "시급 12,000~", note: "일반 근무" },
  { id: "w4", name: "오태민", character: "gingerman", meta: ["17–22시", "화양동 3km", "카페"], pay: "시급 14,000~", note: "15분 내 도착 가능" },
];

const FILTERS = ["성수동 3km", "12/25 오후", "카페", "긴급 가능"];

export default function S01B() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"대타 찾기" | "근무자 찾기">("근무자 찾기");
  const [filters, setFilters] = useState<string[]>(["성수동 3km"]);

  return (
    <Screen bg="home">
      <AppBar title="SOLO EXCHANGE" brand action={<Link to="/notifications" aria-label="알림" style={{ display: "flex" }}><Icon name="alarm" alt="알림" /></Link>} />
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
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter" })}>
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
          <div className="ds-row" style={{ gap: 12 }}>
            <div className="ds-stack" style={{ flex: 1, gap: 4 }}>
              <p className="t-heading-s c-strong">나도 크리스마스에 일할 수 있어요</p>
              <p className="t-body-xs c-alt">가능 시간을 등록하면 사장님과 알바생이 먼저 제안해요.</p>
            </div>
            <Icon name="money-candle" size={28} className="s01b-candle" />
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
