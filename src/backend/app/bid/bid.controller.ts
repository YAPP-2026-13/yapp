import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth, requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { applySchema, counterOfferSchema, listApplicantsQuery } from "../../domain/auction/index.ts";
import type { BidAppService } from "./bid.app-service.ts";

/** /api 바로 아래: /shifts/:shiftId/bids, /bids/* */
export const createBidController = (bids: BidAppService) =>
  new Hono<AppEnv>()
    .post("/shifts/:shiftId/bids", requireRole("worker"), zValidator("json", applySchema, onInvalid), (c) =>
      c.json({ bid: bids.apply(currentUser(c), c.req.param("shiftId"), c.req.valid("json")) }, 201),
    )
    .get("/shifts/:shiftId/bids", requireRole("requester"), zValidator("query", listApplicantsQuery, onInvalid), (c) =>
      c.json({ bids: bids.listForShift(currentUser(c), c.req.param("shiftId"), c.req.valid("query")) }, 200),
    )
    .get("/bids/me", requireRole("worker"), (c) => c.json({ bids: bids.listMine(currentUser(c)) }, 200))
    .get("/bids/:id", requireAuth, (c) => c.json({ bid: bids.get(currentUser(c), c.req.param("id")) }, 200))
    .post("/bids/:id/offers", requireAuth, zValidator("json", counterOfferSchema, onInvalid), (c) =>
      c.json({ bid: bids.counter(currentUser(c), c.req.param("id"), c.req.valid("json")) }, 201),
    )
    .post("/bids/:id/accept", requireAuth, (c) => c.json({ bid: bids.accept(currentUser(c), c.req.param("id")) }, 200))
    .post("/bids/:id/reject", requireAuth, (c) => c.json({ bid: bids.reject(currentUser(c), c.req.param("id")) }, 200))
    .post("/bids/:id/withdraw", requireRole("worker"), (c) => c.json({ bid: bids.withdraw(currentUser(c), c.req.param("id")) }, 200));
