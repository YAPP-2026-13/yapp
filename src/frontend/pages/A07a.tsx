// A07a 협상 종료 · 낙찰 — Figma 57:1023. 확정 거래의 상세 화면도 겸한다 (S13 "근무 정보 보기", C02 "거래 상세").
// ?deal=<id> (없으면 가장 최근 확정 거래). GET /deals/:id
// 노쇼 보증금: 예치 중이면 근무 완료 확인(양쪽) · 노쇼 신고(요청자) · 확정 취소(요청자, 보증금은 근무자에게)를 여기서 한다.
import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { AppBar, Body, Button, ConfirmSheet, Empty, ErrorBox, InfoRow, Meta, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { won } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { DealSummary } from "../mocks/deals.ts";
import { Pending } from "./_pending.tsx";
import heroGift from "../assets/img/hero-gift.svg";
import heroPerson from "../assets/img/hero-person.svg";
import heroEmptyGift from "../assets/img/hero-empty-gift.svg";
import { A07Result, ResultCard, StepCard } from "./_A07Result.tsx";

const CONDITIONS = ["사장님 승인", "대타 선택", "근무 시간 확인", "지원자 동의", "추가 보상 예치"].map((label) => ({ label }));

type Ask = "noShow" | "cancel" | null;

export default function A07a() {
  const navigate = useNavigate();
  const { deal } = useSearch({ strict: false }) as { deal?: string };
  const q = useQuery(() => api.wonDeal(deal), [deal]);
  const { me } = useMe();
  // 상대가 완료를 확인하거나 거래가 바뀌면 다시 부른다
  useTopic(me && !isMock() ? `user:${me.id}` : null, (e) => e.event === "notification.created" && String(e.data?.kind ?? "").startsWith("deal.") && q.reload());
  if (q.data === undefined) return <Pending q={q} title="협상 결과" backTo="/deals" />;
  if (q.data === null)
    return (
      <Screen>
        <AppBar title="협상 결과" backTo="/deals" />
        <Body>
          <Empty title="확정된 거래가 없어요" action={<Button onClick={() => navigate({ to: "/deals" })}>내 거래 보기</Button>} />
        </Body>
      </Screen>
    );
  return <Result d={q.data} reload={q.reload} />;
}

/** 거래 상태별 머리글 */
function headOf(d: DealSummary) {
  const deposit = `노쇼 보증금 ${won(d.deposit)}원`;
  const requester = d.myRole === "requester";
  if (d.status === "canceled")
    return {
      hero: heroEmptyGift,
      badge: "거래 취소",
      tone: "muted" as const,
      title: requester ? "확정된 거래를 취소했어요" : "요청자가 거래를 취소했어요",
      sub: d.depositStatus === "forfeited" ? (requester ? `${deposit}은 근무자에게 보상으로 갔어요.` : `${deposit}을 보상으로 드려요.`) : "예치한 돈은 돌려드렸어요.",
    };
  if (d.outcome === "no_show")
    return {
      hero: heroPerson,
      badge: "노쇼 신고",
      tone: "muted" as const,
      title: requester ? "노쇼를 신고했어요" : "노쇼로 기록됐어요",
      sub: requester ? `${deposit}을 모두 돌려드렸어요.` : "요청자가 노쇼를 신고했어요. 프로필에 노쇼 횟수가 보이고 신뢰도가 내려가요.",
    };
  if (d.outcome === "completed")
    return {
      hero: heroGift,
      badge: "근무 완료",
      tone: "strong" as const,
      title: requester ? "근무가 끝났어요" : "근무를 마쳤어요. 수고했어요",
      sub: requester ? `${deposit}을 돌려드렸어요.` : "추가 보상은 요청자가 예치한 돈에서 받아요.",
    };
  return {
    hero: heroGift,
    badge: "근무 확정",
    tone: "strong" as const,
    title: "크리스마스 휴일이 생겼어요",
    sub: "크리스마스 근무가 확정됐어요.\n근무 1시간 전에 알려드릴게요.",
  };
}

const DEPOSIT_STATE: Record<DealSummary["depositStatus"], (role: DealSummary["myRole"]) => string> = {
  none: () => "아직 예치 전이에요",
  held: () => "예치했어요, 근무가 끝나면 요청자에게 돌려드려요",
  refunded: () => "요청자에게 돌려드렸어요",
  forfeited: (r) => (r === "worker" ? "확정 후 취소돼 보상으로 드렸어요" : "확정 후 취소해 근무자에게 보상으로 갔어요"),
};

function Result({ d, reload }: { d: DealSummary; reload: () => void }) {
  const navigate = useNavigate();
  const [ask, setAsk] = useState<Ask>(null);
  const [mockNext, setMockNext] = useState<DealSummary | null>(null); // 목 모드: 서버 없이 결과만 바꿔 보여준다
  const cur = mockNext ?? d;
  const ongoing = cur.status === "confirmed" && !cur.outcome;
  const requester = cur.myRole === "requester";
  const act = useAction(async (kind: "complete" | "noShow" | "cancel") => {
    if (isMock()) {
      const next: Partial<DealSummary> =
        kind === "complete" ? { outcome: "completed", depositStatus: "refunded" } : kind === "noShow" ? { outcome: "no_show", depositStatus: "refunded" } : { status: "canceled", depositStatus: "forfeited" };
      return setMockNext({ ...cur, ...next });
    }
    if (kind === "complete") await api.completeDeal(cur.dealId);
    else if (kind === "noShow") await api.reportNoShow(cur.dealId);
    else await api.cancelDeal(cur.dealId);
    reload();
  });
  const h = headOf(cur);

  return (
    <>
      <A07Result
        celebrate={h.tone === "strong"}
        hero={h.hero}
        badge={h.badge}
        badgeTone={h.tone}
        title={h.title}
        subtitle={<p style={{ whiteSpace: "pre-line" }}>{h.sub}</p>}
        actions={
          <>
            {ongoing ? (
              <Button disabled={act.pending} onClick={() => act.run("complete")}>
                근무 완료 확인
              </Button>
            ) : (
              <Button onClick={() => navigate({ to: "/deals" })}>내 거래 보기</Button>
            )}
            {cur.chatRoomId && (
              <Button variant="secondary" onClick={() => navigate({ to: `/chat/${cur.chatRoomId}` })}>
                {cur.partner} 님과 채팅하기
              </Button>
            )}
          </>
        }
      >
        {act.error && <ErrorBox message={act.error} />}
        <ResultCard title="확정된 거래">
          <InfoRow
            label="근무"
            value={
              <>
                {cur.store}
                <br />
                {cur.time}
              </>
            }
          />
          <InfoRow label="근무자" value={cur.worker} />
          <InfoRow label="요청자" value={cur.requester} />
          <InfoRow label="기본 급여" value={<Meta items={[`${won(cur.base)}원`, "사장님 → 근무자"]} className="" />} />
          <InfoRow
            label="추가 보상"
            value={
              <>
                {won(cur.extra)}원
                <br />
                {ongoing ? "예치했어요, 근무를 마치면 지급해요" : cur.outcome === "completed" ? "근무를 마쳐 근무자에게 지급해요" : "요청자에게 돌려드렸어요"}
              </>
            }
          />
          <InfoRow label="총 보상" value={`${won(cur.total)}원`} />
          <InfoRow
            label="노쇼 보증금"
            value={
              <>
                {won(cur.deposit)}원
                <br />
                {DEPOSIT_STATE[cur.depositStatus](cur.myRole)}
              </>
            }
          />
        </ResultCard>

        {ongoing && (
          <ResultCard title={requester ? "근무가 끝났나요?" : "근무를 마쳤나요?"}>
            <p className="t-body-s c-alt">
              {requester ? "완료를 확인하면 노쇼 보증금을 돌려드려요." : "완료를 확인하면 요청자에게도 알려드려요."}
            </p>
            {requester && (
              <div className="ds-row" style={{ gap: 8 }}>
                <Button variant="secondary" disabled={act.pending} onClick={() => setAsk("noShow")}>
                  노쇼 신고하기
                </Button>
                <Button variant="secondary" disabled={act.pending} onClick={() => setAsk("cancel")}>
                  확정 취소하기
                </Button>
              </div>
            )}
          </ResultCard>
        )}

        <StepCard title="확정 단계를 모두 마쳤어요" steps={CONDITIONS} />

        {ongoing && <p className="t-body-xs c-alt">시간이 겹치는 다른 제안은 자동으로 마감됐어요.</p>}
      </A07Result>

      {ask === "noShow" && (
        <ConfirmSheet
          title={`${cur.worker} 님이 오지 않았나요?`}
          description={`노쇼를 신고하면 보증금 ${won(cur.deposit)}원을 모두 돌려드려요. ${cur.worker} 님에게는 노쇼 1회가 기록되고 신뢰도가 내려가요.`}
          confirmLabel="노쇼 신고하기"
          onConfirm={() => {
            setAsk(null);
            void act.run("noShow");
          }}
          onClosed={() => setAsk(null)}
        />
      )}
      {ask === "cancel" && (
        <ConfirmSheet
          title="확정된 거래를 취소할까요?"
          description={`지금 취소하면 노쇼 보증금 ${won(cur.deposit)}원은 ${cur.worker} 님에게 보상으로 가요. 되돌릴 수 없어요.`}
          confirmLabel="거래 취소하기"
          onConfirm={() => {
            setAsk(null);
            void act.run("cancel");
          }}
          onClosed={() => setAsk(null)}
        />
      )}
    </>
  );
}
