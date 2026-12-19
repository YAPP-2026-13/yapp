// A07a 경매 종료 · 낙찰 — Figma 57:1023
// ?deal=<id> (없으면 가장 최근 확정 거래). GET /deals/:id
import { useNavigate, useSearch } from "@tanstack/react-router";
import { AppBar, Body, Button, Empty, InfoRow, Meta, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { won } from "../lib/format.ts";
import { useQuery } from "../lib/query.ts";
import { Pending } from "./_pending.tsx";
import heroGift from "../assets/img/hero-gift.svg";
import { A07Result, CheckStep, ResultCard } from "./_A07Result.tsx";

const CONDITIONS = ["사장님 승인", "대타 선택", "지원자 동의", "추가 보상 예치", "근무 시간 확인"];

export default function A07a() {
  const navigate = useNavigate();
  const { deal } = useSearch({ strict: false }) as { deal?: string };
  const q = useQuery(() => api.wonDeal(deal), [deal]);
  if (q.data === undefined) return <Pending q={q} title="경매 결과" back={false} />;
  if (q.data === null)
    return (
      <Screen>
        <AppBar title="경매 결과" back />
        <Body>
          <Empty title="확정된 거래가 없어요" action={<Button onClick={() => navigate({ to: "/deals" })}>내 거래 보기</Button>} />
        </Body>
      </Screen>
    );
  const d = q.data;
  return (
    <A07Result
      celebrate
      hero={heroGift}
      badge="근무 확정"
      badgeTone="strong"
      title="크리스마스 휴일을 확보했어요!"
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
          {d.chatRoomId && (
            <Button variant="secondary" onClick={() => navigate({ to: `/chat/${d.chatRoomId}` })}>
              {d.partner}님과 채팅하기
            </Button>
          )}
        </>
      }
    >
      <ResultCard title="확정된 거래">
        <InfoRow
          label="근무"
          value={
            <>
              {d.store}
              <br />
              {d.time}
            </>
          }
        />
        <InfoRow label="근무자" value={d.worker} />
        <InfoRow label="요청자" value={d.requester} />
        <InfoRow label="기본 급여" value={<Meta items={[`${won(d.base)}원`, "사장님 → 근무자"]} className="" />} />
        <InfoRow
          label="추가 보상"
          value={
            <>
              {won(d.extra)}원
              <br />
              예치 완료, 근무 후 지급
            </>
          }
        />
        <InfoRow label="총 보상" value={`${won(d.total)}원`} />
      </ResultCard>

      <ResultCard title={`최종 낙찰 조건 ${CONDITIONS.length}/${CONDITIONS.length}`} gap={10}>
        {CONDITIONS.map((c) => (
          <CheckStep key={c} label={c} />
        ))}
      </ResultCard>

      <p className="t-body-xs c-alt">이 경매의 다른 지원과 겹치는 시간의 제안은 자동으로 종료됐어요.</p>
    </A07Result>
  );
}
