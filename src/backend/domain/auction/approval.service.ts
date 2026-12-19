import { addHours, iso, type Clock } from "../../common/clock.ts";
import { gone, notFound } from "../../common/errors.ts";
import { newToken } from "../../common/ids.ts";
import type { ApprovalLink, CreateLinkInput, Shift } from "./auction.schema.ts";
import type { ApprovalRepository } from "./approval.repository.ts";

/**
 * 사장님 승인 링크 (S09 공유, S10 승인). 사장님은 로그인 없이 토큰으로만 들어온다.
 * 링크는 만료 시각이 있고, 새로 만들거나(rotate) 끊으면(revoke) 이전 링크는 못 쓴다.
 */
export class ApprovalService {
  constructor(
    private readonly repo: ApprovalRepository,
    private readonly now: Clock,
  ) {}

  /** 새 링크. 이전 링크는 모두 끊긴다. 기본 만료: 근무 확정 기한 (이미 지났으면 24시간) */
  rotate(shift: Shift, input: CreateLinkInput): ApprovalLink {
    const now = this.now();
    const at = iso(now);
    const expiresAt = input.expiresInHours
      ? iso(addHours(now, input.expiresInHours))
      : shift.confirmBy > at
        ? shift.confirmBy
        : iso(addHours(now, 24));
    this.repo.revokeAll(shift.id, at);
    const link = { token: newToken(18), shiftId: shift.id, createdAt: at, expiresAt };
    this.repo.insert(link);
    return { ...link, revokedAt: null };
  }

  current(shiftId: string): ApprovalLink | null {
    return this.repo.findActive(shiftId, iso(this.now()));
  }

  revokeAll(shiftId: string): void {
    this.repo.revokeAll(shiftId, iso(this.now()));
  }

  /** 토큰 검사: 없으면 404, 끊겼거나 만료됐으면 410 */
  verify(token: string): ApprovalLink {
    const link = this.repo.findByToken(token);
    if (!link) throw notFound("승인 링크가 맞지 않아요. 요청자에게 링크를 다시 받아 주세요.", "APPROVAL_TOKEN_INVALID");
    if (link.revokedAt) throw gone("더 이상 쓸 수 없는 승인 링크예요. 요청자에게 새 링크를 받아 주세요.", "APPROVAL_TOKEN_REVOKED");
    if (link.expiresAt <= iso(this.now())) throw gone("승인 링크가 만료됐어요. 요청자에게 새 링크를 받아 주세요.", "APPROVAL_TOKEN_EXPIRED");
    return link;
  }
}
