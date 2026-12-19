import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { assertRole, currentUser, type AppEnv, type AuthUser, type Role } from "./context.ts";

export const SESSION_COOKIE = "sid";

export interface SessionResolver {
  resolveSession(sessionId: string): AuthUser | null;
}

/** 쿠키의 세션 ID로 사용자를 찾아 c.var.user 에 넣는다 (없으면 null). 모든 /api 요청에 건다. */
export const sessionMiddleware = (auth: SessionResolver) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const sid = getCookie(c, SESSION_COOKIE) ?? null;
    c.set("sessionId", sid);
    c.set("user", sid ? auth.resolveSession(sid) : null);
    await next();
  });

/** 로그인 필수 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  currentUser(c);
  await next();
});

/** 역할 제한: requireRole("requester") */
export const requireRole = (...roles: Role[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    assertRole(currentUser(c), ...roles);
    await next();
  });
