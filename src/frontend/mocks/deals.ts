// S11 최종 선택 · S12 거래 확정 · A06 최종 확인 · A07-a 낙찰 · S13 내 거래 화면 데이터 (Figma 예시 값)

/** S11 한 줄. avatar = 캐릭터 시트 안 위치(%) */
export type SelectPerson = { id: string; name: string; meta: string[]; extra: number; avatar: [number, number] };
export type SelectView = { shiftId: string; basePay: number; approved: SelectPerson[]; notApproved: SelectPerson[] };

export const SELECT_VIEW: SelectView = {
  shiftId: "r1",
  basePay: 75_000,
  approved: [
    { id: "a1", name: "김하린", meta: ["카페 2년", "신뢰도 4.8"], extra: 28_000, avatar: [-203.65, -10.78] },
    { id: "a2", name: "박도윤", meta: ["음식점 1년", "신뢰도 4.9"], extra: 25_000, avatar: [-111.85, -7.54] },
  ],
  notApproved: [
    { id: "a3", name: "최서연", meta: ["카페 3개월"], extra: 35_000, avatar: [-206.89, -110.12] },
    { id: "a4", name: "정우진", meta: ["판매 6개월"], extra: 22_000, avatar: [-21.49, -110.15] },
  ],
};

/** S12 · A06 · A07-a 가 같이 쓰는 거래 요약 */
export type DealSummary = {
  dealId: string;
  shiftId: string | null;
  status: "pending" | "confirmed" | "canceled" | "expired";
  store: string;
  region: string;
  time: string;
  breakTime: string;
  tasks: string;
  worker: string;
  requester: string;
  /** 상대방 이름 (채팅 버튼) */
  partner: string;
  base: number;
  extra: number;
  total: number;
  workHours: number;
  approvedAt: string;
  selectedAt: string;
  workerAgreedAt: string | null;
  requesterAgreedAt: string | null;
  confirmBy: string;
  chatRoomId: string | null;
  /** 이 거래에서 내 자리 (A07-a 버튼) */
  myRole: "requester" | "worker";
  /** 노쇼 보증금: 기본 급여의 절반(100원 단위 버림). 요청자가 확정할 때 추가 보상과 같이 예치 */
  deposit: number;
  depositStatus: "none" | "held" | "refunded" | "forfeited";
  /** 확정 거래의 결과 (근무 완료·노쇼) */
  outcome: "completed" | "no_show" | null;
  /** 결과·취소 시각 (예: "12/25 18:10") */
  settledAt: string | null;
};

export const DEAL_SUMMARY: DealSummary = {
  dealId: "d1",
  shiftId: "r1",
  status: "pending",
  store: "카페 소복 성수점",
  region: "성수동",
  time: "12/25 10:00 – 18:00",
  breakTime: "1시간",
  tasks: "음료 제조, 포스 계산",
  worker: "김하린",
  requester: "이지민",
  partner: "김하린",
  base: 75_000,
  extra: 28_000,
  total: 103_000,
  workHours: 7,
  approvedAt: "12/24 15:10",
  selectedAt: "12/24 16:02",
  workerAgreedAt: "12/24 16:20",
  requesterAgreedAt: null,
  confirmBy: "12/25 08:00",
  chatRoomId: "r1",
  myRole: "requester",
  deposit: 37_500,
  depositStatus: "none",
  outcome: null,
  settledAt: null,
};

/** A07-a: 양쪽이 동의해 확정된 거래 (보증금 예치 중) */
export const DEAL_SUMMARY_WON: DealSummary = { ...DEAL_SUMMARY, status: "confirmed", requesterAgreedAt: "12/24 16:25", depositStatus: "held", chatRoomId: "c1" };

