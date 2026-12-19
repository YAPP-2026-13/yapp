// market 도메인: 홈 시세 카드용 집계 (읽기 전용)
export type MarketStats = {
  /** 모집 중인 대타 수 */
  openCount: number;
  /** 모집 중 공고의 평균 총 보상 (기본 급여 + 추가 보상) */
  avgOfferTotal: number | null;
  /** 확정 거래의 평균 총 보상 */
  avgDealTotal: number | null;
  /** 카드 큰 숫자: 확정 평균이 있으면 그것, 없으면 모집 평균 */
  averageTotal: number | null;
  /** 지난 24시간 확정 평균 대비 그 전 24시간의 변화율(%). 비교할 게 없으면 null */
  changePercent: number | null;
  dealCount: number;
  /** 최근 7시간, 시간대별 확정 거래 평균 총 보상 (없으면 null) */
  hourly: { hour: string; avgTotal: number | null; count: number }[];
};
