import { createApp } from "../app.ts";
import { createContainer } from "../container.ts";
import { openDb } from "../db/connection.ts";

/** 메모리 DB + 바꿀 수 있는 시계로 앱을 만든다 */
export function setup(start = new Date("2026-12-19T10:00:00Z")) {
  let now = start;
  const container = createContainer(openDb(":memory:"), { now: () => now });
  const app = createApp(container);
  return {
    container,
    app,
    advance: (hours: number) => {
      now = new Date(now.getTime() + hours * 3_600_000);
    },
    now: () => now,
  };
}

type Json = Record<string, any>;

/** 쿠키를 기억하는 간단한 클라이언트 */
export function client(app: ReturnType<typeof createApp>) {
  let cookie = "";
  const call = async (method: string, path: string, body?: unknown): Promise<{ status: number; body: Json }> => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    return { status: res.status, body: (await res.json()) as Json };
  };
  return {
    get: (p: string) => call("GET", p),
    post: (p: string, b?: unknown) => call("POST", p, b ?? {}),
    put: (p: string, b: unknown) => call("PUT", p, b),
    patch: (p: string, b: unknown) => call("PATCH", p, b),
    del: (p: string) => call("DELETE", p),
    cookie: () => cookie,
  };
}

export const signupBody = (loginId: string, role: "requester" | "worker", name: string) => ({
  loginId,
  password: "pass1234",
  name,
  age: 25,
  birthDate: "2001.01.01",
  phone: "010-1234-5678",
  role,
});
