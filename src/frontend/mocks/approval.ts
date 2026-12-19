// S09 승인 링크 공유 · S10 사업주 승인 화면 데이터 (Figma 예시 값)
import type { Character } from "../pages/_charAvatar.tsx";

export type ShareView = { shiftId: string; link: string; url: string; applicantCount: number; pendingCount: number; validUntil: string };

export const SHARE_VIEW: ShareView = {
  shiftId: "r1",
  link: "yapp.daeheekim.dev/approve/own-r1",
  url: "https://yapp.daeheekim.dev/approve/own-r1",
  applicantCount: 4,
  pendingCount: 3,
  validUntil: "12/24 22:00",
};

export type OwnerApplicant = { id: string; name: string; character: Character; meta: string[]; approval: "pending" | "approved" | "rejected" };
export type OwnerApprovalView = {
  shiftId: string;
  requesterName: string;
  store: string;
  time: string;
  tasks: string;
  base: string;
  applicants: OwnerApplicant[];
};

export const OWNER_VIEW: OwnerApprovalView = {
  shiftId: "r1",
  requesterName: "이지민",
  store: "카페 소복 성수점",
  time: "12/25 10:00 – 18:00",
  tasks: "음료 제조, 포스 계산",
  base: "75,000원",
  applicants: [
    { id: "a1", name: "김하린", character: "reindeer", meta: ["카페 2년", "바리스타 2급"], approval: "pending" },
    { id: "a2", name: "박도윤", character: "snowman", meta: ["음식점 1년", "보건증"], approval: "pending" },
    { id: "a3", name: "최서연", character: "penguin", meta: ["카페 3개월", "신규"], approval: "pending" },
    { id: "a4", name: "정우진", character: "elf", meta: ["판매 6개월"], approval: "pending" },
  ],
};

/** 목 화면 처음 체크 상태 */
export const OWNER_DEFAULT_CHECKED = ["a1", "a2"];
