import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { createApprovalController } from "./app/approval/approval.controller.ts";
import { createAuthController } from "./app/auth/auth.controller.ts";
import { createBidController } from "./app/bid/bid.controller.ts";
import { createChatController } from "./app/chat/chat.controller.ts";
import { createDealController } from "./app/deal/deal.controller.ts";
import { createMarketController } from "./app/market/market.controller.ts";
import { createNotificationController } from "./app/notification/notification.controller.ts";
import { createOfferController } from "./app/offer/offer.controller.ts";
import { createShiftController } from "./app/shift/shift.controller.ts";
import { createWorkerController } from "./app/worker/worker.controller.ts";
import { sessionMiddleware } from "./common/auth.ts";
import type { AppEnv } from "./common/context.ts";
import { AppError, errorBody } from "./common/errors.ts";
import type { Container } from "./container.ts";

/** /api 라우터: 세션 → 앱 컨트롤러들. 오류는 모두 { error: { code, message } } */
export function createApp(c: Container) {
  const a = c.app;
  return new Hono<AppEnv>()
    .basePath("/api")
    .use(sessionMiddleware(a.auth))
    .get("/health", (ctx) => ctx.json({ ok: true, time: new Date().toISOString() }, 200))
    .route("/auth", createAuthController(a.auth))
    .route("/", createWorkerController(a.worker))
    .route("/shifts", createShiftController(a.shift))
    .route("/", createBidController(a.bid))
    .route("/", createApprovalController(a.approval))
    .route("/", createDealController(a.deal))
    .route("/offers", createOfferController(a.offer))
    .route("/chat", createChatController(a.chat))
    .route("/notifications", createNotificationController(a.notification))
    .route("/market", createMarketController(a.market))
    .notFound((ctx) => ctx.json(errorBody("NOT_FOUND", "없는 API예요."), 404))
    .onError((err, ctx) => {
      if (err instanceof AppError) return ctx.json(errorBody(err.code, err.message), err.status);
      if (err instanceof HTTPException) {
        const message = err.status === 400 ? "요청 본문을 읽을 수 없어요. JSON 형식을 확인해 주세요." : err.message || "요청을 처리할 수 없어요.";
        return ctx.json(errorBody("HTTP_ERROR", message), err.status);
      }
      console.error(err);
      return ctx.json(errorBody("INTERNAL_ERROR", "서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요."), 500);
    });
}

/** 프론트에서 hc<AppType>("/") 로 쓴다 (Hono RPC) */
export type AppType = ReturnType<typeof createApp>;
