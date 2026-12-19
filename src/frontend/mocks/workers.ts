// S01-B 근무 가능 인력 · S14 근무자 상세 · S15 근무 제안 · S05 근무 가능 시간 화면 데이터 (Figma 예시 값)
import type { Character } from "../pages/_charAvatar.tsx";

export type WorkerRow = { id: string; name: string; character: Character; meta: string[]; pay: string; note: string };

export const WORKERS: WorkerRow[] = [
  { id: "w1", name: "정우진", character: "elf", meta: ["10–20시", "성수동 3km", "카페"], pay: "시급 13,000~", note: "30분 안에 도착 가능" },
  { id: "w2", name: "한유나", character: "santa", meta: ["12–18시", "건대 5km", "음식점"], pay: "총 90,000~", note: "대기 가능" },
  { id: "w3", name: "윤재희", character: "penguin", meta: ["종일", "성수동 1km", "행사"], pay: "시급 12,000~", note: "일반 근무" },
  { id: "w4", name: "오태민", character: "gingerman", meta: ["17–22시", "화양동 3km", "카페"], pay: "시급 14,000~", note: "15분 안에 도착 가능" },
];
export const WORKERS_TOTAL = 24;

export type WorkerDetail = {
  id: string;
  name: string;
  character: Character;
  stats: string[];
  badges: { label: string; tone?: "red" }[];
  dateLabel: string;
  range: [number, number];
  rangeMeta: string[];
  conditions: { label: string; values: string[] }[];
  /** S15: 희망 보상 비교용 (원). 없으면 비교 안 함 */
  wantedTotal: number | null;
  wantedText: string;
};

export const WORKER_DETAIL: WorkerDetail = {
  id: "w1",
  name: "정우진",
  character: "elf",
  stats: ["신뢰도 4.7", "완료 거래 8건", "취소 0건"],
  badges: [{ label: "노쇼 1회", tone: "red" }, { label: "30분 안에 도착 가능", tone: "red" }, { label: "대기 가능" }],
  dateLabel: "12/25",
  range: [10, 20],
  rangeMeta: ["10:00 – 20:00", "최소 4시간"],
  conditions: [
    { label: "활동 지역", values: ["성수동", "건대입구", "3km"] },
    { label: "근무 분야", values: ["카페, 판매"] },
    { label: "경력", values: ["카페 1년", "보건증"] },
    { label: "희망 보상", values: ["시급 13,000원 이상"] },
    { label: "근무 방식", values: ["일반 근무", "대기 모두 가능"] },
    { label: "긴급 대응", values: ["부르면 30분 안에 도착"] },
  ],
  wantedTotal: 104000,
  wantedText: "8시간",
};

/** S15: 내 대타 공고 (제안에 그대로 쓸 조건) */
export type MyShiftOption = { id: string; store: string; date: string; time: string; start: string; end: string; tasks: string; basePay: number };
export const MY_SHIFT_OPTION: MyShiftOption = {
  id: "r1",
  store: "카페 소복 성수점",
  date: "2026-12-25",
  time: "12/25 10:00 – 18:00",
  start: "10:00",
  end: "18:00",
  tasks: "음료 제조, 포스",
  basePay: 75000,
};

/** S05 폼 값 (화면 칩 글자 그대로) */
export type AvailabilityForm = {
  range: [number, number];
  minHours: string;
  areas: string[];
  distance: string;
  fields: string[];
  payType: string;
  minPay: string;
  workType: string;
  urgent: string;
  isPublic: boolean;
};

export const AVAILABILITY_FORM: AvailabilityForm = {
  range: [10, 18],
  minHours: "4시간",
  areas: [],
  distance: "3km",
  fields: ["카페", "판매"],
  payType: "시급",
  minPay: "",
  workType: "모두 가능",
  urgent: "30분",
  isPublic: true,
};

/** S05 위쪽 "등록한 이력서" 요약 */
export const RESUME_BRIEF: string[] | null = ["카페 바리스타 2년", "보건증 있음"];
