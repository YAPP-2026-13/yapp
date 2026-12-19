import type { AuthUser } from "../../common/context.ts";
import { forbidden } from "../../common/errors.ts";
import type { Tx } from "../../common/transaction.ts";
import type {
  ApprovalService,
  BidService,
  CreateShiftInput,
  DealService,
  ListShiftsQuery,
  Shift,
  ShiftService,
  UpdateShiftInput,
} from "../../domain/auction/index.ts";
import type { UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { Events } from "../shared/events.ts";
import type { Sweeper } from "../shared/sweeper.ts";
import { shiftView, type ShiftView } from "../shared/views.ts";

/** 대타 협상 등록·목록·상세·수정·취소 (S01·S02·S03·S04) */
export class ShiftAppService {
  constructor(
    private readonly shifts: ShiftService,
    private readonly bids: BidService,
    private readonly deals: DealService,
    private readonly approvals: ApprovalService,
    private readonly users: UserService,
    private readonly events: Events,
    private readonly sweeper: Sweeper,
    private readonly tx: Tx,
  ) {}

  list(q: ListShiftsQuery, viewer: AuthUser | null): ShiftView[] {
    this.sweeper.run();
    const mine = q.mine === "true" && viewer?.role === "requester";
    return this.views(this.shifts.list(q, mine ? viewer!.id : undefined), viewer);
  }

  get(id: string, viewer: AuthUser | null): ShiftView {
    this.sweeper.run();
    return this.views([this.shifts.get(id)], viewer)[0]!;
  }

  create(user: AuthUser, input: CreateShiftInput): ShiftView {
    const shift = this.tx(() => this.shifts.create(user.id, input));
    this.events.publish(topics.market, "stats.updated", null);
    return this.views([shift], user)[0]!;
  }

  /** 근무 조건이 바뀌면 사장님 승인을 다시 받는다 (reapproval=true) */
  update(user: AuthUser, id: string, patch: UpdateShiftInput): { shift: ShiftView; reapproval: boolean } {
    this.sweeper.run();
    const out = this.events.batch();
    const { shift, conditionsChanged } = this.tx(() => {
      this.mustOwn(user, id);
      const r = this.shifts.update(id, patch);
      if (r.conditionsChanged) {
        this.bids.resetApprovals(id);
        out.emit(topics.approval(id), "approval.updated", { shiftId: id, reset: true });
      }
      return r;
    });
    out.emit(topics.shift(id), "shift.updated", { shiftId: id });
    out.flush();
    return { shift: this.views([shift], user)[0]!, reapproval: conditionsChanged };
  }

  /** 취소: 확정 대기 거래도 취소하고 승인 링크를 끊는다 */
  cancel(user: AuthUser, id: string): ShiftView {
    this.sweeper.run();
    const out = this.events.batch();
    const shift = this.tx(() => {
      this.mustOwn(user, id);
      const s = this.shifts.cancel(id);
      this.deals.cancelPendingForShift(id);
      this.approvals.revokeAll(id);
      for (const workerId of this.shifts.bidderIds(id)) {
        out.notify({ userId: workerId, kind: "shift.closed", text: `요청자가 ${s.storeName} 대타 요청을 취소했어요.`, refId: id });
      }
      return s;
    });
    out.emit(topics.shift(id), "shift.closed", { shiftId: id, status: shift.status });
    out.emit(topics.market, "stats.updated", null);
    out.flush();
    return this.views([shift], user)[0]!;
  }

  private mustOwn(user: AuthUser, id: string): Shift {
    const shift = this.shifts.get(id);
    if (shift.requesterId !== user.id) throw forbidden("내가 올린 대타에서만 할 수 있어요.", "NOT_SHIFT_OWNER");
    return shift;
  }

  private views(list: Shift[], viewer: AuthUser | null): ShiftView[] {
    const profiles = this.users.profiles(list.map((s) => s.requesterId));
    return list.map((s) =>
      shiftView(s, viewer, {
        requester: profiles.get(s.requesterId),
        biddingOpen: this.shifts.isBiddingOpen(s),
        myBidId: viewer?.role === "worker" ? (this.bids.findOf(s.id, viewer.id)?.id ?? null) : null,
      }),
    );
  }
}
