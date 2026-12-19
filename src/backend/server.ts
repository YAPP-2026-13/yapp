// Bun.serve 조립: /api/* (Hono) · /ws (WebSocket) · 나머지 경로(index.ts 가 SPA를 넘긴다)
import type { Server } from "bun";
import { createApp } from "./app.ts";
import type { Container } from "./container.ts";
import { createWsHandler, upgradeWs, type WsData } from "./realtime/ws.ts";

export type StartOptions = {
  container: Container;
  port?: number;
  /** 추가 라우트 (예: { "/*": index.html }) */
  routes?: Record<string, unknown>;
  development?: Parameters<typeof Bun.serve>[0]["development"];
  /** 기한 지난 경매 정리 주기(ms). 0이면 끈다. */
  sweepEveryMs?: number;
};

export function startServer(opts: StartOptions): { server: Server<WsData>; stop: () => void } {
  const { container } = opts;
  const api = createApp(container);
  const server = Bun.serve<WsData>({
    port: opts.port ?? 0,
    routes: {
      "/api/*": (req: Request) => api.fetch(req),
      "/ws": (req: Request, srv: Server<WsData>) => upgradeWs(req, srv, container.app.realtime),
      ...(opts.routes as object),
    },
    fetch: () => Response.json({ error: { code: "NOT_FOUND", message: "없는 경로예요." } }, { status: 404 }),
    websocket: createWsHandler(container.app.realtime, container.app.chat),
    development: opts.development,
  } as Parameters<typeof Bun.serve<WsData>>[0]);
  container.realtime.attach(server);

  const every = opts.sweepEveryMs ?? 30_000;
  const timer = every > 0 ? setInterval(() => container.sweeper.run(), every) : null;
  timer?.unref?.();
  return {
    server,
    stop: () => {
      if (timer) clearInterval(timer);
      server.stop(true);
    },
  };
}
