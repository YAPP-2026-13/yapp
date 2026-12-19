import type { Database } from "bun:sqlite";

/**
 * 시세 읽기 모델. auction 도메인 표(shifts·deals)를 읽기만 하는 집계 쿼리.
 * 개별 지원 금액(비공개 입찰)은 보지 않는다.
 */
export class MarketRepository {
  constructor(private readonly db: Database) {}

  openShifts(): { count: number; avgTotal: number | null } {
    return this.db
      .query<{ count: number; avgTotal: number | null }, []>(
        "SELECT COUNT(*) AS count, AVG(base_pay + extra_pay) AS avgTotal FROM shifts WHERE status = 'open'",
      )
      .get()!;
  }

  confirmedDeals(fromIso?: string, toIso?: string): { count: number; avgTotal: number | null } {
    return this.db
      .query<{ count: number; avgTotal: number | null }, { from: string; to: string }>(
        `SELECT COUNT(*) AS count, AVG(base_pay + extra_pay) AS avgTotal FROM deals
         WHERE status = 'confirmed' AND confirmed_at >= $from AND confirmed_at < $to`,
      )
      .get({ from: fromIso ?? "", to: toIso ?? "9999" })!;
  }
}
