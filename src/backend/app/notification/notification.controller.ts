import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { requireAuth } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { listNotificationsQuery } from "../../domain/notification/index.ts";
import type { NotificationAppService } from "./notification.app-service.ts";

const idParam = z.object({ id: z.coerce.number().int().min(1) });

/** /api/notifications */
export const createNotificationController = (notifications: NotificationAppService) =>
  new Hono<AppEnv>()
    .use(requireAuth)
    .get("/", zValidator("query", listNotificationsQuery, onInvalid), (c) =>
      c.json(notifications.list(currentUser(c), c.req.valid("query")), 200),
    )
    .post("/read-all", (c) => c.json({ updated: notifications.markAllRead(currentUser(c)) }, 200))
    .post("/:id/read", zValidator("param", idParam, onInvalid), (c) => {
      notifications.markRead(currentUser(c), c.req.valid("param").id);
      return c.json({ ok: true }, 200);
    });
