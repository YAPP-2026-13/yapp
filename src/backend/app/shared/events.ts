// 앱 서비스가 커밋 뒤에 보내는 실시간 이벤트와 알림.
import type { NewNotification, Notification, NotificationService } from "../../domain/notification/index.ts";
import { topics, type Realtime } from "../../realtime/realtime.ts";

/**
 * 사용 방법 (앱 서비스 안):
 *   const out = this.events.batch();
 *   const result = this.tx(() => { ...; out.notify({ userId, kind, text, link }); out.emit(topic, event, data); ... });
 *   out.flush();   // 커밋된 뒤에만 실제로 보낸다
 * 알림은 트랜잭션 안에서 DB에 쓰고(롤백되면 같이 사라짐), 발행은 flush 때 한다.
 */
export class Events {
  constructor(
    private readonly notifications: NotificationService,
    readonly realtime: Realtime,
  ) {}

  batch(): EventBatch {
    return new EventBatch(this.notifications, this.realtime);
  }

  publish(topic: string, event: string, data: unknown): void {
    this.realtime.publish(topic, event, data);
  }
}

export class EventBatch {
  private readonly queue: { topic: string; event: string; data: unknown }[] = [];

  constructor(
    private readonly notifications: NotificationService,
    private readonly realtime: Realtime,
  ) {}

  emit(topic: string, event: string, data: unknown): this {
    this.queue.push({ topic, event, data });
    return this;
  }

  /** 알림 저장 + user:<id> 로 notification.created */
  notify(n: NewNotification): Notification {
    const saved = this.notifications.create(n);
    this.emit(topics.user(n.userId), "notification.created", saved);
    return saved;
  }

  flush(): void {
    for (const e of this.queue.splice(0)) this.realtime.publish(e.topic, e.event, e.data);
  }
}
