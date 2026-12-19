// 실시간 이벤트 발행 인터페이스. 앱 서비스는 트랜잭션이 커밋된 뒤 이걸로 이벤트를 보낸다.
// 도메인 서비스는 WebSocket을 모른다.
/** 서버 → 클라이언트 메시지 모양 */
export type RealtimeEnvelope = { topic: string; event: string; data: unknown };

export interface Realtime {
  publish(topic: string, event: string, data: unknown): void;
}

/** 토픽 이름 */
export const topics = {
  chat: (roomId: string) => `chat:${roomId}`,
  shift: (shiftId: string) => `shift:${shiftId}`,
  user: (userId: string) => `user:${userId}`,
  /** 사장님 승인 화면(S10) — 승인 토큰 또는 공고 주인만 */
  approval: (shiftId: string) => `approval:${shiftId}`,
  market: "market",
} as const;

type Publisher = { publish(topic: string, data: string): unknown };

/** Bun.serve 의 server.publish 를 감싼다. 서버가 붙기 전에는 버린다. */
export class BunRealtime implements Realtime {
  private server: Publisher | null = null;
  /** 테스트·디버그용: 보낸 이벤트를 들여다본다 */
  readonly listeners = new Set<(e: RealtimeEnvelope) => void>();

  attach(server: Publisher): void {
    this.server = server;
  }

  publish(topic: string, event: string, data: unknown): void {
    const envelope: RealtimeEnvelope = { topic, event, data };
    for (const l of this.listeners) l(envelope);
    this.server?.publish(topic, JSON.stringify(envelope));
  }
}
