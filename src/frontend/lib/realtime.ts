// WebSocket /ws — 앱 전체에서 소켓 하나를 같이 쓴다.
// - 처음 구독할 때 연결, 끊기면 다시 연결(1s → 최대 15s), 다시 붙으면 구독을 되살린다.
// - 서버 → { topic, event, data } 를 토픽 구독자에게 나눠 준다.
// - 로그인한 사용자(session.ts가 setRealtimeUser로 알려 줌)나 ownerToken이 있을 때만 연결한다.
//   로그인·로그아웃하면 새 쿠키로 다시 연결하거나 닫는다.
// - 열리기 전에 닫히면(401 등) 세션이 바뀔 때까지 다시 시도하지 않는다.
// - 목 모드에서는 아무것도 하지 않는다.
import { useEffect, useRef } from "react";
import { isMock } from "./mockMode.ts";

export type RealtimeEvent<T = unknown> = { topic: string; event: string; data: T };
type Handler = (e: RealtimeEvent<any>) => void;

const handlers = new Map<string, Set<Handler>>();
let ws: WebSocket | null = null;
let retry = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let ping: ReturnType<typeof setInterval> | null = null;
let ownerToken: string | null = null;
/** 로그인한 사용자 ID (session.ts가 알려 준다) */
let userId: string | null = null;
/** 열리기 전에 닫힘(401 등) → 세션이 바뀔 때까지 연결하지 않는다 */
let blocked = false;

const url = () => {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.host}/ws${ownerToken ? `?ownerToken=${encodeURIComponent(ownerToken)}` : ""}`;
};

const sendRaw = (msg: unknown) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
};

function connect() {
  if (isMock() || ws || handlers.size === 0 || blocked || (!userId && !ownerToken)) return;
  const sock = new WebSocket(url());
  ws = sock;
  let opened = false;
  sock.onopen = () => {
    opened = true;
    retry = 0;
    for (const topic of handlers.keys()) sendRaw({ type: "subscribe", topic });
    ping = setInterval(() => sendRaw({ type: "ping" }), 25_000);
  };
  sock.onmessage = (ev) => {
    let msg: { topic?: string; event?: string; data?: unknown };
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (!msg.topic || !msg.event) return;
    for (const h of handlers.get(msg.topic) ?? []) h(msg as RealtimeEvent);
  };
  sock.onclose = () => {
    if (ping) clearInterval(ping);
    ping = null;
    if (ws !== sock) return; // reset()으로 바꾼 소켓
    ws = null;
    if (!opened) {
      blocked = true; // 401·연결 거절: 로그인·로그아웃·ownerToken이 바뀔 때까지 멈춤
      return;
    }
    if (handlers.size === 0) return;
    const wait = Math.min(15_000, 1000 * 2 ** retry++);
    timer = setTimeout(() => {
      timer = null;
      connect();
    }, wait);
  };
}

export function subscribe(topic: string, handler: Handler): () => void {
  let set = handlers.get(topic);
  const isNew = !set;
  if (!set) handlers.set(topic, (set = new Set()));
  set.add(handler);
  if (ws) {
    if (isNew) sendRaw({ type: "subscribe", topic });
  } else if (!timer) connect();
  return () => {
    const s = handlers.get(topic);
    if (!s) return;
    s.delete(handler);
    if (s.size === 0) {
      handlers.delete(topic);
      sendRaw({ type: "unsubscribe", topic });
    }
  };
}

/** 로그인 상태가 바뀌었을 때: 소켓을 닫고 새 쿠키로 다시 연결 (로그인도 ownerToken도 없으면 닫기만) */
export function reset(opts: { ownerToken?: string | null } = {}) {
  if (opts.ownerToken !== undefined) ownerToken = opts.ownerToken;
  const old = ws;
  ws = null;
  if (timer) clearTimeout(timer);
  timer = null;
  retry = 0;
  blocked = false;
  old?.close();
  connect();
}

/** session.ts: 로그인한 사용자가 바뀌면(로그인·가입·로그아웃·세션 확인) 부른다 */
export function setRealtimeUser(id: string | null) {
  if (id === userId) return;
  userId = id;
  reset();
}

/** 토픽 구독 훅. topic이 null이면 구독하지 않는다. handler는 최신 것을 부른다. */
export function useTopic<T = any>(topic: string | null | undefined, handler: (e: RealtimeEvent<T>) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!topic || isMock()) return;
    return subscribe(topic, (e) => ref.current(e));
  }, [topic]);
}
