// 근무자 API — S01B 근무 가능 인력 · S14 근무자 상세 · S05 근무 가능 시간 · RS1/RS2 이력서.
// 화면은 fetch를 직접 쓰지 않고 이 파일을 쓴다. 목 모드(?mock=1)면 mocks/ 값을 바로(동기로) 돌려준다.
import type { WorkerDetailView, WorkerListItem, WorkerSummaryView } from "../../backend/app/worker/worker.app-service.ts";
import type { Availability, Resume as ResumeRecord } from "../../backend/domain/member/member.schema.ts";
import { MY_RESUME, type Resume } from "../mocks/resume.ts";
import {
  AVAILABILITY_FORM,
  RESUME_BRIEF,
  WORKER_DETAIL,
  WORKERS,
  WORKERS_TOTAL,
  type AvailabilityForm,
  type WorkerDetail,
  type WorkerRow,
} from "../mocks/workers.ts";
import type { Character } from "../pages/_charAvatar.tsx";
import { won } from "./format.ts";
import { ApiError, del, get, put, qs } from "./http.ts";
import { isMock, mockOr } from "./mockMode.ts";
import type { Loadable } from "./query.ts";

const CHARS: Character[] = ["santa", "snowman", "reindeer", "elf", "gingerman", "penguin"];
const toChar = (c: string | null | undefined): Character => (CHARS.includes(c as Character) ? (c as Character) : "santa");
const notFound = (e: unknown) => e instanceof ApiError && e.status === 404;

function mo<T>(mock: T, real: () => Promise<T>): Loadable<T> {
  return isMock() ? mock : real();
}

/** 크리스마스 근무 날짜 (S05 타임라인 "12/25") */
export const XMAS = "2026-12-25";

// ───────── 서버 값 → 화면 글자 ─────────
const pad2 = (h: number) => String(h).padStart(2, "0");
const arrival = (m: number | null) => (m === null ? "어려움" : m >= 60 ? `${m / 60}시간` : `${m}분`);
const WORK_TYPE = { normal: "일반 근무", standby: "대기 근무", any: "모두 가능" } as const;
const payText = (a: Availability) => (a.payType === "hourly" ? `시급 ${won(a.minPay)}~` : `총 ${won(a.minPay)}~`);
const hoursText = (a: Availability) => (a.startHour <= 6 && a.endHour >= 22 ? "종일" : `${a.startHour}–${a.endHour}시`);

const toResume = (r: Omit<ResumeRecord, "userId" | "createdAt" | "updatedAt">): Resume => ({
  name: r.name,
  fields: r.fields,
  experiences: r.experiences.map(({ order: _o, ...e }) => e),
  documents: r.documents,
  intro: r.intro ?? "",
});

const toWorkerRow = (w: WorkerSummaryView): WorkerRow => {
  const a = w.availability;
  return {
    id: w.id,
    name: w.name,
    character: toChar(w.character),
    meta: [hoursText(a), [a.areas[0], a.distanceKm ? `${a.distanceKm}km` : ""].filter(Boolean).join(" ") || "지역 무관", a.fields[0] ?? "분야 무관"],
    pay: payText(a),
    note: a.arrivalMinutes !== null ? `${arrival(a.arrivalMinutes)} 안에 도착 가능` : WORK_TYPE[a.workType],
  };
};

/** S14: 목 화면 모양 + 이력서(경력 여러 건). 목 모드는 resume 없음 → 지금 화면 그대로 */
export type WorkerProfile = WorkerDetail & { resume: Resume | null };

