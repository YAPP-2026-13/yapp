import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { listMessagesQuery, sendMessageSchema } from "../../domain/chat/index.ts";
import type { ChatAppService } from "./chat.app-service.ts";

/** /api/chat */
export const createChatController = (chat: ChatAppService) =>
  new Hono<AppEnv>()
    .use(requireAuth)
    .get("/rooms", (c) => c.json({ rooms: chat.rooms(currentUser(c)) }, 200))
    .get("/rooms/:id", (c) => c.json({ room: chat.room(currentUser(c), c.req.param("id")) }, 200))
    .get("/rooms/:id/messages", zValidator("query", listMessagesQuery, onInvalid), (c) =>
      c.json({ messages: chat.messages(currentUser(c), c.req.param("id"), c.req.valid("query")) }, 200),
    )
    .post("/rooms/:id/messages", zValidator("json", sendMessageSchema, onInvalid), (c) =>
      c.json({ message: chat.send(currentUser(c), c.req.param("id"), c.req.valid("json")) }, 201),
    );
