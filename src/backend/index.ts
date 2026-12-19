import index from "../frontend/index.html";
import { createContainer } from "./container.ts";
import { openDb } from "./db/connection.ts";
import { seed } from "./db/seed.ts";
import { startServer } from "./server.ts";

const port = Number(process.env.PORT ?? 4173);
const isProd = process.env.NODE_ENV === "production";

// Bun 풀스택: /api/* 는 Hono, /ws 는 WebSocket, 나머지 경로는 전부 React SPA(index.html).
// HTML import라서 Bun이 TSX·CSS를 알아서 번들링한다.
const db = openDb();
// 처음 켤 때 DB가 비어 있으면 시연 데이터를 넣는다 (SEED=0 이면 안 넣음)
if (process.env.SEED !== "0" && !db.query("SELECT 1 FROM users LIMIT 1").get()) {
  await seed(db);
  console.log("빈 DB라서 시연 데이터를 넣었어요 (bun run db:reset 으로 다시 채울 수 있어요).");
}
const container = createContainer(db);
const { server } = startServer({
  container,
  port,
  routes: { "/*": index },
  // HMR은 끔: Bun 1.4 HMR 번들러가 TanStack Router의 순환 import를 못 풀어 런타임 에러가 난다(prod 번들은 정상).
  development: isProd ? false : { hmr: false, console: true },
});

console.log(`SOLO EXCHANGE → ${server.url} (${isProd ? "production" : "development"})`);
