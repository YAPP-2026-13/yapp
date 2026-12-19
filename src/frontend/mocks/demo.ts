// 시연 중에 한 일(승인·선택·지원·제안)을 기억해 다음 화면에 이어 보여준다.
// 메모리에만 두므로 새로고침하면 Figma 예시 값으로 돌아간다. API 붙이면 서버 응답으로 교체.
import calendarGreen from "../assets/icons/calendar-green.svg";
import groupIcon from "../assets/icons/group.svg";
import coinIcon from "../assets/icons/coin.svg";
import handCoin from "../assets/icons/hand-coin.svg";
import moneySafe from "../assets/icons/money-safe.svg";
import clockAlarm from "../assets/icons/clock-alarm.svg";
import calendarIcon from "../assets/icons/calendar.svg";
import crossCircle from "../assets/icons/cross-circle.svg";
import { APPLICANTS, BASE_PAY, findApplicant, type Worker } from "./people.ts";
import { findShift } from "./data.ts";

const won = (n: number) => n.toLocaleString("ko-KR");

/* ── 승인 · 선택 ─────────────────────────────────── */

let approved: string[] | null = null; // 사장님이 아직 답하지 않았으면 null
let selected: string | null = null;
let confirmed: string | null = null;

/** 사장님 응답. 전체 거절이면 빈 배열 */
export const answerApproval = (ids: string[]) => {
  approved = ids;
};
/** 응답 전에는 화면마다 Figma 예시(sample)를 쓴다 */
export const approvedIds = (sample: string[]) => approved ?? sample;
export const selectApplicant = (id: string) => {
  selected = id;
};
export const selectedApplicant = () => findApplicant(selected ?? undefined);
/** 예치까지 끝난 근무자 (낙찰 결과·채팅) */
export const confirmedApplicant = () => findApplicant(confirmed ?? undefined);

/* ── 내 거래 (S13) ───────────────────────────────── */

export const DEAL_TABS = ["내 대타 요청", "내 지원 내역", "받은 제안", "확정 근무"] as const;
export type DealTab = (typeof DEAL_TABS)[number];

export type Deal = {
  id: string;
  tab: DealTab;
  store: string;
  badge: string;
  cancelled?: boolean;
  time: string;
  timeIcon?: string; // 없으면 빨간 달력
  info?: { icon: string; items: string[] };
  step: number; // 0~4
  progressLabel: string;
  status: { icon: string; strong: string; text?: string };
  action?: { label: string; to: string; search?: Record<string, string> };
};

const myRequest = (): Deal => {
  const who = selectedApplicant();
  return {
    id: "own-r1",
    tab: "내 대타 요청",
    store: "카페 소복 성수점",
    badge: "합의와 예치",
    time: "12/25 10:00 – 18:00",
    info: { icon: groupIcon, items: [`지원자 ${APPLICANTS.length}명`, `승인 ${approvedIds(["a1", "a2"]).length}명`] },
    step: 3,
    progressLabel: "3/4 단계",
    status: { icon: moneySafe, strong: `${who.name}님 선택`, text: "조건 합의와 예치가 남았어요" },
    action: { label: "예치하고 확정하기", to: "/shifts/r1/confirm" },
  };
};

const SAMPLE: Deal[] = [
  {
    id: "apply-r2",
    tab: "내 지원 내역",
    store: "파스타공방 건대점 (지원)",
    badge: "승인 대기",
    time: "12/25 17:00 – 22:00",
    timeIcon: calendarGreen,
    info: { icon: handCoin, items: ["내 제안 +40,000"] },
    step: 1,
    progressLabel: "1/4 단계",
    status: { icon: clockAlarm, strong: "사장님 승인을 기다리고 있어요" },
  },
  {
    id: "work-r3",
    tab: "확정 근무",
    store: "윈터마켓 팝업스토어 (확정 근무)",
    badge: "확정",
    time: "12/25 12:00 – 20:00",
    info: { icon: coinIcon, items: ["총 보상 90,000원"] },
    step: 4,
    progressLabel: "4/4 단계",
    status: { icon: calendarIcon, strong: "근무 시작까지 D-6", text: "1시간 전에 알려드려요" },
    action: { label: "근무 정보 보기", to: "/result/won", search: { work: "r3" } },
  },
  {
    id: "own-bakery",
    tab: "내 대타 요청",
    store: "하루오븐 베이커리",
    badge: "취소됨",
    cancelled: true,
    time: "12/25 08:00 – 12:00",
    step: 0,
    progressLabel: "취소",
    status: { icon: crossCircle, strong: "요청자 취소", text: "예치금 환불 완료" },
  },
];

