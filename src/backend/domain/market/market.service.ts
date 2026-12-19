import { addHours, iso, type Clock } from "../../common/clock.ts";
import type { MarketRepository } from "./market.repository.ts";
import type { MarketGroupStat, MarketStats } from "./market.schema.ts";

const round = (n: number | null) => (n === null ? null : Math.round(n / 100) * 100);
/** 비교 기준: 그 전 24시간 평균, 비었으면 최근 창 이전 전체 평균 */
const pct = (cur: number | null, prev: number | null) => (cur !== null && prev ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

export class MarketService {
  constructor(
    private readonly repo: MarketRepository,
    private readonly now: Clock,
  ) {}

  stats(): MarketStats {
    const now = this.now();
    const open = this.repo.openShifts();
    const all = this.repo.confirmedDeals();
    const last = this.repo.confirmedDeals(iso(addHours(now, -24)), iso(now)).avgTotal;
    const prev =
      this.repo.confirmedDeals(iso(addHours(now, -48)), iso(addHours(now, -24))).avgTotal ??
      this.repo.confirmedDeals(undefined, iso(addHours(now, -24))).avgTotal;
    const hourly = Array.from({ length: 7 }, (_, i) => {
      const end = addHours(now, -(6 - i));
      const start = addHours(end, -1);
      const d = this.repo.confirmedDeals(iso(start), iso(end));
      return { hour: iso(start), avgTotal: round(d.avgTotal), count: d.count };
    });
    const avgDealTotal = round(all.avgTotal);
    const avgOfferTotal = round(open.avgTotal);
    return {
      openCount: open.count,
      avgOfferTotal,
      avgDealTotal,
      averageTotal: avgDealTotal ?? avgOfferTotal,
      changePercent: pct(last, prev),
      dealCount: all.count,
      hourly,
      byCategory: this.grouped("category"),
      byRegion: this.grouped("region"),
    };
  }

  private grouped(by: "category" | "region"): MarketGroupStat[] {
    const now = this.now();
    return this.repo
      .grouped(by, iso(addHours(now, -24)), iso(addHours(now, -48)))
      .map((r) => ({ key: r.key, avgTotal: round(r.avgTotal)!, count: r.count, changePercent: pct(r.curAvg, r.prevAvg ?? r.earlierAvg) }));
  }
}