const toWorkerProfile = (w: WorkerDetailView): WorkerProfile => {
  const a = w.availability;
  const r = w.resume;
  const hours = a.endHour - a.startHour;
  const badges: WorkerDetail["badges"] = [];
  // 노쇼 기록 (근무자 노쇼 신고로 쌓인다)
  if (w.noShowCount > 0) badges.push({ label: `노쇼 ${w.noShowCount}회`, tone: "red" });
  if (a.arrivalMinutes !== null) badges.push({ label: `${arrival(a.arrivalMinutes)} 안에 도착 가능`, tone: "red" });
  if (a.workType !== "normal") badges.push({ label: "대기 가능" });
  return {
    id: w.id,
    name: w.name,
    character: toChar(w.character),
    stats: [w.trust ? `신뢰도 ${w.trust}` : "신규", `완료 거래 ${w.stats.completedDeals}건`, `취소 ${w.stats.canceledDeals}건`],
    badges,
    dateLabel: a.date.slice(5).replace("-", "/").replace(/^0/, ""),
    range: [a.startHour, a.endHour],
    rangeMeta: [`${pad2(a.startHour)}:00 – ${pad2(a.endHour)}:00`, a.minHours ? `최소 ${a.minHours}시간` : "최소 시간 없음"],
    conditions: [
      { label: "활동 지역", values: [...a.areas, ...(a.distanceKm ? [`${a.distanceKm}km`] : [])] },
      { label: "근무 분야", values: [a.fields.join(", ") || "무관"] },
      { label: "경력", values: [r?.summary ?? "신규", ...(r?.documents.slice(0, 2) ?? [])] },
      { label: "희망 보상", values: [`${a.payType === "hourly" ? "시급" : "총"} ${won(a.minPay)}원 이상`] },
      { label: "근무 방식", values: [WORK_TYPE[a.workType]] },
      { label: "긴급 대응", values: [a.arrivalMinutes === null ? "어려움" : `부르면 ${arrival(a.arrivalMinutes)} 안에 도착`] },
    ].filter((c) => c.values.length),
    wantedTotal: a.minPay ? (a.payType === "hourly" ? a.minPay * Math.min(hours, 8) : a.minPay) : null,
    wantedText: a.payType === "hourly" ? `${Math.min(hours, 8)}시간` : "총 보상",
    resume: r ? toResume(r) : null,
  };
};

// ───────── S05 칩 글자 ↔ 서버 값 ─────────
const MIN_HOURS: Record<string, number | null> = { "1시간": 1, "2시간": 2, "4시간": 4, 상관없음: null };
const DIST: Record<string, number> = { "1km": 1, "3km": 3, "5km": 5, "10km": 10 };
const ARRIVE: Record<string, number | null> = { "15분": 15, "30분": 30, "1시간": 60, 어려움: null };
const WT: Record<string, "normal" | "standby" | "any"> = { "일반 근무": "normal", "대기 근무": "standby", "모두 가능": "any" };
const keyOf = <V,>(m: Record<string, V>, v: V, fallback: string) => Object.keys(m).find((k) => m[k] === v) ?? fallback;

const toAvailabilityForm = (a: Availability): AvailabilityForm => ({
  range: [a.startHour, a.endHour],
  minHours: keyOf(MIN_HOURS, a.minHours, "상관없음"),
  areas: a.areas,
  distance: keyOf(DIST, a.distanceKm ?? 3, "3km"),
  fields: a.fields,
  payType: a.payType === "hourly" ? "시급" : "총 보상",
  minPay: a.minPay ? won(a.minPay) : "",
  workType: keyOf(WT, a.workType, "모두 가능"),
  urgent: keyOf(ARRIVE, a.arrivalMinutes, "어려움"),
  isPublic: a.isPublic,
});

const resumeBrief = (r: ResumeRecord | null): string[] | null =>
  r ? [r.summary, r.documents.length ? `${r.documents[0]} 있음` : "보유 서류 없음"] : null;

const orNull = <T,>(p: Promise<T>) => p.catch((e) => (notFound(e) ? null : Promise.reject(e)));

// ───────── S01B 필터 칩 → 쿼리 ─────────
export type WorkerSort = "pay" | "rating" | "recent";
export type WorkerFilter = { region?: string; date?: string; startHour?: number; endHour?: number; field?: string; urgentOnly?: boolean; sort?: WorkerSort; page?: number; limit?: number };

