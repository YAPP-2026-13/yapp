import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { createShiftSchema, listShiftsQuery, updateShiftSchema } from "../../domain/auction/index.ts";
import type { ShiftAppService } from "./shift.app-service.ts";

/** /api/shifts */
export const createShiftController = (shifts: ShiftAppService) =>
  new Hono<AppEnv>()
    .get("/", zValidator("query", listShiftsQuery, onInvalid), (c) =>
      c.json({ shifts: shifts.list(c.req.valid("query"), c.get("user")) }, 200),
    )
    .post("/", requireRole("requester"), zValidator("json", createShiftSchema, onInvalid), (c) =>
      c.json({ shift: shifts.create(currentUser(c), c.req.valid("json")) }, 201),
    )
    .get("/:id", (c) => c.json({ shift: shifts.get(c.req.param("id"), c.get("user")) }, 200))
    .patch("/:id", requireRole("requester"), zValidator("json", updateShiftSchema, onInvalid), (c) =>
      c.json(shifts.update(currentUser(c), c.req.param("id"), c.req.valid("json")), 200),
    )
    .post("/:id/cancel", requireRole("requester"), (c) => c.json({ shift: shifts.cancel(currentUser(c), c.req.param("id")) }, 200));
