// S13 내 거래 — Figma 38:675
// 역할에 맞게 모은다: 요청자 = 내 공고(/shifts?mine) · 보낸 제안(취소) · 확정 거래, 근무자 = 내 지원(/bids/me) · 받은 제안(수락·거절) · 확정 거래.
// 역할을 바꿨어도 받은(보낸) 제안이 있으면 그 탭이 같이 나온다 (/offers 는 역할과 상관없이 둘 다 준다).
// user:<id> 알림(제안 도착·수락·거절·취소 등)이 오면 다시 부른다. 목 모드는 Figma 탭 4개 그대로.
import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Body, Button, ChipGroup, Dot, Empty, ErrorBox, InfoRow, Loading, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import { DEAL_TABS as TABS, type DealCardData as Deal, type DealTab as TabName, type StatusIcon } from "../mocks/deals.ts";
import { AlarmLink } from "./_alarm.tsx";
import calendarGreen from "../assets/icons/calendar-green.svg";
import calendarRed from "../assets/icons/calendar-red.svg";
import groupIcon from "../assets/icons/group.svg";
import coinIcon from "../assets/icons/coin.svg";
import handCoin from "../assets/icons/hand-coin.svg";
import moneySafe from "../assets/icons/money-safe.svg";
import clockAlarm from "../assets/icons/clock-alarm.svg";
import calendarIcon from "../assets/icons/calendar.svg";
import crossCircle from "../assets/icons/cross-circle.svg";
import { StatusBadge, StripeBar } from "./_A07Result.tsx";
import "./S13.css";

const ROLE_TABS: Record<"requester" | "worker", TabName[]> = {
  requester: ["내 대타 요청", "보낸 제안", "확정 근무"],
  worker: ["내 지원 내역", "받은 제안", "확정 근무"],
};
const EMPTY: Record<TabName, string> = {
  "내 대타 요청": "대타를 구하면 진행 상황이 여기에 보여요.",
  "내 지원 내역": "대타에 지원하면 여기에 보여요.",
  "받은 제안": "받은 근무 제안이 없어요.",
  "보낸 제안": "아직 보낸 제안이 없어요. 홈에서 일할 수 있는 사람에게 제안해 보세요.",
  "확정 근무": "확정된 근무가 없어요.",
};

const ICONS: Record<StatusIcon, string> = { group: groupIcon, coin: coinIcon, handCoin, moneySafe, clockAlarm, calendar: calendarIcon, crossCircle };

export default function S13() {
  const navigate = useNavigate();
  const { me } = useMe();
  const role = me?.role ?? "worker";
  const q = useQuery(() => api.myDeals(role, me?.id ?? ""), [role, me?.id], { enabled: !!me });
  // 역할을 바꿔도 받은(보낸) 제안이 있으면 그 탭을 같이 보여준다
  const extra = (["받은 제안", "보낸 제안"] as const).filter((t) => !ROLE_TABS[role].includes(t) && q.data?.some((d) => d.tab === t));
  const tabs: TabName[] = isMock() ? [...TABS] : [...ROLE_TABS[role].slice(0, -1), ...extra, ...ROLE_TABS[role].slice(-1)];
  const [picked, setTab] = useState<TabName>(tabs[0]!);
  const tab = tabs.includes(picked) ? picked : tabs[0]!; // 역할이 바뀌면 그 역할의 첫 탭
  const notis = useQuery(() => api.recentNotis(), [me?.id], { enabled: !!me });
  useTopic(me ? `user:${me.id}` : null, (e) => {
    if (e.event !== "notification.created") return;
    q.reload();
    notis.reload();
  });
  const offerAct = useAction(async (offerId: string, act: "accept" | "reject" | "cancel") => {
    if (act === "accept") await api.acceptDirectOffer(offerId);
    else if (act === "reject") await api.rejectDirectOffer(offerId);
    else await api.cancelDirectOffer(offerId);
    q.reload();
  });
  const DEALS = q.data ?? [];
  // Figma 기본 탭(내 대타 요청)은 목 모드에서 모든 거래를 보여준다. 다른 탭은 해당 거래만.
  const deals = tab === "내 대타 요청" && isMock() ? DEALS : DEALS.filter((d) => d.tab === tab);

  return (
    <Screen>
      <AppBar title="내 거래" action={<AlarmLink />} />
      <Body gap={16} className="s13 a07-info96">
        <ChipGroup scroll options={tabs} value={[tab]} onChange={(v) => setTab(v[0] as TabName)} />

        {offerAct.error && <ErrorBox message={offerAct.error} />}
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : !q.data ? (
          <Loading />
        ) : deals.length === 0 ? (
          <Empty title="아직 거래가 없어요" description={EMPTY[tab]} />
        ) : (
          deals.map((d) => (
            <DealCard
              key={d.id}
              deal={d}
              onAction={(to) => navigate({ to })}
              onOffer={d.offerId && d.offerAction && !isMock() ? (act) => offerAct.run(d.offerId!, act) : undefined}
              busy={offerAct.pending}
            />
          ))
        )}

        <SectionDivider />

        <section className="ds-stack s13-notis">
          <SectionTitle title="최근 알림" action="전체" onAction={() => navigate({ to: "/notifications" })} />
          {(notis.data ?? []).map((n) =>
            n.to ? (
              <button key={n.id} type="button" className="s13-noti" onClick={() => navigate({ to: n.to! })}>
                <InfoRow label={n.when} value={n.text} />
              </button>
            ) : (
              <InfoRow key={n.id} label={n.when} value={n.text} />
            ),
          )}
        </section>
      </Body>
      <BottomNav active="deals" />
    </Screen>
  );
}

