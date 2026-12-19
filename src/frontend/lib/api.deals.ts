// 거래 결과 화면(A07c 등)용 API. 나머지 거래 API(S12·A06·S13·A07a)는 lib/api.ts 의 api.* 를 쓴다.
// 규칙은 같다: 화면은 fetch를 직접 쓰지 않고, 목 모드면 mocks 값을 돌려준다.
import type { DealView } from "../../backend/app/shared/views.ts";
import { get, qs } from "./http.ts";
import { isMock } from "./mockMode.ts";
import type { Loadable } from "./query.ts";

/** 목 모드면 값을 바로(동기로) 돌려줘 첫 렌더부터 그려지게 한다 (mockOr 의 동기판) */
const mo = <T,>(mock: T, real: () => Promise<T>): Loadable<T> => (isMock() ? mock : real());

export type ResultStep = { label: string; meta?: string[]; state: "done" | "pending" };
export type ExpiredView = { dealId: string | null; store: string | null; steps: ResultStep[] };

/** A07c Figma 예시 */
export const EXPIRED_VIEW: ExpiredView = {
  dealId: null,
  store: null,
  steps: [
    { label: "사장님 승인", meta: ["12/24 15:10"], state: "done" },
    { label: "대타 선택", meta: ["12/24 16:02"], state: "done" },
    { label: "근무 시간 확인", state: "done" },
    { label: "지원자 동의", meta: ["응답 없음"], state: "pending" },
    { label: "추가 보상 예치", meta: ["진행하지 않았어요", "돈은 나가지 않았어요"], state: "pending" },
  ],
};

const mdhm = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const toExpiredView = (d: DealView): ExpiredView => ({
  dealId: d.id,
  store: d.storeName,
  steps: [
    { label: "사장님 승인", meta: d.source === "auction" ? [d.approvedAt ? mdhm(d.approvedAt) : "승인 완료"] : ["직접 제안"], state: "done" },
    { label: "대타 선택", meta: [mdhm(d.createdAt)], state: "done" },
    { label: "근무 시간 확인", state: "done" },
    { label: "지원자 동의", meta: [d.workerAgreedAt ? mdhm(d.workerAgreedAt) : "응답 없음"], state: d.workerAgreedAt ? "done" : "pending" },
    {
      label: "추가 보상 예치",
      meta: d.requesterAgreedAt ? [mdhm(d.requesterAgreedAt)] : ["진행하지 않았어요", "돈은 나가지 않았어요"],
      state: d.requesterAgreedAt ? "done" : "pending",
    },
  ],
});

export const dealsApi = {
  /** A07c: ?deal=<id> 의 만료 거래, 없으면 가장 최근 만료 거래. 하나도 없으면 null */
  expired: (dealId?: string) =>
    mo<ExpiredView | null>(EXPIRED_VIEW, async () => {
      const d = dealId
        ? (await get<{ deal: DealView }>(`/deals/${dealId}`)).deal
        : (await get<{ deals: DealView[] }>(`/deals${qs({ status: "expired" })}`)).deals[0];
      return d ? toExpiredView(d) : null;
    }),
};
