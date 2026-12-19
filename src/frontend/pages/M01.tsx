// M01 시세 상세 — Figma 214:3207 (S01 시세 카드에서 진입)
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Screen } from "../ds/index.ts";
import { marketApi } from "../lib/api.market.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { MarketCard } from "./S01.tsx";
import "./M01.css";

// 위 시세 카드와 아래 분야·지역별 표 모두 GET /market/stats (표는 byCategory·byRegion). market stats.updated 오면 다시 부른다.

export default function M01() {
  const navigate = useNavigate();
  const tables = useQuery(() => marketApi.tables(), []);
  useTopic("market", (e) => {
    if (e.event === "stats.updated") tables.reload();
  });
  const TABLES = tables.data ?? [];
  return (
    <Screen bg="alt">
      <AppBar title="크리스마스 대타 시세" back />
      <main className="ds-body" style={{ gap: 16 }}>
        <MarketCard hideMore />
        {TABLES.map((t) => (
          <section key={t.title} className="m01-table">
            <h2 className="t-heading-s c-strong">{t.title}</h2>
            {t.rows.length === 0 && <p className="t-body-xs c-alt">{t.empty}</p>}
            {t.rows.map(([k, v, ch]) => (
              <div key={k} className="row">
                <span className="t-body-s c-normal k">{k}</span>
                <b className="t-heading-s c-strong">{v}</b>
                <span className="chg">{ch}</span>
              </div>
            ))}
          </section>
        ))}
        <p className="t-body-xs c-alt">총보상 = 기본 급여 + 추가 보상 · 확정된 거래 기준, 1시간마다 갱신돼요</p>
      </main>
      <CtaBar>
        <Button onClick={() => navigate({ to: "/shifts/new" })}>이 시세로 대타 등록하기</Button>
      </CtaBar>
    </Screen>
  );
}
