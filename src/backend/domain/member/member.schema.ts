// member 도메인: 회원·세션·이력서·근무 가능 시간. 입력 스키마(zod)와 타입.
import { z } from "zod";
import { zDate } from "../../common/validation.ts";

export type Role = "requester" | "worker";
export const CHARACTERS = ["santa", "snowman", "reindeer", "elf", "gingerman", "penguin"] as const;

// ── 회원 ──
const zPhone = z.string().trim().regex(/^0\d{1,2}-?\d{3,4}-?\d{4}$/, "전화번호를 010-0000-0000 형식으로 입력해 주세요");

export const signupSchema = z.object({
  loginId: z.string().trim().min(3, "아이디는 3자 이상으로 정해 주세요").max(30).regex(/^[a-zA-Z0-9_.-]+$/, "아이디는 영문·숫자·_.- 만 쓸 수 있어요"),
  password: z.string().min(6, "비밀번호는 6자 이상으로 정해 주세요").max(100),
  name: z.string().trim().min(1, "이름을 입력해 주세요").max(30),
  age: z.number().int().min(14).max(100),
  birthDate: z.string().transform((s) => s.replaceAll(".", "-")).pipe(zDate),
  phone: zPhone,
  role: z.enum(["requester", "worker"]),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({ loginId: z.string().trim().min(1), password: z.string().min(1) });
export type LoginInput = z.infer<typeof loginSchema>;

export const updateMeSchema = z.object({
  name: z.string().trim().min(1).max(30).optional(),
  phone: zPhone.optional(),
  character: z.enum(CHARACTERS).optional(),
});
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** 마이 화면 역할 전환: 대타 구하기(requester) ⇄ 대타 하기(worker) */
export const switchRoleSchema = z.object({ role: z.enum(["requester", "worker"]) });
export type SwitchRoleInput = z.infer<typeof switchRoleSchema>;

/** 응답용 회원 (비밀번호 해시 없음) */
export type User = {
  id: string;
  loginId: string;
  name: string;
  age: number;
  birthDate: string;
  phone: string;
  role: Role;
  character: string;
  trust: number | null;
  /** 근무자 노쇼 횟수 */
  noShowCount: number;
  createdAt: string;
};

/** 다른 도메인 화면에 붙이는 짧은 프로필 (이력서 요약 포함) */
export type Profile = {
  id: string;
  name: string;
  role: Role;
  character: string;
  trust: number | null;
  noShowCount: number;
  resume: Omit<Resume, "userId" | "createdAt" | "updatedAt"> | null;
};

// ── 이력서 (RS1·RS2·MY) ──
export const experienceSchema = z.object({
  place: z.string().trim().min(1, "매장 이름을 입력해 주세요").max(50),
  role: z.string().trim().min(1, "역할을 입력해 주세요").max(30),
  field: z.string().trim().min(1, "분야를 입력해 주세요").max(20),
  period: z.string().trim().min(1, "기간을 입력해 주세요").max(40), // "2023.03 – 2025.02"
  duration: z.string().trim().min(1).max(20), // "2년"
  tasks: z.string().trim().max(300).default(""),
});
export type ExperienceInput = z.infer<typeof experienceSchema>;

/** PUT: 경력까지 통째로 바꾼다 (배열 순서 = 보여 줄 순서) */
export const upsertResumeSchema = z.object({
  name: z.string().trim().min(1, "이름을 입력해 주세요").max(30),
  fields: z.array(z.string().trim().min(1).max(20)).max(10).default([]),
  experiences: z.array(experienceSchema).max(30).default([]),
  documents: z.array(z.string().trim().min(1).max(30)).max(20).default([]),
  intro: z.string().trim().max(100).nullish(),
});
export type UpsertResumeInput = z.infer<typeof upsertResumeSchema>;

export type Experience = ExperienceInput & { order: number };

export type Resume = {
  userId: string;
  name: string;
  fields: string[];
  experiences: Experience[];
  documents: string[];
  intro: string | null;
  /** 카드용 한 줄 요약: "카페 바리스타 2년 외 2건" */
  summary: string;
  createdAt: string;
  updatedAt: string;
};

/** 카드 요약 (프론트 mocks/resume.ts 의 summarize 와 같은 규칙) */
export const summarizeResume = (experiences: Experience[]): string => {
  const [first, ...rest] = experiences;
  if (!first) return "아직 경력이 없어요";
  return `${first.field} ${first.role} ${first.duration}${rest.length ? ` 외 ${rest.length}건` : ""}`;
};

// ── 근무 가능 시간 (S05) ──
export const upsertAvailabilitySchema = z
  .object({
    date: zDate,
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(1).max(24),
    minHours: z.number().int().min(1).max(24).nullish(), // null = 상관없음
    areas: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
    distanceKm: z.number().int().min(0).max(100).nullish(),
    fields: z.array(z.string().trim().min(1).max(20)).max(10).default([]),
    payType: z.enum(["hourly", "total"]),
    minPay: z.number().int().min(0).max(10_000_000).default(0),
    workType: z.enum(["normal", "standby", "any"]).default("any"),
    arrivalMinutes: z.number().int().min(0).max(240).nullish(), // null = 어려움
    isPublic: z.boolean().default(true),
  })
  .refine((v) => v.endHour > v.startHour, { message: "끝나는 시간이 시작 시간보다 늦어야 해요", path: ["endHour"] });
export type UpsertAvailabilityInput = z.infer<typeof upsertAvailabilitySchema>;

export const listWorkersQuery = z.object({
  date: zDate.optional(),
  region: z.string().trim().optional(),
  field: z.string().trim().optional(),
  startHour: z.coerce.number().int().min(0).max(23).optional(),
  endHour: z.coerce.number().int().min(1).max(24).optional(),
  /** 긴급 대응 가능(호출 후 도착 시간이 있는 사람)만 */
  urgent: z.enum(["1", "true", "0", "false"]).optional().transform((v) => v === "1" || v === "true"),
  /** pay = 희망 시급 낮은 순, rating = 신뢰도·완료 거래 많은 순, recent = 최근 업데이트 순 */
  sort: z.enum(["pay", "rating", "recent"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListWorkersQuery = z.infer<typeof listWorkersQuery>;

export type Availability = {
  userId: string;
  date: string;
  startHour: number;
  endHour: number;
  minHours: number | null;
  areas: string[];
  distanceKm: number | null;
  fields: string[];
  payType: "hourly" | "total";
  minPay: number;
  workType: "normal" | "standby" | "any";
  arrivalMinutes: number | null;
  isPublic: boolean;
  updatedAt: string;
};
