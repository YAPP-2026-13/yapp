// 지원자(S07·S08·S10·S11·S12·채팅)와 근무자(S01B·S14·S15) 목 데이터. id는 화면마다 같은 사람을 가리킨다.
// 김하린(a1)·정우진(w1)은 Figma 예시 값이고, 나머지 사람의 상세 값은 목록 값에 맞춰 채웠다.
import type { Offer } from "../ds/index.ts";
import type { Character } from "../pages/_charAvatar.tsx";

export const BASE_PAY = 75_000;

export type Applicant = {
  id: string;
  name: string;
  character: Character;
  career: string;
  trust: string;
  /** 목록 한 줄 (S07) */
  meta: string[];
  /** 사장님이 보는 한 줄 (S10). 추가 보상과 연락처는 넣지 않는다 */
  ownerMeta: string[];
  /** 희망 추가 보상 */
  extra: number;
  /** 지원·협상 상태 (S07) */
  notes: string[];
  stats: string[];
  badges: string[];
  profile: { label: string; values: string[] }[];
  offers: Offer[];
};

const firstOffers = (name: string, at: string, amount: number): Offer[] => [
  { from: "me", status: "expired", who: "나", at: "12/19 13:00", kind: "첫 추가 보상", amount: 20_000 },
  { from: "other", status: "pending", who: name, at, kind: "새 제안", amount, delta: `최초 조건과 +${(amount - 20_000).toLocaleString("ko-KR")}원 차이` },
];

export const APPLICANTS: Applicant[] = [
  {
    id: "a1",
    name: "김하린",
    character: "reindeer",
    career: "카페 2년",
    trust: "신뢰도 4.8",
    meta: ["카페 2년", "바리스타", "신뢰도 4.8"],
    ownerMeta: ["카페 2년", "바리스타 2급"],
    extra: 28_000,
    notes: ["보상 협상 중", "제안 4회", "내 응답 대기"],
    stats: ["신뢰도 4.8", "완료 거래 12건", "취소 0건"],
    badges: ["본인 인증", "보건증"],
    profile: [
      { label: "카페", values: ["2년", "블루밍커피 바리스타"] },
      { label: "자격", values: ["바리스타 2급"] },
      { label: "가능 업무", values: ["음료 제조, 포스, 오픈과 마감"] },
      { label: "가능 시간", values: ["12/25 08:00 – 20:00"] },
    ],
    offers: [
      { from: "me", status: "expired", who: "나", at: "12/19 14:00", kind: "첫 추가 보상", amount: 20_000 },
      { from: "other", status: "expired", who: "김하린", at: "14:02", kind: "새 제안", amount: 30_000, delta: "최초 조건과 +10,000원 차이", request: "마감 정리까지 맡을게요." },
      { from: "me", status: "expired", who: "나", at: "15:10", kind: "다시 제안", amount: 25_000, delta: "김하린 제안과 −5,000원 차이", request: "마감 청소까지 부탁드려요." },
      { from: "other", status: "pending", who: "김하린", at: "15:32", kind: "새 제안", amount: 28_000, delta: "내 제안과 +3,000원 차이", request: "오픈 준비도 같이 할게요." },
    ],
  },
  {
    id: "a2",
    name: "박도윤",
    character: "snowman",
    career: "음식점 1년",
    trust: "신뢰도 4.9",
    meta: ["음식점 1년", "신뢰도 4.9"],
    ownerMeta: ["음식점 1년", "보건증"],
    extra: 25_000,
    notes: ["12/19 14:10 지원"],
    stats: ["신뢰도 4.9", "완료 거래 9건", "취소 0건"],
    badges: ["본인 인증", "보건증"],
    profile: [
      { label: "음식점", values: ["1년", "홀 서빙"] },
      { label: "자격", values: ["보건증"] },
      { label: "가능 업무", values: ["주문, 서빙, 포스"] },
      { label: "가능 시간", values: ["12/25 09:00 – 19:00"] },
    ],
    offers: firstOffers("박도윤", "14:10", 25_000),
  },
  {
    id: "a3",
    name: "최서연",
    character: "penguin",
    career: "카페 3개월",
    trust: "신규",
    meta: ["카페 3개월", "신규"],
    ownerMeta: ["카페 3개월", "신규"],
    extra: 35_000,
    notes: ["12/19 16:05 지원"],
    stats: ["신규", "완료 거래 0건", "취소 0건"],
    badges: ["본인 인증"],
    profile: [
      { label: "카페", values: ["3개월", "음료 보조"] },
      { label: "자격", values: ["없음"] },
      { label: "가능 업무", values: ["음료 제조, 매장 정리"] },
      { label: "가능 시간", values: ["12/25 10:00 – 18:00"] },
    ],
    offers: firstOffers("최서연", "16:05", 35_000),
  },
  {
    id: "a4",
    name: "정우진",
    character: "elf",
    career: "판매 6개월",
    trust: "신뢰도 4.6",
    meta: ["판매 6개월", "신뢰도 4.6"],
    ownerMeta: ["판매 6개월"],
    extra: 22_000,
    notes: ["12/19 13:40 지원"],
    stats: ["신뢰도 4.6", "완료 거래 5건", "취소 0건"],
    badges: ["본인 인증"],
    profile: [
      { label: "판매", values: ["6개월", "매장 판매"] },
      { label: "자격", values: ["없음"] },
      { label: "가능 업무", values: ["포스 계산, 진열"] },
      { label: "가능 시간", values: ["12/25 10:00 – 20:00"] },
    ],
    offers: firstOffers("정우진", "13:40", 22_000),
  },
];