/** S01B 칩 글자를 GET /workers 쿼리로 */
export const filterFromChips = (chips: string[]): WorkerFilter => {
  const f: WorkerFilter = {};
  for (const c of chips) {
    if (c.endsWith("km")) f.region = c.split(" ")[0];
    else if (c.includes("12/25")) {
      f.date = XMAS;
      if (c.includes("오후")) Object.assign(f, { startHour: 14, endHour: 18 });
      if (c.includes("오전")) Object.assign(f, { startHour: 9, endHour: 12 });
    } else if (c === "긴급 가능") f.urgentOnly = true;
    else f.field = c;
  }
  return f;
};

export const workersApi = {
  /** S01B: GET /workers?date&region&field&startHour&endHour&urgent&sort&page&limit → 목록 + 전체 수 */
  list: (f: WorkerFilter = {}) =>
    mo({ list: WORKERS, total: WORKERS_TOTAL }, async () => {
      const { urgentOnly, ...q } = f;
      const r = await get<{ workers: WorkerListItem[]; total: number }>(`/workers${qs({ ...q, urgent: urgentOnly ? 1 : undefined, limit: q.limit ?? 50 })}`);
      return { list: r.workers.map(toWorkerRow), total: r.total };
    }),

  /** S14: GET /workers/:id — 프로필·이력서(경력 여러 건)·가능 시간·거래 통계 */
  detail: (id: string) =>
    mo<WorkerProfile>({ ...WORKER_DETAIL, resume: null }, async () => toWorkerProfile((await get<{ worker: WorkerDetailView }>(`/workers/${id}`)).worker)),

  /** S05: 내 가능 시간 + 이력서 요약 (없으면 기본 폼 / null) */
  availability: () =>
    mo<{ form: AvailabilityForm; resume: string[] | null; date: string }>({ form: AVAILABILITY_FORM, resume: RESUME_BRIEF, date: XMAS }, async () => {
      const [a, r] = await Promise.all([
        orNull(get<{ availability: Availability }>("/availability/me").then((x) => x.availability)),
        orNull(get<{ resume: ResumeRecord }>("/resumes/me").then((x) => x.resume)),
      ]);
      return { form: a ? toAvailabilityForm(a) : AVAILABILITY_FORM, resume: resumeBrief(r), date: a?.date ?? XMAS };
    }),

  /** S05: PUT /availability/me */
  saveAvailability: (f: AvailabilityForm, date = XMAS) =>
    mockOr(null, () =>
      put("/availability/me", {
        date,
        startHour: f.range[0],
        endHour: f.range[1],
        minHours: MIN_HOURS[f.minHours] ?? null,
        areas: f.areas,
        distanceKm: DIST[f.distance] ?? null,
        fields: f.fields,
        payType: f.payType === "시급" ? "hourly" : "total",
        minPay: Number(f.minPay.replace(/[^0-9]/g, "")) || 0,
        workType: WT[f.workType] ?? "any",
        arrivalMinutes: ARRIVE[f.urgent] ?? null,
        isPublic: f.isPublic,
      }).then(() => null),
    ),

  /** RS1(수정)·RS2: GET /resumes/me (없으면 null) */
  myResume: () =>
    mo<Resume | null>(MY_RESUME, async () => {
      const r = await orNull(get<{ resume: ResumeRecord }>("/resumes/me").then((x) => x.resume));
      return r ? toResume(r) : null;
    }),

  /** RS1: PUT /resumes/me — 경력까지 통째로 바꾼다. 빈 경력 줄은 뺀다 */
  saveResume: (r: Resume) =>
    mockOr<Resume>(r, async () => {
      const saved = await put<{ resume: ResumeRecord }>("/resumes/me", {
        name: r.name.trim(),
        fields: r.fields,
        documents: r.documents,
        intro: r.intro.trim() || null,
        experiences: r.experiences
          .filter((e) => e.place.trim() && e.role.trim())
          .map((e) => ({ ...e, period: e.period.trim() || "-", duration: e.duration.trim() || "-", tasks: e.tasks.trim() })),
      });
      return toResume(saved.resume);
    }),

  /** RS2: DELETE /resumes/me */
  deleteResume: () => mockOr(null, () => del("/resumes/me").then(() => null)),
};
