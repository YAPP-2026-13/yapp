import { addHours, iso, type Clock } from "../../common/clock.ts";
import type { MarketRepository } from "./market.repository.ts";
import type { MarketStats } from "./market.schema.ts";

const round = (n: number | null) => (n === null ? null : Math.round(n / 100) * 100);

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
    const prev = this.repo.confirmedDeals(iso(addHours(now, -48)), iso(addHours(now, -24))).avgTotal;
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
      changePercent: last !== null && prev ? Math.round(((last - prev) / prev) * 1000) / 10 : null,
      dealCount: all.count,
      hourly,
    };
  }
}
