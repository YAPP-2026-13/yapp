import { Hono } from "hono";
import type { AppEnv } from "../../common/context.ts";
import type { MarketAppService } from "./market.app-service.ts";

/** /api/market */
export const createMarketController = (market: MarketAppService) =>
  new Hono<AppEnv>().get("/stats", (c) => c.json({ stats: market.stats() }, 200));
