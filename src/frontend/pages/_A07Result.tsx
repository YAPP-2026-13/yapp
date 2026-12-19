// A07 경매 결과 화면(a·b·c·d) 공통 레이아웃 + S12·S13과 같이 쓰는 작은 조각들.
// CheckStep(WF/Check Step), StripeBar(WF/Stripe Bar), StatusBadge는 ds/로 옮길 후보.
import type { CSSProperties, ReactNode } from "react";
import { AppBar, CtaBar, Screen } from "../ds/index.ts";
import checkWhite from "../assets/icons/check-white.svg";
import radioSelected from "../assets/icons/radio-selected.svg";
import heroGlow from "../assets/img/hero-glow.svg";
import "./_A07Result.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** 경매 결과 공통 화면: 히어로 아이콘 · 배지 · 제목 · 설명 → 카드들 → 하단 버튼 */
export function A07Result({
  hero,
  badge,
  badgeTone = "muted",
  title,
  subtitle,
  celebrate = false,
  children,
  actions,
}: {
  hero: string;
  badge: string;
  badgeTone?: "muted" | "strong";
  title: string;
  subtitle: ReactNode;
  celebrate?: boolean;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Screen>
      <div className={cx("a07-screen a07-info96", celebrate && "celebrate")}>
        <AppBar title="경매 결과" />
        <main className="ds-body a07-body">
          <section className="a07-hero">
            {celebrate && <img className="a07-glow" src={heroGlow} width={260} height={200} alt="" />}
            <img className="a07-hero-icon" src={hero} width={88} height={88} alt="" />
            <StatusBadge tone={badgeTone}>{badge}</StatusBadge>
            <h2 className="t-heading-xl c-strong a07-title">{title}</h2>
            <div className="t-body-s c-alt a07-sub">{subtitle}</div>
          </section>
          {children}
        </main>
        <CtaBar>{actions}</CtaBar>
      </div>
    </Screen>
  );
}

/** 결과 카드 (흰 배경 + 테두리 + 제목) */
export function ResultCard({ title, children, gap = 8 }: { title: string; children: ReactNode; gap?: number }) {
  return (
    <section className="ds-card a07-card" style={{ gap }}>
      <p className="t-heading-s c-strong">{title}</p>
      {children}
    </section>
  );
}

/** 배지 — strong: 연두(근무 확정·합의와 예치), muted: 회색(유찰·거래 만료·미선정) */
export function StatusBadge({ tone, children }: { tone: "muted" | "strong"; children: ReactNode }) {
  return <span className={`ds-badge t-label-xs-md a07-badge-${tone}`}>{children}</span>;
}

/** WF/Check Step — 최종 낙찰 조건 한 줄. state=done(초록 체크) | current(연두 점) | pending(빈 원) */
export function CheckStep({ label, meta, state = "done" }: { label: string; meta?: ReactNode[]; state?: "done" | "current" | "pending" }) {
  return (
    <div className={cx("a07-step", state)}>
      {state === "done" && (
        <span className="dot done">
          <img src={checkWhite} width={18} height={18} alt="" />
        </span>
      )}
      {state === "current" && <img className="dot" src={radioSelected} width={22} height={22} alt="" />}
      {state === "pending" && <span className="dot pending" />}
      <div className="txt">
        <p className={state === "current" ? "t-heading-s c-strong" : cx("t-body-s", state === "pending" ? "c-assist" : "c-strong")}>{label}</p>
        {meta && meta.length > 0 && (
          <div className="ds-meta t-label-xs-md c-assist" style={{ gap: "2px 6px" }}>
            {meta.map((m, i) => (
              <span key={i} className="ds-row" style={{ gap: 6 }}>
                {i > 0 && <span className="ds-dot" />}
                {m}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** WF/Stripe Bar — 캔디 스트라이프 진행 막대. green = 확정·완료, red = 진행 중 */
export function StripeBar({ tone = "green", className, style }: { tone?: "green" | "red"; className?: string; style?: CSSProperties }) {
  return <span className={cx("a07-stripe", tone, className)} style={style} />;
}
