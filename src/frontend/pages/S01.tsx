// S01 홈 · 대타 찾기 — Figma 34:40
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Card, Chip, Dot, Empty, ErrorBox, Fab, Icon, Loading, Screen, SectionTitle, Segmented, ShiftCard } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useMyLocation, withDistance } from "../lib/geo.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import type { MarketView } from "../mocks/data.ts";
import { AlarmLink } from "./_alarm.tsx";
import "./S01.css";

export default function S01() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"대타 찾기" | "근무자 찾기">("대타 찾기");
  const shifts = useQuery(() => api.homeShifts(), []);
  const { here } = useMyLocation();
  useTopic("market", () => shifts.reload());

  return (
    <Screen bg="home">
      <AppBar title="SOLO EXCHANGE" brand action={<AlarmLink />} />
      <main className="ds-body">
        <Segmented
          options={["대타 찾기", "근무자 찾기"]}
          value={tab}
          onChange={(v) => {
            setTab(v);
            if (v === "근무자 찾기") navigate({ to: "/workers" });
          }}
        />

        <MarketCard />

        <div className="s01-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter" })}>
            <Icon name="tune" />
          </button>
          <Chip label="성수동 외 2" selected />
          <Chip label="12/25 오후" />
          <Chip label="카페" />
          <Chip label="총 보상순" />
        </div>

        <Card tone="red" className="s01-emergency">
          <div className="ds-row" style={{ gap: 10 }}>
            <Icon name="lightning" size={20} />
            <Badge tone="red">긴급</Badge>
            <p className="t-body-xs c-normal" style={{ flex: 1 }}>
              지금 2시간 근무할 분을 찾아요
            </p>
            <Icon name="chevron-right" size={18} />
          </div>
        </Card>

        <SectionTitle title="곧 마감되는 대타" action="전체보기" onAction={() => navigate({ to: "/shifts" })} />
        {shifts.error ? (
          <ErrorBox message={shifts.error.message} onRetry={shifts.reload} />
        ) : !shifts.data ? (
          <Loading />
        ) : shifts.data.length === 0 ? (
          <Empty title="지금 열린 대타가 없어요" description="대타를 등록하면 여기에 보여요." />
        ) : (
          shifts.data.map((s) => <ShiftCard key={s.id} shift={withDistance(s, here)} to={`/shifts/${s.id}`} />)
        )}
      </main>
      <Fab to="/shifts/new" label="대타 등록" />
      <BottomNav active="home" />
    </Screen>
  );
}

const NO_MARKET: MarketView = { average: "-", change: "–", avgOffer: "-", avgDeal: "-", open: "-", candles: [], now: { value: "-", h: 4, low: 0 } };

/** 시세 카드 (S01·M01). GET /market/stats, market 토픽 stats.updated 가 오면 다시 부른다. */
export function MarketCard({ hideMore = false }: { hideMore?: boolean }) {
  const q = useQuery(() => api.market(), []);
  useTopic("market", (e) => e.event === "stats.updated" && q.reload());
  const MARKET = q.data ?? NO_MARKET;
  return (
    <Card gap={14}>
      <div className="ds-row" style={{ gap: 12 }}>
        <div className="s01-icon-tile">
          <Icon name="money-candle" size={38} className="s01-candle-icon" />
        </div>
        <div className="ds-stack" style={{ flex: 1, gap: 2 }}>
          <p className="t-heading-s c-strong">크리스마스 대타 시세</p>
          <div className="ds-meta t-body-xs c-neutral">
            <span>크리스마스 당일</span>
            <Dot />
            <span>전체 대타 기준</span>
          </div>
        </div>
        <Badge tone="green">실시간</Badge>
      </div>

      <div className="ds-stack" style={{ gap: 2 }}>
        <p className="t-body-xs c-neutral">평균 총보상</p>
        <div className="ds-row" style={{ gap: 8 }}>
          <p className="t-display-l c-strong">{MARKET.average}</p>
          <span className="s01-change t-label-xs-md">{MARKET.change}</span>
          <p className="t-body-xs c-neutral">지난 1시간</p>
        </div>
      </div>

      <div className="s01-market-box">
        <div className="s01-metrics">
          <Metric dot="legend-dot-red" label="평균 제안 보상" value={MARKET.avgOffer} />
          <Metric dot="legend-dot-lime" label="평균 확정 보상" value={MARKET.avgDeal} />
          <Metric label="진행 경매" value={MARKET.open} />
        </div>
        <div className="s01-plot">
          <span className="grid" style={{ top: 58 }} />
          <span className="grid" style={{ top: 115 }} />
          {MARKET.candles.map((c) => (
            <div key={c.label} className="candle">
              <div className="area">
                <span className="wick" />
                <span className="body" style={{ height: c.h }} />
                <span style={{ height: c.low }} />
              </div>
              <span className="t-label-xs-md lbl">{c.label}</span>
            </div>
          ))}
          <div className="candle now">
            <div className="area">
              <span className="now-tag t-label-xs-md">{MARKET.now.value}</span>
              <span style={{ height: 4 }} />
              <Icon name="flame" size={10} />
              <span className="wick" />
              <span className="body" style={{ height: MARKET.now.h }} />
              <span style={{ height: MARKET.now.low }} />
            </div>
            <span className="t-label-xs-md lbl">지금</span>
          </div>
        </div>
      </div>

      <div className="ds-row" style={{ justifyContent: "space-between" }}>
        <div className="ds-row t-body-xs c-neutral" style={{ gap: 4 }}>
          <Icon name="clock" size={18} />
          1시간 단위 갱신
        </div>
        {!hideMore && (
          <Link to="/market" className="ds-row t-label-xs-md c-strong" style={{ gap: 2, fontWeight: 600 }}>
            시세 자세히
            <Icon name="chevron-right-strong" size={18} />
          </Link>
        )}
      </div>
    </Card>
  );
}

function Metric({ dot, label, value }: { dot?: "legend-dot-red" | "legend-dot-lime"; label: string; value: string }) {
  return (
    <div className="ds-stack" style={{ flex: 1, gap: 2 }}>
      <div className="ds-row t-label-xs-md c-neutral" style={{ gap: 4 }}>
        {dot && <Icon name={dot} size={6} />}
        {label}
      </div>
      <p className="t-body-s c-strong">{value}</p>
    </div>
  );
}
