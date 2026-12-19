// S01 홈 · 대타 찾기 — Figma 34:40
import { Link, useNavigate } from "@tanstack/react-router";
import { useMe } from "../lib/session.ts";
import { AppBar, Badge, BottomNav, Card, Chip, Empty, ErrorBox, Fab, Icon, icons, Loading, Meta, Screen, SectionTitle, ShiftCard, TrendChip } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useMyLocation, withDistance } from "../lib/geo.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import type { MarketView } from "../mocks/data.ts";
import { AlarmLink } from "./_alarm.tsx";
import { Carousel } from "./_carousel.tsx";
import { MoneyTree } from "./_moneyTree.tsx";
import { Tutorial } from "./_tutorial.tsx";
import "./S01.css";

export default function S01() {
  const { me } = useMe();
  const navigate = useNavigate();
  const shifts = useQuery(() => api.homeShifts(), []);
  const { here } = useMyLocation();
  useTopic("market", () => shifts.reload());

  return (
    <Screen bg="home">
      <AppBar title="대타클로스" brand action={<AlarmLink />} />
      <main className="ds-body s01-body">
        <MarketCarousel />

        <Card tone="red" className="s01-emergency">
          <div className="ds-row" style={{ gap: 10 }}>
            <Badge tone="red">
              <Icon name="lightning" size={20} tint />
              긴급
            </Badge>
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
          {["성수동 외 2", "12/25 오후", "카페", "총 보상순"].map((label, i) => (
            <Chip key={label} label={label} selected={i === 0} onClick={() => navigate({ to: "/filter" })} />
          ))}
        </div>

        <SectionTitle title="곧 마감되는 대타" action="전체보기" onAction={() => navigate({ to: "/shifts" })} />
        {shifts.error ? (
          <ErrorBox message={shifts.error.message} onRetry={shifts.reload} />
        ) : !shifts.data ? (
          <Loading />
        ) : shifts.data.length === 0 ? (
          <Empty title="지금 열린 대타가 없어요" description="새 대타가 올라오면 여기에 보여요." />
        ) : (
          shifts.data.map((s) => <ShiftCard key={s.id} shift={withDistance(s, here)} to={`/shifts/${s.id}`} />)
        )}
      </main>
      {/* 대타 등록은 대타 구하는 사람(요청자)만. 근무자 홈에서는 숨긴다 */}
      {me?.role === "requester" && <Fab to="/shifts/new" label="대타 구하기" />}
      <BottomNav active="home" />
      <Tutorial />
    </Screen>
  );
}

const NO_MARKET: MarketView = { average: "-", change: "–", avgOffer: "-", avgDeal: "-", open: "-", candles: [], now: { value: "-", h: 4, low: 0 } };

/** GET /market/stats, market 토픽 stats.updated 가 오면 다시 부른다. */
function useMarket() {
  const q = useQuery(() => api.market(), []);
  useTopic("market", (e) => e.event === "stats.updated" && q.reload());
  return q.data ?? NO_MARKET;
}

/** 홈 맨 위 — 옆으로 넘기면 시세 카드 다음에 보상 트리 카드가 나온다 */
function MarketCarousel() {
  const market = useMarket();
  return (
    <Carousel label="크리스마스 대타 소식" slides={[
      { label: "크리스마스 대타 시세", render: () => <MarketCardView market={market} /> },
      { label: "내 크리스마스 보상 트리", render: (active) => <TreeCard market={market} active={active} /> },
    ]} />
  );
}

/** 보상 트리 카드 (Figma 270:15415) — 카드를 누르면 시세 상세로, 트리를 누르면 트리가 찬다 */
function TreeCard({ market, active }: { market: MarketView; active: boolean }) {
  return (
    <Card gap={16} className="s01-market s01-tree">
      <Link to="/market" className="cover" aria-label="크리스마스 대타 시세 보기" draggable={false} />
      <div className="head">
        <div className="s01-icon-tile">
          <Icon name="wallet" size={28} />
        </div>
        <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <p className="t-heading-s c-strong">내 크리스마스 보상 트리</p>
            <Badge tone="green">실시간</Badge>
          </div>
          <Meta items={[`진행 중 협상 ${market.open}`]} />
        </div>
      </div>
      <div className="s01-market-box">
        <MoneyTree active={active} />
        <div className="copy c-white">
          <p className="t-heading-m">크리스마스엔</p>
          <p className="slogan">
            사랑보다 <em>시급.</em>
          </p>
        </div>
      </div>
    </Card>
  );
}

/** 시세 카드 (S01·M01) — 홈에서는 카드 전체가 시세 상세(M01)로 가는 링크, 시세 상세에서는 hideMore로 링크를 뺀다. */
export function MarketCard({ hideMore = false }: { hideMore?: boolean }) {
  return <MarketCardView market={useMarket()} hideMore={hideMore} />;
}

function MarketCardView({ market: MARKET, hideMore = false }: { market: MarketView; hideMore?: boolean }) {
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
          <Meta items={[`진행 중 협상 ${MARKET.open}`, "1시간마다 업데이트"]} />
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
    <Link to="/market" className="s01-market-link" draggable={false}>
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
