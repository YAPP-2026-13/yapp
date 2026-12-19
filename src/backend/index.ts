import { api } from "./app.ts";
import index from "../frontend/index.html";

const port = Number(process.env.PORT ?? 4173);
const isProd = process.env.NODE_ENV === "production";

// Bun 풀스택: /api/* 는 Hono, 나머지 경로는 전부 React SPA(index.html).
// HTML import라서 Bun이 TSX·CSS를 알아서 번들링한다(개발 모드에선 HMR).
const server = Bun.serve({
  port,
  routes: {
    "/api/*": (req) => api.fetch(req),
    "/*": index,
  },
  // HMR은 끔: Bun 1.4 HMR 번들러가 TanStack Router의 순환 import를 못 풀어 런타임 에러가 난다(prod 번들은 정상).
  development: isProd ? false : { hmr: false, console: true },
});

console.log(`SOLO EXCHANGE → ${server.url} (${isProd ? "production" : "development"})`);
