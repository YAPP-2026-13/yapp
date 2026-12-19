import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth, requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { listDealsQuery, selectSchema } from "../../domain/auction/index.ts";
import type { DealAppService } from "./deal.app-service.ts";

/** /api 바로 아래: /shifts/:shiftId/select, /deals/* */
export const createDealController = (deals: DealAppService) =>
  new Hono<AppEnv>()
    .post("/shifts/:shiftId/select", requireRole("requester"), zValidator("json", selectSchema, onInvalid), (c) =>
      c.json({ deal: deals.select(currentUser(c), c.req.param("shiftId"), c.req.valid("json")) }, 201),
    )
    .get("/deals", requireAuth, zValidator("query", listDealsQuery, onInvalid), (c) =>
      c.json({ deals: deals.list(currentUser(c), c.req.valid("query")) }, 200),
    )
    .get("/deals/:id", requireAuth, (c) => c.json({ deal: deals.get(currentUser(c), c.req.param("id")) }, 200))
    .post("/deals/:id/confirm", requireAuth, (c) => c.json({ deal: deals.confirm(currentUser(c), c.req.param("id")) }, 200))
    .post("/deals/:id/cancel", requireAuth, (c) => c.json({ deal: deals.cancel(currentUser(c), c.req.param("id")) }, 200))
    .post("/deals/:id/complete", requireAuth, (c) => c.json({ deal: deals.complete(currentUser(c), c.req.param("id")) }, 200))
    .post("/deals/:id/no-show", requireAuth, (c) => c.json({ deal: deals.reportNoShow(currentUser(c), c.req.param("id")) }, 200));
