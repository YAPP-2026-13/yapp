// M01 시세 상세의 분야·지역별 표. 위 시세 카드는 lib/api.ts 의 api.market 을 쓴다.
// 목 모드(?mock=1)면 mocks/data.ts 의 MARKET_TABLES 를 바로(동기로) 돌려준다.
import type { MarketGroupStat, MarketStats } from "../../backend/domain/market/market.schema.ts";
import { MARKET_TABLES } from "../mocks/data.ts";
import { won } from "./format.ts";
import { get } from "./http.ts";
import { isMock } from "./mockMode.ts";
import type { Loadable } from "./query.ts";

export type MarketTable = { title: string; rows: [string, string, string][]; empty?: string };

const change = (p: number | null) => (p === null ? "–" : `${p >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(p))}%`);
const rows = (list: MarketGroupStat[]): [string, string, string][] => list.map((g) => [`${g.key} · ${g.count}건`, `${won(g.avgTotal)}원`, change(g.changePercent)]);

export const marketApi = {
  /** GET /market/stats 의 byCategory·byRegion */
  tables: (): Loadable<MarketTable[]> =>
    isMock()
      ? (MARKET_TABLES as MarketTable[])
      : get<{ stats: MarketStats }>("/market/stats").then(({ stats }) => [
          { title: "분야별 평균 총보상", rows: rows(stats.byCategory), empty: "아직 분야별 거래가 없어요" },
          { title: "지역별 평균 총보상", rows: rows(stats.byRegion), empty: "아직 지역별 거래가 없어요" },
        ]),
};