/** 없는 id로 들어오면 Figma 예시(김하린)를 보여준다 */
export const findApplicant = (id?: string) => APPLICANTS.find((a) => a.id === id) ?? APPLICANTS[0]!;

export type Worker = {
  id: string;
  name: string;
  character: Character;
  /** 목록 한 줄 (S01B) */
  meta: string[];
  pay: string;
  note: string;
  stats: string[];
  badges: { label: string; urgent?: boolean }[];
  range: [number, number];
  minHours: string;
  conditions: { label: string; values: string[] }[];
  /** 제안 화면(S15)의 희망 보상: 문구와, 총 보상과 비교할 금액 */
  wanted: { label: string; total: number; basis: string };
};

export const WORKERS: Worker[] = [
  {
    id: "w1",
    name: "정우진",
    character: "elf",
    meta: ["10–20시", "성수동 3km", "카페"],
    pay: "시급 13,000~",
    note: "30분 내 도착 가능",
    stats: ["신뢰도 4.7", "완료 거래 8건", "취소 0건"],
    badges: [{ label: "30분 내 도착 가능", urgent: true }, { label: "대기 가능" }],
    range: [10, 20],
    minHours: "최소 4시간",
    conditions: [
      { label: "활동 지역", values: ["성수동", "건대입구", "3km"] },
      { label: "근무 분야", values: ["카페, 판매"] },
      { label: "경력", values: ["카페 1년", "보건증"] },
      { label: "희망 보상", values: ["시급 13,000원 이상"] },
      { label: "근무 방식", values: ["일반 근무", "대기 모두 가능"] },
      { label: "긴급 대응", values: ["호출 후 30분 내 도착"] },
    ],
    wanted: { label: "희망 시급 13,000원 이상", total: 104_000, basis: "8시간" },
  },
  {
    id: "w2",
    name: "한유나",
    character: "santa",
    meta: ["12–18시", "건대 5km", "음식점"],
    pay: "총 90,000~",
    note: "대기 가능",
    stats: ["신뢰도 4.5", "완료 거래 6건", "취소 0건"],
    badges: [{ label: "대기 가능" }],
    range: [12, 18],
    minHours: "최소 4시간",
    conditions: [
      { label: "활동 지역", values: ["건대입구", "5km"] },
      { label: "근무 분야", values: ["음식점"] },
      { label: "경력", values: ["음식점 1년", "보건증"] },
      { label: "희망 보상", values: ["총 보상 90,000원 이상"] },
      { label: "근무 방식", values: ["대기 근무"] },
      { label: "긴급 대응", values: ["어려움"] },
    ],
    wanted: { label: "희망 총 보상 90,000원 이상", total: 90_000, basis: "총 보상" },
  },
  {
    id: "w3",
    name: "윤재희",
    character: "penguin",
    meta: ["종일", "성수동 1km", "행사"],
    pay: "시급 12,000~",
    note: "일반 근무",
    stats: ["신뢰도 4.8", "완료 거래 10건", "취소 0건"],
    badges: [{ label: "일반 근무" }],
    range: [6, 24],
    minHours: "최소 4시간",
    conditions: [
      { label: "활동 지역", values: ["성수동", "1km"] },
      { label: "근무 분야", values: ["행사"] },
      { label: "경력", values: ["행사 6개월"] },
      { label: "희망 보상", values: ["시급 12,000원 이상"] },
      { label: "근무 방식", values: ["일반 근무"] },
      { label: "긴급 대응", values: ["어려움"] },
    ],
    wanted: { label: "희망 시급 12,000원 이상", total: 96_000, basis: "8시간" },
  },
  {
    id: "w4",
    name: "오태민",
    character: "gingerman",
    meta: ["17–22시", "화양동 3km", "카페"],
    pay: "시급 14,000~",
    note: "15분 내 도착 가능",
    stats: ["신뢰도 4.9", "완료 거래 15건", "취소 0건"],
    badges: [{ label: "15분 내 도착 가능", urgent: true }],
    range: [17, 22],
    minHours: "최소 4시간",
    conditions: [
      { label: "활동 지역", values: ["화양동", "3km"] },
      { label: "근무 분야", values: ["카페"] },
      { label: "경력", values: ["카페 2년", "보건증"] },
      { label: "희망 보상", values: ["시급 14,000원 이상"] },
      { label: "근무 방식", values: ["일반 근무"] },
      { label: "긴급 대응", values: ["호출 후 15분 내 도착"] },
    ],
    wanted: { label: "희망 시급 14,000원 이상", total: 112_000, basis: "8시간" },
  },
];

export const findWorker = (id?: string) => WORKERS.find((w) => w.id === id) ?? WORKERS[0]!;
