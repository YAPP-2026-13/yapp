// S01 홈 · 대타 찾기 — Figma 34:40
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Card, Chip, Empty, ErrorBox, Fab, Icon, icons, Loading, Meta, Screen, SectionTitle, Segmented, ShiftCard, TrendChip } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useMyLocation, withDistance } from "../lib/geo.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import type { MarketView } from "../mocks/data.ts";
import { AlarmLink } from "./_alarm.tsx";
import { Tutorial } from "./_tutorial.tsx";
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

        <Card tone="red" className="s01-emergency">
          <div className="ds-row" style={{ gap: 10 }}>
            <Icon name="lightning" size={20} />
            <Badge tone="red">긴급</Badge>
            <p className="t-body-xs c-normal" style={{ flex: 1 }}>
              지금 2시간 근무할 분을 찾아요
            </p>
            <Icon name="chevron-right-20" size={20} />
          </div>
        </Card>

        <div className="s01-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter" })}>
            <Icon name="tune" />
          </button>
          <Chip label="성수동 외 2" selected />
          <Chip label="12/25 오후" />
          <Chip label="카페" />
          <Chip label="총 보상순" />
        </div>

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
      <Tutorial />
    </Screen>
  );
}

const NO_MARKET: MarketView = { average: "-", change: "–", avgOffer: "-", avgDeal: "-", open: "-", candles: [], now: { value: "-", h: 4, low: 0 } };

/** 시세 카드 (S01·M01) — 홈에서는 카드 전체가 시세 상세(M01)로 가는 링크, 시세 상세에서는 hideMore로 링크를 뺀다.
 *  GET /market/stats, market 토픽 stats.updated 가 오면 다시 부른다. */
export function MarketCard({ hideMore = false }: { hideMore?: boolean }) {
  const q = useQuery(() => api.market(), []);
  useTopic("market", (e) => e.event === "stats.updated" && q.reload());
  const MARKET = q.data ?? NO_MARKET;
  const card = (
    <Card gap={16} className="s01-market">
      <div className="head">
        <div className="s01-icon-tile">
          <Icon name="wallet" size={28} />
        </div>
        <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <p className="t-heading-s c-strong">크리스마스 대타 시세</p>
            <Badge tone="green">실시간</Badge>
          </div>
          <Meta items={[`진행 중 경매 ${MARKET.open}`, "1시간마다 갱신"]} />
        </div>
      </div>

      <div className="ds-stack headline" style={{ gap: 2 }}>
        <p className="t-body-xs c-neutral">평균 총보상</p>
        <div className="ds-row" style={{ gap: 8 }}>
          <p className="average t-display-l c-strong">{MARKET.average}</p>
          <TrendChip value={MARKET.change} />
        </div>
      </div>

      <div className="s01-market-box">
        <div className="ds-row" style={{ gap: 14 }}>
          <Legend dot="legend-dot-red" label="제안 평균" value={MARKET.avgOffer} />
          <Legend dot="legend-dot-lime" label="확정 평균" value={MARKET.avgDeal} />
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
              <span className="flame">
                <img src={icons.flame} width={32} height={34} alt="" />
              </span>
              <span className="wick" />
              <span className="body" style={{ height: MARKET.now.h }} />
              <span style={{ height: MARKET.now.low }} />
            </div>
            <span className="t-label-xs-md lbl">지금</span>
          </div>
        </div>
      </div>
    </Card>
  );
  return hideMore ? (
    card
  ) : (
    <Link to="/market" className="s01-market-link">
      {card}
    </Link>
  );
}

function Legend({ dot, label, value }: { dot: "legend-dot-red" | "legend-dot-lime"; label: string; value: string }) {
  return (
    <div className="ds-row t-label-xs-md" style={{ gap: 4 }}>
      <Icon name={dot} size={8} />
      <span className="c-neutral">{label}</span>
      <span className="c-strong" style={{ fontWeight: 600 }}>
        {value}
      </span>
    </div>
  );
}
