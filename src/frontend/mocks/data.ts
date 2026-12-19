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
  },
];

/** 없는 id로 들어오면 Figma 예시(카페 소복)를 보여준다 */
export const findShift = (id?: string) => SHIFTS.find((s) => s.id === id) ?? SHIFTS[0]!;

/** 대타 상세(S03)·지원(S06)에만 쓰는 값. r1은 Figma 예시, r2·r3은 목록 값에 맞춰 채웠다 */
export type ShiftDetail = {
  address: string;
  remaining: string;
  auctionEnd: string;
  confirmBy: string;
  base: number;
  extra: number;
  /** 휴게를 뺀 근무 시간 */
  workHours: number;
  work: [label: string, value: string][];
};
const DETAILS: Record<string, ShiftDetail> = {
  r1: {
    address: "서울 성동구 성수이로 00",
    remaining: "3시간 12분",
    auctionEnd: "12/24 22:00",
    confirmBy: "12/25 08:00",
    base: 75_000,
    extra: 20_000,
    workHours: 7,
    work: [
      ["근무일", "12월 25일 (금)"],
      ["시간", "10:00 – 18:00"],
      ["휴게", "1시간"],
      ["업무", "음료 제조, 포스 계산"],
      ["필요한 경력", "카페 6개월 이상"],
      ["복장과 준비물", "검정 상의, 보건증"],
      ["유의사항", "오픈 30분 전 도착"],
    ],
  },
  r2: {
    address: "서울 광진구 능동로 00",
    remaining: "5시간 12분",
    auctionEnd: "12/25 00:00",
    confirmBy: "12/25 12:00",
    base: 52_000,
    extra: 35_000,
    workHours: 4.5,
    work: [
      ["근무일", "12월 25일 (금)"],
      ["시간", "17:00 – 22:00"],
      ["휴게", "30분"],
      ["업무", "주문, 서빙, 테이블 정리"],
      ["필요한 경력", "음식점 3개월 이상"],
      ["복장과 준비물", "검정 바지, 보건증"],
      ["유의사항", "근무 10분 전 도착"],
    ],
  },
  r3: {
    address: "서울 성동구 연무장길 00",
    remaining: "12시간 12분",
    auctionEnd: "12/25 07:00",
    confirmBy: "12/25 10:00",
    base: 80_000,
    extra: 10_000,
    workHours: 7,
    work: [
      ["근무일", "12월 25일 (금)"],
      ["시간", "12:00 – 20:00"],
      ["휴게", "1시간"],
      ["업무", "굿즈 판매, 포스 계산"],
      ["필요한 경력", "무관"],
      ["복장과 준비물", "편한 신발"],
      ["유의사항", "유니폼은 현장에서 지급"],
    ],
  },
};
export const findShiftDetail = (id?: string) => DETAILS[findShift(id).id]!;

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
