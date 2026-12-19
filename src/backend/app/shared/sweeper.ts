import type { ShiftService } from "../../domain/auction/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { Events } from "./events.ts";

const LABEL = { unsold: "지원자 없이 마감됐어요", expired: "확정 기한이 지나 거래가 만료됐어요" } as Record<string, string>;

/**
 * 기한이 지난 협상을 정리하고(유찰·만료) shift.closed 와 알림을 보낸다.
 * 앱 서비스가 읽기·쓰기 전에 부르고, 서버도 30초마다 부른다.
 */
export class Sweeper {
  constructor(
    private readonly shifts: ShiftService,
    private readonly events: Events,
  ) {}

  run(): void {
    const out = this.events.batch();
    const changed = this.shifts.sweep();
    for (const s of changed) {
      const shift = this.shifts.get(s.id);
      out.emit(topics.shift(s.id), "shift.closed", { shiftId: s.id, status: s.status });
      const text = `${shift.storeName} 대타 협상이 ${LABEL[s.status] ?? "끝났어요"}.`;
      const link = s.status === "unsold" ? "/result/unsold" : "/result/expired";
      out.notify({ userId: s.requesterId, kind: "shift.closed", text, link, refId: s.id });
      for (const workerId of this.shifts.bidderIds(s.id)) {
        out.notify({ userId: workerId, kind: "shift.closed", text, link, refId: s.id });
      }
    }
    if (changed.length) out.emit(topics.market, "stats.updated", null);
    out.flush();
  }
}
