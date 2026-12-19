// S13 내 거래 — Figma 38:675
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, BottomNav, Body, Button, ChipGroup, Dot, InfoRow, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import calendarGreen from "../assets/icons/calendar-green.svg";
import calendarRed from "../assets/icons/calendar-red.svg";
import checkCircle from "../assets/icons/check-circle-green.svg";
import { StatusBadge, StripeBar } from "./_A07Result.tsx";
import { clearArrival, DEAL_TABS, myDeals, peekArrival, type Deal, type DealTab } from "../mocks/demo.ts";
import "./S13.css";

const NOTIFICATIONS = [
  { when: "방금", text: "최종 선택됐어요. 조건을 확인해 주세요.", to: "/bids/b1/final" },
  { when: "10분 전", text: "사장님의 OK를 받았어요!" },
  { when: "32분 전", text: "새로운 보상 제안이 도착했어요.", to: "/bids/b1/negotiate" },
  { when: "1시간 전", text: "새로운 대타 지원자가 있어요." },
];

export default function S13() {
  const navigate = useNavigate();
  const [arrival] = useState(peekArrival); // 방금 하고 온 일의 완료 안내
  const [tab, setTab] = useState<DealTab>(arrival?.tab ?? "내 대타 요청");
  useEffect(clearArrival, []);
  // Figma 기본 탭(내 대타 요청)은 모든 거래를 보여준다. 다른 탭은 해당 거래만.
  const deals = tab === "내 대타 요청" ? myDeals() : myDeals().filter((d) => d.tab === tab);

  return (
    <Screen>
      <AppBar title="내 거래" />
      <Body gap={16} className="s13 a07-info96">
        <ChipGroup scroll options={[...DEAL_TABS]} value={[tab]} onChange={(v) => setTab(v[0] as DealTab)} />

        {arrival?.tab === tab && (
          <div className="s13-arrival" role="status">
            <img src={checkCircle} width={20} height={20} alt="" />
            <p className="t-body-xs c-strong">{arrival.text}</p>
          </div>
        )}

        {deals.map((d) => (
          <DealCard key={d.id} deal={d} onAction={({ to, search }) => navigate({ to, search })} />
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

function DealCard({ deal, onAction }: { deal: Deal; onAction: (action: NonNullable<Deal["action"]>) => void }) {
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
        <Button variant="secondary" onClick={() => onAction(deal.action!)}>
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
