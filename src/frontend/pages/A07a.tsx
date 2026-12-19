// A07a 경매 종료 · 낙찰 — Figma 57:1023
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Button, InfoRow, Meta } from "../ds/index.ts";
import heroGift from "../assets/img/hero-gift.svg";
import { findShift, findShiftDetail } from "../mocks/data.ts";
import { confirmedApplicant } from "../mocks/demo.ts";
import { BASE_PAY } from "../mocks/people.ts";
import { A07Result, ResultCard, StepCard } from "./_A07Result.tsx";

const CONDITIONS = ["사장님 승인", "대타 선택", "근무 시간 확인", "지원자 동의", "추가 보상 예치"].map((label) => ({ label }));

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

// 기본은 휴일을 얻은 요청자 화면. ?work=r3 이면 그 근무를 맡은 근무자 화면
const requesterView = () => {
  const who = confirmedApplicant();
  return {
    title: "크리스마스 휴일을 확보했어요!",
    store: "카페 소복 성수점",
    time: "12/25 10:00 – 18:00",
    worker: who.name,
    requester: "이지민",
    base: BASE_PAY,
    extra: who.extra,
    chat: { label: `${who.name}님과 채팅하기`, to: "/chat/c1" },
  };
};
const workerView = (shiftId: string) => {
  const { store, time } = findShift(shiftId);
  const { base, extra } = findShiftDetail(shiftId);
  return {
    title: "크리스마스 근무를 맡았어요!",
    store,
    time,
    worker: "김하린 (나)",
    requester: "윈터마켓 팝업 사장님",
    base,
    extra,
    chat: { label: "사장님과 채팅하기", to: "/chat/c2" },
  };
};

export default function A07a() {
  const navigate = useNavigate();
  const { work } = useSearch({ strict: false }) as { work?: string };
  const view = work ? workerView(work) : requesterView();
  return (
    <A07Result
      celebrate
      hero={heroGift}
      badge="근무 확정"
      badgeTone="strong"
      title={view.title}
      subtitle={
        <p>
          크리스마스 근무가 확정됐어요.
          <br />
          근무 1시간 전에 알려드릴게요.
        </p>
      }
      actions={
        <>
          <Button onClick={() => navigate({ to: "/deals" })}>내 거래 보기</Button>
          <Button variant="secondary" onClick={() => navigate({ to: view.chat.to })}>
            {view.chat.label}
          </Button>
        </>
      }
    >
      <ResultCard title="확정된 거래">
        <InfoRow
          label="근무"
          value={
            <>
              {view.store}
              <br />
              {view.time}
            </>
          }
        />
        <InfoRow label="근무자" value={view.worker} />
        <InfoRow label="요청자" value={view.requester} />
        <InfoRow label="기본 급여" value={<Meta items={[won(view.base), "사장님 → 근무자"]} className="" />} />
        <InfoRow
          label="추가 보상"
          value={
            <>
              {won(view.extra)}
              <br />
              예치 완료, 근무 후 지급
            </>
          }
        />
        <InfoRow label="총 보상" value={won(view.base + view.extra)} />
      </ResultCard>

      <StepCard title="확정 단계를 모두 마쳤어요" steps={CONDITIONS} />

      <p className="t-body-xs c-alt">이 경매의 다른 지원과 겹치는 시간의 제안은 자동으로 종료됐어요.</p>
    </A07Result>
  );
}
