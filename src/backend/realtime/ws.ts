// WebSocket 연결: GET /ws (세션 쿠키 또는 ?ownerToken=)
// 클라이언트 → 서버: { type: "subscribe" | "unsubscribe", topic } · { type: "chat.send", roomId, body } · { type: "ping" }
// 서버 → 클라이언트: 이벤트 { topic, event, data } · 응답 { type: "subscribed" | "unsubscribed" | "error" | "pong", ... }
import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import { z } from "zod";
import type { ChatAppService } from "../app/chat/chat.app-service.ts";
import type { RealtimeAppService, WsIdentity } from "../app/realtime/realtime.app-service.ts";
import { SESSION_COOKIE } from "../common/auth.ts";
import { AppError } from "../common/errors.ts";

export type WsData = WsIdentity;

const clientMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("subscribe"), topic: z.string().min(1).max(100) }),
  z.object({ type: z.literal("unsubscribe"), topic: z.string().min(1).max(100) }),
  z.object({ type: z.literal("chat.send"), roomId: z.string().min(1), body: z.string().trim().min(1).max(1000) }),
  z.object({ type: z.literal("ping") }),
]);

function readCookie(header: string | null, name: string): string | null {
  for (const part of header?.split(";") ?? []) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** /ws 업그레이드. 신원이 없으면 401. */
export function upgradeWs(req: Request, server: Server<WsData>, realtime: RealtimeAppService): Response | undefined {
  const url = new URL(req.url);
  const identity = realtime.identify(readCookie(req.headers.get("cookie"), SESSION_COOKIE), url.searchParams.get("ownerToken"));
  if (!identity) {
    return Response.json({ error: { code: "UNAUTHORIZED", message: "로그인하거나 승인 링크로 접속해 주세요." } }, { status: 401 });
  }
  if (server.upgrade(req, { data: identity })) return undefined;
  return Response.json({ error: { code: "UPGRADE_FAILED", message: "WebSocket 연결이 필요해요." } }, { status: 400 });
}

const send = (ws: ServerWebSocket<WsData>, msg: unknown): void => {
  ws.send(JSON.stringify(msg));
};

export function createWsHandler(realtime: RealtimeAppService, chat: ChatAppService): WebSocketHandler<WsData> {
  return {
    open(ws) {
      send(ws, { type: "ready", userId: ws.data.user?.id ?? null, ownerShiftId: ws.data.ownerShiftId });
    },
    message(ws, raw) {
      let parsed: z.infer<typeof clientMessage>;
      try {
        parsed = clientMessage.parse(JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)));
      } catch {
        return send(ws, { type: "error", code: "BAD_MESSAGE", message: "메시지 형식이 맞지 않아요." });
      }
      switch (parsed.type) {
        case "ping":
          return send(ws, { type: "pong" });
        case "subscribe":
          if (!realtime.canSubscribe(ws.data, parsed.topic)) {
            return send(ws, { type: "error", code: "FORBIDDEN_TOPIC", topic: parsed.topic, message: "이 토픽을 구독할 권한이 없어요." });
          }
          ws.subscribe(parsed.topic);
          return send(ws, { type: "subscribed", topic: parsed.topic });
        case "unsubscribe":
          ws.unsubscribe(parsed.topic);
          return send(ws, { type: "unsubscribed", topic: parsed.topic });
        case "chat.send": {
          const user = ws.data.user;
          if (!user) return send(ws, { type: "error", code: "UNAUTHORIZED", message: "로그인하면 이용할 수 있어요." });
          try {
            const message = chat.send(user, parsed.roomId, { body: parsed.body });
            return send(ws, { type: "chat.sent", roomId: parsed.roomId, messageId: message.id });
          } catch (e) {
            const err = e instanceof AppError ? e : new AppError(500, "INTERNAL_ERROR", "메시지를 보내지 못했어요.");
            return send(ws, { type: "error", code: err.code, message: err.message });
          }
        }
      }
    },
  };
}
