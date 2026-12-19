import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createContainer } from "../container.ts";
import { openDb } from "../db/connection.ts";
import { seed } from "../db/seed.ts";
import { startServer } from "../server.ts";

let stop: () => void;
let base: string;

beforeAll(async () => {
  const db = openDb(":memory:");
  await seed(db);
  const started = startServer({ container: createContainer(db), port: 0, sweepEveryMs: 0 });
  stop = started.stop;
  base = started.server.url.toString().replace(/\/$/, "");
});
afterAll(() => stop?.());

async function login(loginId: string): Promise<string> {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ loginId, password: "demo1234" }),
  });
  expect(res.status).toBe(200);
  return res.headers.get("set-cookie")!.split(";")[0]!;
}

/** 받은 메시지를 모아 두고 조건에 맞는 걸 기다린다 */
function connect(query = "", cookie?: string) {
  const ws = new WebSocket(`${base.replace("http", "ws")}/ws${query}`, cookie ? ({ headers: { cookie } } as any) : undefined);
  const inbox: any[] = [];
  const waiters: { pred: (m: any) => boolean; resolve: (m: any) => void }[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    inbox.push(m);
    for (const w of [...waiters]) if (w.pred(m)) {
      waiters.splice(waiters.indexOf(w), 1);
      w.resolve(m);
    }
  };
  const next = (pred: (m: any) => boolean, ms = 2000) =>
    new Promise<any>((resolve, reject) => {
      const hit = inbox.find(pred);
      if (hit) return resolve(hit);
      waiters.push({ pred, resolve });
      setTimeout(() => reject(new Error("timeout")), ms);
    });
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error("ws error"));
    ws.onclose = (e) => reject(new Error(`closed ${e.code}`));
  });
  return { ws, next, opened, send: (m: unknown) => ws.send(JSON.stringify(m)) };
}

describe("WebSocket", () => {
  test("채팅방을 구독하면 POST 한 메시지가 실시간으로 온다", async () => {
    const requester = await login("requester");
    const worker = await login("worker");
    const c = connect("", requester);
    await c.opened;
    c.send({ type: "subscribe", topic: "chat:c1" });
    await c.next((m) => m.type === "subscribed" && m.topic === "chat:c1");

    const res = await fetch(`${base}/api/chat/rooms/c1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: worker },
      body: JSON.stringify({ body: "실시간 테스트" }),
    });
    expect(res.status).toBe(201);
    const evt = await c.next((m) => m.topic === "chat:c1" && m.event === "message.created");
    expect(evt.data.body).toBe("실시간 테스트");
    expect(evt.data.senderId).toBe("w5");

    // WS 로 보내기도 된다
    c.send({ type: "chat.send", roomId: "c1", body: "웹소켓으로 보냄" });
    const own = await c.next((m) => m.event === "message.created" && m.data.body === "웹소켓으로 보냄");
    expect(own.data.senderId).toBe("u1");
    c.ws.close();
  });

  test("권한 없는 구독은 거절된다", async () => {
    const outsider = await login("requester2");
    const c = connect("", outsider);
    await c.opened;
    c.send({ type: "subscribe", topic: "chat:c1" }); // c1 은 이지민·김하린 방
    const err = await c.next((m) => m.type === "error" && m.topic === "chat:c1");
    expect(err.code).toBe("FORBIDDEN_TOPIC");
    c.send({ type: "subscribe", topic: "user:u1" }); // 남의 알림
    expect((await c.next((m) => m.type === "error" && m.topic === "user:u1")).code).toBe("FORBIDDEN_TOPIC");
    c.send({ type: "subscribe", topic: "user:u2" }); // 내 알림은 된다
    await c.next((m) => m.type === "subscribed" && m.topic === "user:u2");
    c.ws.close();
  });

  test("쿠키도 토큰도 없으면 연결이 안 되고, 사장님은 승인 토큰으로 승인 토픽만 본다", async () => {
    const anon = connect();
    await expect(anon.opened).rejects.toThrow();

    const owner = connect("?ownerToken=own-r1");
    await owner.opened;
    owner.send({ type: "subscribe", topic: "approval:r1" });
    await owner.next((m) => m.type === "subscribed" && m.topic === "approval:r1");
    owner.send({ type: "subscribe", topic: "approval:r2" });
    expect((await owner.next((m) => m.type === "error" && m.topic === "approval:r2")).code).toBe("FORBIDDEN_TOPIC");

    // 사장님이 승인하면 approval.updated 가 온다
    const res = await fetch(`${base}/api/approvals/own-r1/decisions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approve: ["b1"] }),
    });
    expect(res.status).toBe(200);
    const evt = await owner.next((m) => m.topic === "approval:r1" && m.event === "approval.updated");
    expect(evt.data.approvedCount).toBe(2);
    owner.ws.close();
  });

  test("user 토픽으로 알림이 온다", async () => {
    const worker = await login("worker");
    const requester = await login("requester");
    const c = connect("", worker);
    await c.opened;
    c.send({ type: "subscribe", topic: "user:w5" });
    await c.next((m) => m.type === "subscribed");
    // 요청자가 김하린(b1)의 28,000 제안에 26,000 으로 역제안
    const res = await fetch(`${base}/api/bids/b1/offers`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: requester },
      body: JSON.stringify({ amount: 26000, reason: "조금만 낮춰 주세요" }),
    });
    expect(res.status).toBe(201);
    const evt = await c.next((m) => m.topic === "user:w5" && m.event === "notification.created");
    expect(evt.data.kind).toBe("offer.countered");
    expect(evt.data.link).toBe("/bids/b1/negotiate");
    c.ws.close();
  });
});
