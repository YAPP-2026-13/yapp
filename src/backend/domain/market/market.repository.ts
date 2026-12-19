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

  /**
   * 분야(category)·지역(region)별 집계. 표본 = 확정 거래(공고에 붙은 것, 시각 = confirmed_at) + 모집 중 공고(시각 = created_at).
   * curAvg = [cur, now) 평균, prevAvg = [prev, cur) 평균, earlierAvg = cur 이전 전체 평균.
   */
  grouped(by: "category" | "region", curIso: string, prevIso: string): GroupRow[] {
    return this.db
      .query<GroupRow, { cur: string; prev: string }>(
        `WITH obs AS (
           SELECT s.category AS category, s.region AS region, d.base_pay + d.extra_pay AS total, d.confirmed_at AS at
             FROM deals d JOIN shifts s ON s.id = d.shift_id
            WHERE d.status = 'confirmed' AND d.confirmed_at IS NOT NULL
           UNION ALL
           SELECT category, region, base_pay + extra_pay, created_at FROM shifts WHERE status = 'open'
         )
         SELECT ${by} AS key, COUNT(*) AS count, AVG(total) AS avgTotal,
                AVG(CASE WHEN at >= $cur THEN total END) AS curAvg,
                AVG(CASE WHEN at >= $prev AND at < $cur THEN total END) AS prevAvg,
                AVG(CASE WHEN at < $cur THEN total END) AS earlierAvg
           FROM obs GROUP BY ${by} ORDER BY count DESC, avgTotal DESC`,
      )
      .all({ cur: curIso, prev: prevIso });
  }
}

export type GroupRow = { key: string; count: number; avgTotal: number; curAvg: number | null; prevAvg: number | null; earlierAvg: number | null };