/** S13 카드 */
export const DEAL_TABS = ["내 대타 요청", "내 지원 내역", "받은 제안", "확정 근무"] as const;
/** 목 모드는 Figma 그대로 DEAL_TABS 4개. 실제 모드 요청자는 "보낸 제안", 근무자는 "받은 제안"을 본다 (S13 ROLE_TABS) */
export type DealTab = (typeof DEAL_TABS)[number] | "보낸 제안";
export type StatusIcon = "group" | "coin" | "handCoin" | "moneySafe" | "clockAlarm" | "calendar" | "crossCircle";

export type DealCardData = {
  id: string;
  tab: DealTab;
  store: string;
  badge: string;
  cancelled?: boolean;
  time: string;
  info?: { icon: StatusIcon; items: string[] };
  step: number; // 0~4
  progressLabel: string;
  status: { icon: StatusIcon; strong: string; text?: string };
  action?: { label: string; to?: string };
  /** 직접 제안 카드: respond = 받은 제안 수락·거절, cancel = 보낸 제안 취소 */
  offerId?: string;
  offerAction?: "respond" | "cancel";
  /** 내가 할 일이 남은 거래 → 하단 탭 "내 거래"에 빨간 점 */
  needsMe?: boolean;
};

export const DEAL_CARDS: DealCardData[] = [
  {
    id: "d1",
    tab: "내 대타 요청",
    store: "카페 소복 성수점",
    badge: "합의와 예치",
    time: "12/25 10:00 – 18:00",
    info: { icon: "group", items: ["지원자 4명", "승인 2명"] },
    step: 3,
    progressLabel: "3/4 단계",
    status: { icon: "moneySafe", strong: "김하린 님을 선택했어요", text: "조건 합의와 예치가 남았어요" },
    action: { label: "예치하고 확정하기", to: "/shifts/r1/confirm" },
    needsMe: true,
  },
  {
    id: "d2",
    tab: "내 지원 내역",
    store: "파스타공방 건대점 (지원)",
    badge: "승인 대기",
    time: "12/25 17:00 – 22:00",
    info: { icon: "handCoin", items: ["내 제안 +40,000"] },
    step: 1,
    progressLabel: "1/4 단계",
    status: { icon: "clockAlarm", strong: "사장님 승인을 기다리고 있어요" },
  },
  {
    id: "d3",
    tab: "확정 근무",
    store: "윈터마켓 팝업스토어 (확정 근무)",
    badge: "확정",
    time: "12/25 12:00 – 20:00",
    info: { icon: "coin", items: ["총 보상 90,000원", "노쇼 보증금 35,000원 예치 중"] },
    step: 4,
    progressLabel: "4/4 단계",
    status: { icon: "clockAlarm", strong: "근무 시작까지 D-6", text: "근무를 마치면 완료를 확인해 주세요" },
    action: { label: "근무 정보 보기", to: "/result/won" },
  },
  {
    id: "d4",
    tab: "내 대타 요청",
    store: "하루오븐 베이커리",
    badge: "취소됨",
    cancelled: true,
    time: "12/25 08:00 – 12:00",
    step: 0,
    progressLabel: "취소",
    status: { icon: "crossCircle", strong: "확정 후 요청자 취소", text: "노쇼 보증금 22,500원은 근무자에게 갔어요" },
  },
];

/** S13 최근 알림 */
export type RecentNoti = { id: string; when: string; text: string; to?: string };
export const RECENT_NOTIS: RecentNoti[] = [
  { id: "1", when: "방금", text: "최종 선택됐어요. 조건을 확인해 주세요.", to: "/bids/b1/final" },
  { id: "2", when: "10분 전", text: "사장님이 승인했어요" },
  { id: "3", when: "32분 전", text: "새 보상 제안이 왔어요.", to: "/bids/b1/negotiate" },
  { id: "4", when: "1시간 전", text: "새 지원자가 있어요." },
];

/** A06: 근무자가 아직 동의하기 전 */
export const DEAL_SUMMARY_BEFORE_AGREE: DealSummary = { ...DEAL_SUMMARY, workerAgreedAt: null };
