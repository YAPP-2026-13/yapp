import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { createLinkSchema, decisionsSchema } from "../../domain/auction/index.ts";
import type { ApprovalAppService } from "./approval.app-service.ts";

/** /api 바로 아래. /approvals/:token 은 로그인 없이 연다 (사장님). */
export const createApprovalController = (approvals: ApprovalAppService) =>
  new Hono<AppEnv>()
    .post("/shifts/:shiftId/approval-link", requireRole("requester"), zValidator("json", createLinkSchema, onInvalid), (c) =>
      c.json({ link: approvals.rotate(currentUser(c), c.req.param("shiftId"), c.req.valid("json")) }, 201),
    )
    .get("/shifts/:shiftId/approval-link", requireRole("requester"), (c) =>
      c.json({ link: approvals.current(currentUser(c), c.req.param("shiftId")) }, 200),
    )
    .delete("/shifts/:shiftId/approval-link", requireRole("requester"), (c) => {
      approvals.revoke(currentUser(c), c.req.param("shiftId"));
      return c.json({ ok: true }, 200);
    })
    .get("/approvals/:token", (c) => c.json(approvals.view(c.req.param("token")), 200))
    .post("/approvals/:token/decisions", zValidator("json", decisionsSchema, onInvalid), (c) =>
      c.json(approvals.decide(c.req.param("token"), c.req.valid("json")), 200),
    );
