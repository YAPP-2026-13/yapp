import type { MarketService, MarketStats } from "../../domain/market/index.ts";
import type { Sweeper } from "../shared/sweeper.ts";

/** 홈 시세 카드 (S01) */
export class MarketAppService {
  constructor(
    private readonly market: MarketService,
    private readonly sweeper: Sweeper,
  ) {}

  stats(): MarketStats {
    this.sweeper.run();
    return this.market.stats();
  }
}
