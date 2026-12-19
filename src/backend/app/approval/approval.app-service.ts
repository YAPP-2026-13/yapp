import type { AuthUser } from "../../common/context.ts";
import { forbidden } from "../../common/errors.ts";
import type { Tx } from "../../common/transaction.ts";
import type {
  ApprovalLink,
  ApprovalService,
  BidService,
  CreateLinkInput,
  DecisionsInput,
  Shift,
  ShiftService,
} from "../../domain/auction/index.ts";
import type { Profile, UserService } from "../../domain/member/index.ts";
import { topics } from "../../realtime/realtime.ts";
import type { Events } from "../shared/events.ts";
import type { Sweeper } from "../shared/sweeper.ts";

export type ApprovalLinkView = { token: string; /** 프론트 경로 (S10) */ path: string; createdAt: string; expiresAt: string };

/** S10 사장님 화면 (지원 금액은 보여 주지 않는다) */
export type OwnerView = {
  link: { expiresAt: string };
  shift: Pick<Shift, "id" | "storeName" | "address" | "date" | "startTime" | "endTime" | "breakMinutes" | "tasks" | "basePay" | "status"> & {
    requesterName: string;
  };
  applicants: {
    bidId: string;
    name: string;
    character: string;
    trust: number | null;
    resume: Profile["resume"];
    ownerApproval: "pending" | "approved" | "rejected";
  }[];
};

const linkView = (l: ApprovalLink): ApprovalLinkView => ({ token: l.token, path: `/approve/${l.token}`, createdAt: l.createdAt, expiresAt: l.expiresAt });

/** 사장님 승인 링크: 요청자가 만들고(S09), 사장님이 로그인 없이 연다(S10) */
export class ApprovalAppService {
  constructor(
    private readonly approvals: ApprovalService,
    private readonly shifts: ShiftService,
    private readonly bids: BidService,
    private readonly users: UserService,
    private readonly events: Events,
    private readonly sweeper: Sweeper,
    private readonly tx: Tx,
  ) {}

  /** 만들기·바꾸기 (이전 링크는 끊김) */
  rotate(user: AuthUser, shiftId: string, input: CreateLinkInput): ApprovalLinkView {
    this.sweeper.run();
    return this.tx(() => {
      const shift = this.mustOwn(user, shiftId);
      this.shifts.assertActive(shift);
      return linkView(this.approvals.rotate(shift, input));
    });
  }

  current(user: AuthUser, shiftId: string): ApprovalLinkView | null {
    this.mustOwn(user, shiftId);
    const link = this.approvals.current(shiftId);
    return link ? linkView(link) : null;
  }

  revoke(user: AuthUser, shiftId: string): void {
    this.mustOwn(user, shiftId);
    this.approvals.revokeAll(shiftId);
  }

  /** 토큰이 유효하면 그 공고 ID (WebSocket 연결 확인용) */
  verifyToken(token: string): string {
    return this.approvals.verify(token).shiftId;
  }

  view(token: string): OwnerView {
    this.sweeper.run();
    const link = this.approvals.verify(token);
    const shift = this.shifts.get(link.shiftId);
    const list = this.bids.listByShift(shift.id).filter((b) => b.status === "active" || b.status === "won");
    const profiles = this.users.profiles([shift.requesterId, ...list.map((b) => b.workerId)]);
    return {
      link: { expiresAt: link.expiresAt },
      shift: {
        id: shift.id,
        storeName: shift.storeName,
        address: shift.address,
        date: shift.date,
        startTime: shift.startTime,
        endTime: shift.endTime,
        breakMinutes: shift.breakMinutes,
        tasks: shift.tasks,
        basePay: shift.basePay,
        status: shift.status,
        requesterName: profiles.get(shift.requesterId)?.name ?? "",
      },
      applicants: list.map((b) => {
        const p = profiles.get(b.workerId);
        return {
          bidId: b.id,
          name: p?.name ?? "",
          character: p?.character ?? "santa",
          trust: p?.trust ?? null,
          resume: p?.resume ?? null,
          ownerApproval: b.ownerApproval,
        };
      }),
    };
  }

  /** S10 승인·거절 → 요청자와 해당 근무자에게 알림 */
  decide(token: string, input: DecisionsInput): OwnerView {
    this.sweeper.run();
    const out = this.events.batch();
    const shiftId = this.tx(() => {
      const link = this.approvals.verify(token);
      const shift = this.shifts.get(link.shiftId);
      this.shifts.assertActive(shift);
      const decisions = [
        ...input.approve.map((id) => [id, "approved"] as const),
        ...input.reject.map((id) => [id, "rejected"] as const),
      ];
      let approved = 0;
      for (const [bidId, decision] of decisions) {
        const bid = this.bids.get(bidId);
        const before = bid.ownerApproval;
        this.bids.setApproval(bid, shift.id, decision);
        if (decision === "approved") approved++;
        if (before !== decision && bid.status === "active" && decision === "approved") {
          out.notify({ userId: bid.workerId, kind: "approval.updated", text: `${shift.storeName} 사장님이 승인했어요.`, link: `/bids/${bid.id}/negotiate`, refId: bid.id });
        }
      }
      out.notify({
        userId: shift.requesterId,
        kind: "approval.updated",
        text: approved ? `사장님이 지원자 ${approved}명을 승인했어요. 이제 최종 선택만 남았어요.` : "사장님이 지원자를 확인했어요.",
        link: `/shifts/${shift.id}/select`,
        refId: shift.id,
      });
      return shift.id;
    });
    const view = this.view(token);
    const approvedCount = view.applicants.filter((a) => a.ownerApproval === "approved").length;
    out.emit(topics.shift(shiftId), "approval.updated", { shiftId, approvedCount });
    out.emit(topics.approval(shiftId), "approval.updated", { shiftId, approvedCount });
    out.flush();
    return view;
  }

  private mustOwn(user: AuthUser, shiftId: string): Shift {
    const shift = this.shifts.get(shiftId);
    if (shift.requesterId !== user.id) throw forbidden("내가 올린 대타에서만 할 수 있어요.", "NOT_SHIFT_OWNER");
    return shift;
  }
}
