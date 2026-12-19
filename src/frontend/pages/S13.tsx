// S13 내 거래 — Figma 38:675
import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Body, Button, ChipGroup, Dot, Icon, InfoRow, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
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

const TABS = ["내 대타 요청", "내 지원 내역", "받은 제안", "확정 근무"] as const;
type TabName = (typeof TABS)[number];

type Deal = {
  id: string;
  tab: TabName;
  store: string;
  badge: string;
  cancelled?: boolean;
  time: string;
  timeIcon?: string; // 없으면 빨간 달력
  info?: { icon: string; items: string[] };
  step: number; // 0~4
  progressLabel: string;
  status: { icon: string; strong: string; text?: string };
  action?: { label: string; to: string };
};

const DEALS: Deal[] = [
  {
    id: "d1",
    tab: "내 대타 요청",
    store: "카페 소복 성수점",
    badge: "합의와 예치",
    time: "12/25 10:00 – 18:00",
    info: { icon: groupIcon, items: ["지원자 4명", "승인 2명"] },
    step: 3,
    progressLabel: "3/4 단계",
    status: { icon: moneySafe, strong: "김하린님 선택", text: "조건 합의와 예치가 남았어요" },
    action: { label: "예치하고 확정하기", to: "/shifts/r1/confirm" },
  },
  {
    id: "d2",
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
    id: "d3",
    tab: "확정 근무",
    store: "윈터마켓 팝업스토어 (확정 근무)",
    badge: "확정",
    time: "12/25 12:00 – 20:00",
    info: { icon: coinIcon, items: ["총 보상 90,000원"] },
    step: 4,
    progressLabel: "4/4 단계",
    status: { icon: calendarIcon, strong: "근무 시작까지 D-6", text: "1시간 전에 알려드려요" },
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
    status: { icon: crossCircle, strong: "요청자 취소", text: "예치금 환불 완료" },
  },
];

const NOTIFICATIONS = [
  { when: "방금", text: "최종 선택됐어요. 조건을 확인해 주세요.", to: "/bids/b1/final" },
  { when: "10분 전", text: "사장님의 OK를 받았어요!" },
  { when: "32분 전", text: "새로운 보상 제안이 도착했어요.", to: "/bids/b1/negotiate" },
  { when: "1시간 전", text: "새로운 대타 지원자가 있어요." },
];

export default function S13() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabName>("내 대타 요청");
  // Figma 기본 탭(내 대타 요청)은 모든 거래를 보여준다. 다른 탭은 해당 거래만.
  const deals = tab === "내 대타 요청" ? DEALS : DEALS.filter((d) => d.tab === tab);

  return (
    <Screen>
      <AppBar title="내 거래" action={<Icon name="alarm" alt="알림" />} />
      <Body gap={16} className="s13 a07-info96">
        <ChipGroup scroll options={[...TABS]} value={[tab]} onChange={(v) => setTab(v[0] as TabName)} />

        {deals.map((d) => (
          <DealCard key={d.id} deal={d} onAction={(to) => navigate({ to })} />
        ))}

        <SectionDivider />

        <section className="ds-stack s13-notis">
          <SectionTitle title="최근 알림" action="전체" />
          {NOTIFICATIONS.map((n) =>
            n.to ? (
              <button key={n.when} type="button" className="s13-noti" onClick={() => navigate({ to: n.to })}>
                <InfoRow label={n.when} value={n.text} />
              </button>
            ) : (
              <InfoRow key={n.when} label={n.when} value={n.text} />
            ),
          )}
        </section>
      </Body>
      <BottomNav active="deals" />
    </Screen>
  );
}

function DealCard({ deal, onAction }: { deal: Deal; onAction: (to: string) => void }) {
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
        <MetaLine icon={deal.timeIcon ?? calendarRed}>{deal.time}</MetaLine>
        {deal.info && (
          <MetaLine icon={deal.info.icon}>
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
        <img src={deal.status.icon} width={20} height={20} alt="" />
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

      {deal.action && (
        <Button variant="secondary" onClick={() => onAction(deal.action!.to)}>
          {deal.action.label}
        </Button>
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
