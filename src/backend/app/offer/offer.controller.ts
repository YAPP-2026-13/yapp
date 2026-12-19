import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth, requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { createOfferSchema, listOffersQuery } from "../../domain/auction/index.ts";
import type { OfferAppService } from "./offer.app-service.ts";

/** /api/offers */
export const createOfferController = (offers: OfferAppService) =>
  new Hono<AppEnv>()
    .post("/", requireRole("requester"), zValidator("json", createOfferSchema, onInvalid), (c) =>
      c.json({ offer: offers.create(currentUser(c), c.req.valid("json")) }, 201),
    )
    .get("/", requireAuth, zValidator("query", listOffersQuery, onInvalid), (c) =>
      c.json({ offers: offers.list(currentUser(c), c.req.valid("query")) }, 200),
    )
    .get("/:id", requireAuth, (c) => c.json({ offer: offers.get(currentUser(c), c.req.param("id")) }, 200))
    .post("/:id/accept", requireRole("worker"), (c) => c.json({ offer: offers.accept(currentUser(c), c.req.param("id")) }, 200))
    .post("/:id/reject", requireRole("worker"), (c) => c.json({ offer: offers.reject(currentUser(c), c.req.param("id")) }, 200))
    .post("/:id/cancel", requireRole("requester"), (c) => c.json({ offer: offers.cancel(currentUser(c), c.req.param("id")) }, 200));
