// M01 시세 상세 — Figma 214:3207 (S01 시세 카드에서 진입)
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Screen } from "../ds/index.ts";
import { MARKET_TABLES as TABLES } from "../mocks/data.ts";
import { MarketCard } from "./S01.tsx";
import "./M01.css";

// 위 시세 카드는 GET /market/stats. 아래 분야·지역별 표는 서버 집계가 아직 없어서 목 데이터.

export default function M01() {
  const navigate = useNavigate();
  return (
    <Screen bg="alt">
      <AppBar title="크리스마스 대타 시세" back />
      <main className="ds-body" style={{ gap: 16 }}>
        <MarketCard hideMore />
        {TABLES.map((t) => (
          <section key={t.title} className="m01-table">
            <h2 className="t-heading-s c-strong">{t.title}</h2>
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
