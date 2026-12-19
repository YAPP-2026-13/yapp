import { Hono } from "hono";

// API는 아직 없다(화면 먼저). 백엔드 스택·API는 팀과 정한 뒤 여기에 붙인다.
export const api = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true, time: new Date().toISOString() }))
  .notFound((c) => c.json({ error: "없는 API예요." }, 404));
