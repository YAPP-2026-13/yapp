import type { AuthUser } from "../../common/context.ts";
import type { ShiftService } from "../../domain/auction/index.ts";
import type { ApprovalAppService } from "../approval/approval.app-service.ts";
import type { AuthAppService } from "../auth/auth.app-service.ts";
import type { ChatAppService } from "../chat/chat.app-service.ts";

/** WebSocket 연결 하나의 신원: 로그인 사용자 그리고/또는 사장님 승인 토큰 */
export type WsIdentity = { user: AuthUser | null; ownerShiftId: string | null };

/** WebSocket 연결·구독 권한 (realtime/ws.ts 가 부른다) */
export class RealtimeAppService {
  constructor(
    private readonly auth: AuthAppService,
    private readonly approvals: ApprovalAppService,
    private readonly chat: ChatAppService,
    private readonly shifts: ShiftService,
  ) {}

  /** 업그레이드 때: 세션 쿠키 또는 ?ownerToken= 중 하나는 유효해야 한다 */
  identify(sessionId: string | null, ownerToken: string | null): WsIdentity | null {
    const user = sessionId ? this.auth.resolveSession(sessionId) : null;
    let ownerShiftId: string | null = null;
    if (ownerToken) {
      try {
        ownerShiftId = this.approvals.verifyToken(ownerToken);
      } catch {
        ownerShiftId = null;
      }
    }
    return user || ownerShiftId ? { user, ownerShiftId } : null;
  }

  /**
   * 구독 권한
   * - chat:<roomId>      방의 두 당사자만
   * - shift:<shiftId>    로그인한 누구나 (공개 정보만 흐른다)
   * - user:<userId>      본인만
   * - approval:<shiftId> 그 공고의 유효한 승인 토큰을 가진 사장님, 또는 공고 주인
   * - market             누구나
   */
  canSubscribe(id: WsIdentity, topic: string): boolean {
    const [kind, ref] = splitTopic(topic);
    switch (kind) {
      case "market":
        return ref === null;
      case "shift":
        return !!id.user && !!ref && this.exists(ref);
      case "user":
        return !!id.user && id.user.id === ref;
      case "chat":
        return !!id.user && !!ref && this.chat.canJoin(id.user, ref);
      case "approval":
        if (!ref) return false;
        if (id.ownerShiftId === ref) return true;
        return !!id.user && this.ownerOf(ref) === id.user.id;
      default:
        return false;
    }
  }

  private exists(shiftId: string): boolean {
    return this.ownerOf(shiftId) !== null;
  }

  private ownerOf(shiftId: string): string | null {
    try {
      return this.shifts.get(shiftId).requesterId;
    } catch {
      return null;
    }
  }
}

function splitTopic(topic: string): [string, string | null] {
  const i = topic.indexOf(":");
  return i < 0 ? [topic, null] : [topic.slice(0, i), topic.slice(i + 1) || null];
}
