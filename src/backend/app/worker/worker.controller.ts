import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth, requireRole } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { listWorkersQuery, upsertAvailabilitySchema, upsertResumeSchema } from "../../domain/member/index.ts";
import type { WorkerAppService } from "./worker.app-service.ts";

/** /api 바로 아래: /resumes/me, /availability/me, /workers */
export const createWorkerController = (workers: WorkerAppService) =>
  new Hono<AppEnv>()
    // 이력서 (근무자 본인)
    .get("/resumes/me", requireRole("worker"), (c) => c.json({ resume: workers.myResume(currentUser(c)) }, 200))
    .put("/resumes/me", requireRole("worker"), zValidator("json", upsertResumeSchema, onInvalid), (c) =>
      c.json({ resume: workers.saveResume(currentUser(c), c.req.valid("json")) }, 200),
    )
    .delete("/resumes/me", requireRole("worker"), (c) => {
      workers.deleteResume(currentUser(c));
      return c.json({ ok: true }, 200);
    })
    // 근무 가능 시간 (근무자 본인)
    .get("/availability/me", requireRole("worker"), (c) => c.json({ availability: workers.myAvailability(currentUser(c)) }, 200))
    .put("/availability/me", requireRole("worker"), zValidator("json", upsertAvailabilitySchema, onInvalid), (c) =>
      c.json({ availability: workers.saveAvailability(currentUser(c), c.req.valid("json")) }, 200),
    )
    .delete("/availability/me", requireRole("worker"), (c) => {
      workers.deleteAvailability(currentUser(c));
      return c.json({ ok: true }, 200);
    })
    // 근무 가능 인력
    .get("/workers", requireAuth, zValidator("query", listWorkersQuery, onInvalid), (c) =>
      c.json(workers.list(currentUser(c), c.req.valid("query")), 200),
    )
    .get("/workers/:id", requireAuth, (c) => c.json({ worker: workers.detail(c.req.param("id")) }, 200));