function DealCard({ deal, onAction, onOffer, busy }: { deal: Deal; onAction: (to: string) => void; onOffer?: (act: "accept" | "reject" | "cancel") => void; busy?: boolean }) {
  const tone = deal.step >= 4 ? "green" : "red";
  return (
    <article className={`ds-card s13-deal${deal.cancelled ? " cancelled" : ""}`}>
      <div className="ds-row" style={{ gap: 6 }}>
        <p className="t-heading-s c-strong" style={{ flex: 1 }}>
          {deal.store}
        </p>
        {deal.cancelled ? <Badge>{deal.badge}</Badge> : <StatusBadge tone="strong">{deal.badge}</StatusBadge>}
      </div>

      <div className="ds-stack" style={{ gap: 4 }}>
        <MetaLine icon={deal.cancelled ? calendarRed : calendarGreen}>{deal.time}</MetaLine>
        {deal.info && (
          <MetaLine icon={ICONS[deal.info.icon]}>
            {deal.info.items.map((it, i) => (
              <span key={it} className="ds-row" style={{ gap: 6 }}>
                {i > 0 && <Dot />}
                {it}
              </span>
            ))}
          </MetaLine>
        )}
      </div>

      <div className="s13-progress">
        <div className="track">{deal.step > 0 && <StripeBar tone={tone} style={{ width: `${(deal.step / 4) * 100}%` }} />}</div>
        <span className={`t-label-xs-md ${deal.cancelled ? "c-neutral" : "c-strong"}`}>{deal.progressLabel}</span>
      </div>

      <div className="s13-status">
        <img src={ICONS[deal.status.icon]} width={20} height={20} alt="" />
        <div className="texts t-body-xs">
          <span className="c-strong" style={{ fontWeight: 600 }}>
            {deal.status.strong}
          </span>
          {deal.status.text && (
            <>
              <Dot />
              <span className="c-neutral">{deal.status.text}</span>
            </>
          )}
        </div>
      </div>

      {onOffer && deal.offerAction === "cancel" ? (
        <Button variant="secondary" disabled={busy} onClick={() => onOffer("cancel")}>
          제안 취소하기
        </Button>
      ) : onOffer ? (
        <div className="ds-row" style={{ gap: 8 }}>
          <Button variant="secondary" disabled={busy} onClick={() => onOffer("reject")}>
            거절하기
          </Button>
          <Button disabled={busy} onClick={() => onOffer("accept")}>
            수락하기
          </Button>
        </div>
      ) : (
        deal.action?.to && (
          <Button variant="secondary" onClick={() => onAction(deal.action!.to!)}>
            {deal.action.label}
          </Button>
        )
      )}
    </article>
  );
}

function MetaLine({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className="ds-row t-body-xs c-neutral" style={{ gap: 6 }}>
      <img src={icon} width={18} height={18} alt="" />
      {children}
    </div>
  );
}
