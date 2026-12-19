// S03 대타 상세 · S06 대타 지원 화면 데이터 (Figma 예시 값). 실제 모드는 lib/api.ts 가 같은 모양으로 만든다.

export type ShiftDetail = {
  id: string;
  store: string;
  category: string;
  negotiable: boolean;
  deadline: string;
  address: string;
  distance: string;
  base: string;
  extra: string;
  total: string;
  applicants: string;
  remaining: string;
  auctionEnd: string;
  confirmBy: string;
  work: (readonly [string, string])[];
  /** 내 공고면 지원 대신 지원자 보기 */
  isMine: boolean;
  /** 이미 지원했으면 그 지원 ID */
  myBidId: string | null;
  biddingOpen: boolean;
  /** 가게 좌표 (지도). 없으면 null */
  lat?: number | null;
  lng?: number | null;
};

export const SHIFT_DETAIL: ShiftDetail = {
  id: "r1",
  store: "카페 소복 성수점",
  category: "카페",
  negotiable: true,
  deadline: "마감까지 3시간",
  address: "서울 성동구 성수이로 00",
  distance: "1.2km",
  base: "75,000원",
  extra: "+20,000원",
  total: "95,000원 (예상)",
  applicants: "4명",
  remaining: "3시간 12분",
  auctionEnd: "12/24 22:00",
  confirmBy: "12/25 08:00",
  work: [
    ["근무일", "12월 25일 (금)"],
    ["시간", "10:00 – 18:00"],
    ["휴게", "1시간"],
    ["업무", "음료 제조, 포스 계산"],
    ["필요한 경력", "카페 6개월 이상"],
    ["복장과 준비물", "검정 상의, 보건증"],
    ["유의사항", "오픈 30분 전 도착"],
  ],
  isMine: false,
  myBidId: null,
  biddingOpen: true,
  lat: 37.5436,
  lng: 127.0561,
};

export type ApplyShift = {
  id: string;
  store: string;
  category: string;
  time: string;
  breakTime: string;
  place: string;
  base: number;
  firstExtra: number;
  /** 휴게 제외 */
  workHours: number;
  negotiable: boolean;
};

export const APPLY_SHIFT: ApplyShift = {
  id: "r1",
  store: "카페 소복 성수점",
  category: "카페",
  time: "12/25 10:00 – 18:00",
  breakTime: "휴게 1시간",
  place: "성수동 1.2km",
  base: 75_000,
  firstExtra: 20_000,
  workHours: 7,
  negotiable: true,
};
