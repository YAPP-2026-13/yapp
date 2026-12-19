import type { Context } from "hono";
import { forbidden, unauthorized } from "./errors.ts";

export type Role = "requester" | "worker";

/** 로그인한 사용자 (세션 미들웨어가 c.var.user 에 넣는다) */
export type AuthUser = {
  id: string;
  loginId: string;
  name: string;
  role: Role;
  character: string;
};

export type AppEnv = {
  Variables: {
    user: AuthUser | null;
    sessionId: string | null;
  };
};

/** 핸들러에서 로그인 사용자를 꺼낸다. 없으면 401. */
export function currentUser(c: Context<AppEnv>): AuthUser {
  const user = c.get("user");
  if (!user) throw unauthorized();
  return user;
}

export function assertRole(user: AuthUser, ...roles: Role[]): void {
  if (!roles.includes(user.role)) {
    throw forbidden(roles.includes("requester") ? "대타를 구하는 사람만 할 수 있어요. 마이에서 역할을 바꿔 주세요." : "대타로 일하는 사람만 할 수 있어요. 마이에서 역할을 바꿔 주세요.", "ROLE_FORBIDDEN");
  }
}
