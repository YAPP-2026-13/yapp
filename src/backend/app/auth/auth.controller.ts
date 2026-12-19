import { zValidator } from "@hono/zod-validator";
import { Hono, type Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { requireAuth, SESSION_COOKIE } from "../../common/auth.ts";
import { currentUser, type AppEnv } from "../../common/context.ts";
import { onInvalid } from "../../common/validation.ts";
import { loginSchema, signupSchema, switchRoleSchema, updateMeSchema } from "../../domain/member/index.ts";
import type { AuthAppService } from "./auth.app-service.ts";

const isHttps = (c: Context) => c.req.url.startsWith("https:") || c.req.header("x-forwarded-proto") === "https";

function setSessionCookie(c: Context, session: { id: string; expiresAt: string }) {
  setCookie(c, SESSION_COOKIE, session.id, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: isHttps(c),
    expires: new Date(session.expiresAt),
  });
}

/** /api/auth */
export const createAuthController = (auth: AuthAppService) =>
  new Hono<AppEnv>()
    .post("/signup", zValidator("json", signupSchema, onInvalid), async (c) => {
      const { user, session } = await auth.signup(c.req.valid("json"));
      setSessionCookie(c, session);
      return c.json({ user }, 201);
    })
    .post("/login", zValidator("json", loginSchema, onInvalid), async (c) => {
      const { user, session } = await auth.login(c.req.valid("json"));
      setSessionCookie(c, session);
      return c.json({ user }, 200);
    })
    .post("/logout", (c) => {
      auth.logout(c.get("sessionId"));
      deleteCookie(c, SESSION_COOKIE, { path: "/" });
      return c.json({ ok: true }, 200);
    })
    .get("/me", requireAuth, (c) => c.json({ user: auth.me(currentUser(c)) }, 200))
    .patch("/me", requireAuth, zValidator("json", updateMeSchema, onInvalid), (c) =>
      c.json({ user: auth.updateMe(currentUser(c), c.req.valid("json")) }, 200),
    )
    .patch("/me/role", requireAuth, zValidator("json", switchRoleSchema, onInvalid), (c) =>
      c.json({ user: auth.switchRole(currentUser(c), c.req.valid("json")) }, 200),
    );
