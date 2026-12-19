// 화면 확인용 가짜 데이터 (Figma 예시 값 그대로). API 붙이면 교체한다.
import type { Shift } from "../ds/index.ts";

export const SHIFTS: Shift[] = [
  {
    id: "r1",
    category: "카페",
    negotiable: true,
    deadline: "마감까지 3시간",
    store: "카페 소복 성수점",
    time: "12/25 10:00 – 18:00",
    breakTime: "휴게 1시간",
    location: "성수동",
    distance: "1.2km",
    base: "75,000",
    extra: "+20,000",
    total: "95,000원",
    applicants: "지원자 4명",
    bidInfo: ["비공개 입찰", "협상 가능"],
    lat: 37.5436,
    lng: 127.0561,
  },
  {
    id: "r2",
    category: "음식점",
    negotiable: true,
    deadline: "마감까지 5시간",
    store: "파스타공방 건대점",
    time: "12/25 17:00 – 22:00",
    breakTime: "휴게 30분",
    location: "화양동",
    distance: "2.4km",
    base: "52,000",
    extra: "+35,000",
    total: "87,000원",
    applicants: "지원자 2명",
    bidInfo: ["비공개 입찰", "협상 가능"],
    lat: 37.541,
    lng: 127.0703,
  },
  {
    id: "r3",
    category: "판매",
    negotiable: true,
    deadline: "마감까지 12시간",
    store: "윈터마켓 팝업스토어",
    time: "12/25 12:00 – 20:00",
    breakTime: "휴게 1시간",
    location: "성수동",
    distance: "0.8km",
    base: "80,000",
    extra: "+10,000",
    total: "90,000원",
    applicants: "지원자 7명",
    bidInfo: ["비공개 입찰"],
    lat: 37.5427,
    lng: 127.0525,
  },
];

export const MARKET = {
  average: "98,000원",
  change: "12%",
  avgOffer: "90,000",
  avgDeal: "98,000",
  open: "128건",
  // 캔들: 몸통 높이(h)와 아래 여백(low). Figma 값 그대로
  candles: [
    { label: "15시", h: 24, low: 0 },
    { label: "16시", h: 27, low: 6 },
    { label: "17시", h: 18, low: 12 },
    { label: "18시", h: 24, low: 18 },
    { label: "19시", h: 24, low: 27 },
    { label: "20시", h: 18, low: 30 },
    { label: "21시", h: 24, low: 39 },
  ],
  now: { value: "98", h: 24, low: 48 },
};

export type MarketView = typeof MARKET;

/** M01 표 (서버에 분야·지역별 집계가 아직 없어서 목 데이터만 쓴다) */
export const MARKET_TABLES = [
  { title: "분야별 평균 총보상", rows: [["카페", "95,000원", "▲ 8%"], ["음식점", "87,000원", "▲ 15%"], ["판매", "90,000원", "▲ 5%"], ["물류", "110,000원", "▲ 21%"]] },
  { title: "지역별 평균 총보상", rows: [["성수동", "98,000원", "▲ 12%"], ["건대입구", "92,000원", "▲ 6%"], ["홍대입구", "101,000원", "▲ 18%"]] },
];

/** S01L 목록 (목: 4번째는 r1 복사본) */
export const SHIFTS_ALL = [...SHIFTS, { ...SHIFTS[0]!, id: "r1" }];
export const SHIFTS_TOTAL = 128;

/** 마이 (요청자): 내가 올린 대타 */
export type MyShiftRow = { id: string; store: string; time: string; status: string; applicants: string };
export const MY_SHIFTS: MyShiftRow[] = [
  { id: "r1", store: "카페 소복 성수점", time: "12/25 10:00–18:00", status: "모집 중", applicants: "지원자 4명" },
];

/** A07-b·c·d 결과 화면 */
export type ResultView = { store: string; time: string; firstExtra: string; applicants: string; closedAt: string; lastOffer: string };
export const RESULT_VIEW: ResultView = {
  store: "카페 소복 성수점",
  time: "12/25 10:00 – 18:00",
  firstExtra: "+20,000원",
  applicants: "0명",
  closedAt: "12/24 22:00",
  lastOffer: "+35,000원",
};