let saved: Deal[] = []; // 최근에 한 일이 앞
/** 방금 한 일을 맨 위에, 같은 거래의 예시 값은 빼고 보여준다 */
export const myDeals = (): Deal[] => {
  const ids = new Set(saved.map((d) => d.id));
  return [...saved, ...[myRequest(), ...SAMPLE].filter((d) => !ids.has(d.id))];
};

/** 내 거래로 넘어가서 한 번 보여줄 완료 안내 */
export type Arrival = { tab: DealTab; text: string };
let arrival: Arrival | null = null;
export const peekArrival = () => arrival;
export const clearArrival = () => {
  arrival = null;
};

const save = (deal: Deal, text: string) => {
  saved = [deal, ...saved.filter((d) => d.id !== deal.id)];
  arrival = { tab: deal.tab, text };
};

const application = (shiftId: string) => {
  const shift = findShift(shiftId);
  return { id: `apply-${shift.id}`, tab: "내 지원 내역" as const, store: `${shift.store} (지원)`, time: shift.time, timeIcon: calendarGreen };
};

/** 지원 (S03 · S06) */
export const applyTo = (shiftId: string, extra: number) =>
  save(
    {
      ...application(shiftId),
      badge: "승인 대기",
      info: { icon: handCoin, items: [`내 제안 +${won(extra)}`] },
      step: 1,
      progressLabel: "1/4 단계",
      status: { icon: clockAlarm, strong: "사장님 승인을 기다리고 있어요" },
    },
    "지원했어요. 사장님이 승인하면 알려드릴게요.",
  );

/** 보상 제안 수락 (A05) */
export const acceptOffer = (shiftId: string, extra: number) =>
  save(
    {
      ...application(shiftId),
      badge: "승인 대기",
      info: { icon: handCoin, items: [`합의한 추가 보상 +${won(extra)}`] },
      step: 1,
      progressLabel: "1/4 단계",
      status: { icon: clockAlarm, strong: "사장님 승인을 기다리고 있어요" },
    },
    "제안을 수락했어요. 사장님 승인을 기다려요.",
  );

/** 최종 조건 동의 (A06). 요청자가 예치해야 확정된다 */
export const agreeFinal = (shiftId: string, extra: number) =>
  save(
    {
      ...application(shiftId),
      badge: "예치 대기",
      info: { icon: handCoin, items: [`합의한 추가 보상 +${won(extra)}`] },
      step: 3,
      progressLabel: "3/4 단계",
      status: { icon: moneySafe, strong: "요청자의 예치를 기다리고 있어요" },
    },
    "동의했어요. 요청자가 예치하면 근무가 확정돼요.",
  );

/** 거절 · 철회 (A05 · A06) */
export const endApplication = (shiftId: string, how: "reject" | "withdraw") => {
  const rejected = how === "reject";
  save(
    {
      ...application(shiftId),
      badge: rejected ? "거절함" : "철회함",
      cancelled: true,
      timeIcon: undefined,
      step: 0,
      progressLabel: "종료",
      status: { icon: crossCircle, strong: rejected ? "내가 제안을 거절했어요" : "내가 지원을 철회했어요" },
    },
    rejected ? "제안을 거절했어요." : "지원을 철회했어요.",
  );
};

/** 직접 제안 (S15) */
export const offerTo = (worker: Worker, { mine, time, extra }: { mine: boolean; time: string; extra: number }) =>
  save(
    {
      id: `offer-${worker.id}`,
      tab: "내 대타 요청",
      store: `${mine ? "카페 소복 성수점" : "새 근무"} (직접 제안)`,
      badge: "응답 대기",
      time,
      info: { icon: groupIcon, items: [`${worker.name}님`, `추가 보상 +${won(extra)}`] },
      step: 0,
      progressLabel: "수락 전",
      status: { icon: clockAlarm, strong: `${worker.name}님의 응답을 기다리고 있어요` },
    },
    `${worker.name}님에게 제안을 보냈어요.`,
  );

/** 예치 완료 (S12) — 결과 화면(A07a)이 따로 있어 완료 안내는 남기지 않는다 */
export const depositForSelected = () => {
  const who = selectedApplicant();
  confirmed = who.id;
  save(
    {
      ...myRequest(),
      badge: "확정",
      info: { icon: coinIcon, items: [`총 보상 ${won(BASE_PAY + who.extra)}원`] },
      step: 4,
      progressLabel: "4/4 단계",
      status: { icon: calendarIcon, strong: `${who.name}님 근무 확정`, text: "예치를 마쳤어요" },
      action: { label: "근무 정보 보기", to: "/result/won" },
    },
    "",
  );
  arrival = null;
};
