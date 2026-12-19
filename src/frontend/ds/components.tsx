// 대타 클로스 디자인 시스템 — Figma "WF Kit" 컴포넌트를 React로 옮긴 것.
// 스타일은 base.css의 ds-* 클래스, 색·글자는 tokens.css 변수를 쓴다.
import { Fragment, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Icon, icons, type IconName } from "./icons.tsx";
import brandSanta from "../assets/img/brand-santa.png";
import speechBubbleTail from "../assets/icons/speech-bubble-tail.svg";
import { homeOf, useMe } from "../lib/session.ts";
import { signedWon } from "../lib/format.ts";
import { useNavBadges } from "../lib/navBadges.ts";
import { goBack } from "../lib/nav.ts";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ── 레이아웃 ─────────────────────────────────────── */

/** 화면 한 장. 모바일 기준 폭(최대 430px)으로 가운데 정렬된다. */
export function Screen({ children, bg = "default" }: { children: ReactNode; bg?: "default" | "home" | "alt" }) {
  return <div className={cx("ds-screen", bg !== "default" && `bg-${bg}`)}>{children}</div>;
}

export function Body({ children, gap = 20, className }: { children: ReactNode; gap?: number; className?: string }) {
  return (
    <main className={cx("ds-body", className)} style={{ gap }}>
      {children}
    </main>
  );
}

/** WF/Section Divider — 상세·폼 화면의 큰 섹션 사이에만 쓴다. Body 좌우 패딩을 무시하고 끝까지 닿는다 */
export function SectionDivider() {
  return <hr className="ds-section-divider" />;
}

/** WF/App Bar — 오른쪽 종은 알림(N01)으로 간다. 로그인 전 화면과 알림 화면은 bell={false}
 *  뒤로: 앱 안 이전 기록이 있으면 history.back, 없으면(딥링크) 부모 화면(lib/nav.ts parentOf)으로.
 *  backTo를 주면 기록과 상관없이 그 화면으로 바꾼다(replace) — 결과 화면처럼 뒤가 이미 끝난 흐름일 때 */
export function AppBar({ title, back = false, backTo, brand = false, bell = true, action }: { title: string; back?: boolean; backTo?: string; brand?: boolean; bell?: boolean; /** 종 대신 넣을 것 (예: 안 읽은 알림 점이 있는 AlarmLink) */ action?: ReactNode }) {
  const router = useRouter();
  const onBack = () => (backTo ? void router.navigate({ to: backTo, replace: true }) : goBack(router));
  return (
    <header className={cx("ds-appbar", brand && "brand")}>
      {(back || backTo) && (
        <button className="icon-btn" aria-label="뒤로" onClick={onBack}>
          <Icon name="arrow-left" />
        </button>
      )}
      {brand && (
        <span className="logo" aria-hidden>
          <span><img src={brandSanta} alt="" /></span>
        </span>
      )}
      <h1 className={cx("title", brand ? "brand t-heading-l" : "t-heading-m")}>{title}</h1>
      {action ?? (bell && (
        <Link to="/notifications" className="icon-btn" aria-label="알림">
          <Icon name="bell" size={26} />
        </Link>
      ))}
    </header>
  );
}

/** WF/Bottom Nav — Active=홈|채팅|내 거래|마이 */
export type Tab = "home" | "chat" | "deals" | "my";
const TABS: { key: Tab; label: string; icon: IconName; on: IconName; to: string }[] = [
  { key: "home", label: "홈", icon: "home-active", on: "home-filled", to: "/" },
  { key: "chat", label: "채팅", icon: "chat-bubble", on: "chat-bubble-filled-24", to: "/chat" },
  { key: "deals", label: "내 거래", icon: "assignment", on: "assignment-filled", to: "/deals" },
  { key: "my", label: "마이", icon: "person", on: "person-filled", to: "/my" },
];
export function BottomNav({ active }: { active: Tab }) {
  // 홈 탭은 지금 역할의 홈으로 (근무자 → 대타 찾기, 요청자 → 근무 가능 인력)
  const home = homeOf(useMe().me?.role);
  const badges = useNavBadges();
  return (
    <nav className="ds-bottomnav">
      {TABS.map((t) => {
        const on = t.key === active;
        return (
          <Link key={t.key} to={t.key === "home" ? home : t.to} className={cx(on && "on")}>
            <span className="tile">
              <Icon name={on ? t.on : t.icon} tint />
              {t.key === "chat" && badges.chat > 0 && (
                <span className="count" role="img" aria-label={`안 읽은 메시지 ${badges.chat}개`}>{badges.chat > 99 ? "99+" : badges.chat}</span>
              )}
              {t.key === "deals" && badges.deals && <span className="dot" role="img" aria-label="확인이 필요한 거래가 있어요" />}
            </span>
            <span className="t-label-xs-md">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** 화면 하단 고정 버튼 영역 (CTA Bar) */
export function CtaBar({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="ds-cta">
      {hint && <p className="hint t-body-xs c-alt">{hint}</p>}
      <div className="actions">{children}</div>
    </div>
  );
}

/* ── 기본 요소 ───────────────────────────────────── */

/** WF/Button — Type=Primary|Secondary|Text */
export function Button({
  variant = "primary",
  block = true,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "text"; block?: boolean }) {
  return (
    <button className={cx("ds-btn t-heading-s", variant, block && "block", className)} {...rest}>
      {children}
    </button>
  );
}

/** 우측 하단 떠 있는 버튼 (예: S01 "대타 등록") */
export function Fab({ to, label, icon = "add-circle-filled" }: { to: string; label: string; icon?: IconName }) {
  return (
    <Link to={to} className="ds-fab t-heading-s">
      <Icon name={icon} />
      {label}
    </Link>
  );
}

/** WF/Input — 라벨, 플레이스홀더, 오른쪽 접미사(원, 추가 등) */
export function Input({
  label,
  suffix,
  onSuffixClick,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; suffix?: string; onSuffixClick?: () => void }) {
  return (
    <label className="ds-input">
      {label && <span className="t-heading-s c-normal">{label}</span>}
      <span className="box">
        <input className="t-body-s" {...rest} />
        {suffix &&
          (onSuffixClick ? (
            <button type="button" className="suffix t-body-s" onClick={onSuffixClick}>
              {suffix}
            </button>
          ) : (
            <span className="suffix t-body-s">{suffix}</span>
          ))}
      </span>
    </label>
  );
}

/** WF/Chip — State=Default|Selected */
export function Chip({ label, selected = false, onClick }: { label: string; selected?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={cx("ds-chip t-heading-s", selected && "on")} aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );
}

/** 칩 묶음. multiple=false면 하나만 선택된다. */
export function ChipGroup({
  options,
  value,
  onChange,
  scroll = false,
}: {
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  scroll?: boolean;
  multiple?: boolean;
}) {
  return (
    <div className={cx("ds-chips", scroll && "scroll")}>
      {options.map((o) => (
        <Chip key={o} label={o} selected={value.includes(o)} onClick={() => onChange([o])} />
      ))}
    </div>
  );
}
export function MultiChipGroup({ options, value, onChange }: { options: string[]; value: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="ds-chips">
      {options.map((o) => (
        <Chip
          key={o}
          label={o}
          selected={value.includes(o)}
          onClick={() => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])}
        />
      ))}
    </div>
  );
}

/** WF/Badge — Tone=Neutral|Strong|Outline + 태그 색(red, green, mint, gold, lime) */
export type BadgeTone = "neutral" | "strong" | "outline" | "red" | "green" | "mint" | "gold" | "lime";
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={cx("ds-badge t-label-xs-md", tone)}>{children}</span>;
}

/** WF/Dot — 텍스트 사이 가운데 점 (문자 "·" 대신) */
export function Dot() {
  return <span className="ds-dot" aria-hidden />;
}

/** 아이콘 + "a · b · c" 한 줄 */
export function Meta({ icon, items, className = "t-body-xs c-neutral" }: { icon?: IconName; items: ReactNode[]; className?: string }) {
  return (
    <div className={cx("ds-meta", className)}>
      {icon && <Icon name={icon} size={18} />}
      {items.map((it, i) => (
        <Fragment key={i}>
          {i > 0 && <Dot />}
          <span>{it}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** WF/Speech Bubble — 검정 말풍선 라벨. tail로 꼬리 위치를 고른다. */
export function SpeechBubble({ label, tail = "center" }: { label: string; tail?: "center" | "left" }) {
  return (
    <div className={cx("ds-speech-bubble", tail)}>
      <span className="label t-label-xs-md">{label}</span>
      <img src={speechBubbleTail} width={14} height={7} alt="" />
    </div>
  );
}

/** WF/Section Title */
export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="ds-section-title">
      <h2 className="title t-heading-m">{title}</h2>
      {action && (
        <button className="action t-body-xs" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

/** 테두리 있는 흰 카드. tone=alt(베이지), red(긴급) */
export function Card({ children, tone, gap = 10, className }: { children: ReactNode; tone?: "alt" | "red"; gap?: number; className?: string }) {
  return (
    <div className={cx("ds-card", tone, className)} style={{ gap }}>
      {children}
    </div>
  );
}

/** 라벨이 위에 붙는 폼 묶음 */
export function Field({ label, children, gap = 10 }: { label: ReactNode; children: ReactNode; gap?: number }) {
  return (
    <section className="ds-field" style={{ gap }}>
      <div className="label t-heading-s">{label}</div>
      {children}
    </section>
  );
}

/** WF/Placeholder — 이미지·지도 자리 */
export function Placeholder({ label, height = 140 }: { label: string; height?: number }) {
  return (
    <div className="ds-placeholder t-body-s" style={{ height }}>
      {label}
    </div>
  );
}

/** WF/Trend Chip — 상승 표시 (위 삼각형 + 값) */
export function TrendChip({ value }: { value: string }) {
  // "-12%" 는 하락: 삼각형을 뒤집고 앞의 - 를 뗀다. "–"(비교 값 없음)는 삼각형 없이
  const down = value.startsWith("-");
  const none = !/\d/.test(value);
  return (
    <span className="ds-trend t-label-xs-md">
      {!none && <img src={icons["trend-up"]} width={11} height={8} alt={down ? "하락" : "상승"} style={down ? { transform: "rotate(180deg)" } : undefined} />}
      {down ? value.slice(1) : value}
    </span>
  );
}

/** WF/Chat Bubble — From=Other|Me. 상대 말풍선만 왼쪽에 아바타(28)를 둔다. 최대 폭 240px, 줄바꿈(\n) 유지 */
export function ChatBubble({ from, message, time, avatar }: { from: "other" | "me"; message: string; time?: string; avatar?: ReactNode }) {
  return (
    <div className={cx("ds-chat-bubble", from)}>
      {from === "other" && avatar}
      <p className="bubble t-body-s">{message}</p>
      {time && <span className="time t-label-xs-md">{time}</span>}
    </div>
  );
}

/* ── 조합 컴포넌트 ────────────────────────────────── */

/** WF/Segmented — Active=Left|Right */
export function Segmented<T extends string>({ options, value, onChange }: { options: [T, T]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="ds-segmented" role="tablist">
      {options.map((o) => (
        <button key={o} role="tab" aria-selected={o === value} className={cx(o === value ? "on t-heading-s" : "t-body-s")} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/** 기본 급여 + 추가 보상 | 총 보상 — 절취선이 있는 연한 초록 티켓 (Shift Card 안 Pay) */
export function PayBox({ base, extra, total }: { base: string; extra: string; total: string }) {
  return (
    <div className="ds-pay t-label-xs-md">
      <div className="breakdown">
        <div className="line">
          <span className="k">기본 급여</span>
          <span className="v">{base}</span>
        </div>
        <div className="line">
          <span className="k">추가 보상</span>
          <span className="v">{extra}</span>
        </div>
      </div>
      <span className="tear" aria-hidden />
      <div className="sum">
        <span className="k">총 보상</span>
        <span className="total">{total}</span>
      </div>
      <img src={icons["notch-top"]} className="notch top" alt="" />
      <img src={icons["notch-bottom"]} className="notch bottom" alt="" />
    </div>
  );
}

/** WF/Offer Card — 보상 협상 카드. 상대 제안은 왼쪽, 내 제안은 오른쪽. 만료되면 흐려진다 */
export type Offer = {
  from: "me" | "other";
  status: "pending" | "expired" | "accepted";
  who: string;
  at: string;
  kind: string;
  amount: number;
  /** 예: "내 제안과 −5,000원 차이" — 부호는 signedWon으로 붙인다 */
  delta?: string;
  /** 요청 사항. 없으면 구분선까지 함께 숨긴다 */
  request?: string;
};
export { signedWon };
export function OfferCard({ offer: o }: { offer: Offer }) {
  const status = o.status === "expired" ? "만료" : o.status === "accepted" ? "합의했어요" : o.from === "other" ? "응답 필요" : "상대 답을 기다려요";
  return (
    <article className={cx("ds-offer", o.from, o.status)}>
      <div className="head">
        <Icon name="person-filled" />
        <div className="meta">
          <span className="t-heading-s c-strong">{o.who}</span>
          <span className="bar" aria-hidden />
          <span className="t-label-xs c-alt">{o.at}</span>
        </div>
        <span className="status t-label-xs-md">{status}</span>
      </div>
      <div className="price">
        <p className="t-label-xs-md c-alt">{o.kind}</p>
        <div className="amount-row">
          <p className={cx("amount", o.status === "expired" ? "t-heading-m" : "t-heading-xl")}>{signedWon(o.amount)}원</p>
          {o.delta && <p className="delta t-label-xs-md">{o.delta}</p>}
        </div>
      </div>
      {o.request && (
        <div className="request">
          <p className="label t-label-xs-md c-alt">
            <Icon name="chat-bubble-filled" size={20} />
            요청 사항
          </p>
          <p className="text t-body-s">{o.request}</p>
        </div>
      )}
    </article>
  );
}

/** WF/Shift Card — 대타 공고 카드 */
export type Shift = {
  id: string;
  category: string;
  negotiable?: boolean;
  deadline: string;
  store: string;
  time: string;
  breakTime: string;
  location: string;
  distance: string;
  base: string;
  extra: string;
  total: string;
  applicants: string;
  bidInfo: string[];
  /** 가게 좌표 (거리 계산·지도). 없으면 null */
  lat?: number | null;
  lng?: number | null;
};
export function ShiftCard({ shift, to }: { shift: Shift; to?: string }) {
  const inner = (
    <>
      <div className="ds-row" style={{ gap: 6 }}>
        <Badge>{shift.category}</Badge>
        {shift.negotiable && <Badge tone="mint">협상 가능</Badge>}
        <span style={{ flex: 1 }} />
        <Icon name="christmas-clock" size={18} />
        <span className="t-label-xs-md c-primary">{shift.deadline}</span>
      </div>
      <p className="t-heading-s c-strong">{shift.store}</p>
      <div className="ds-stack" style={{ gap: 4 }}>
        <Meta icon="calendar-clock-filled" items={[shift.time, shift.breakTime]} />
        <Meta icon="location-filled" items={[shift.location, shift.distance].filter(Boolean)} />
      </div>
      <PayBox base={shift.base} extra={shift.extra} total={shift.total} />
      <div className="ds-row">
        <div className="ds-row" style={{ flex: 1, gap: 4 }}>
          <Icon name="group-filled" size={18} />
          <span className="t-body-xs c-alt">{shift.applicants}</span>
        </div>
        <div className="ds-row" style={{ gap: 4 }}>
          <Icon name="lock-filled" size={18} />
          <Meta items={shift.bidInfo} className="t-body-xs c-alt" />
        </div>
      </div>
    </>
  );
  return to ? (
    <Link to={to} className="ds-card ds-shift">
      {inner}
    </Link>
  ) : (
    <div className="ds-card ds-shift">{inner}</div>
  );
}

/** WF/Info Row — 라벨 · 값 */
export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="ds-info-row">
      <span className="k t-body-s">{label}</span>
      <span className="v t-body-s">{value}</span>
    </div>
  );
}

/** WF/Toggle Row — 라벨 + 설명 + 스위치 */
export function ToggleRow({
  label,
  description,
  defaultOn = false,
  on: onProp,
  onChange,
}: {
  label: string;
  description?: string;
  defaultOn?: boolean;
  /** 제어 모드: on + onChange */
  on?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [onState, setOnState] = useState(defaultOn);
  const on = onProp ?? onState;
  const setOn = (v: boolean) => {
    setOnState(v);
    onChange?.(v);
  };
  return (
    <div className="ds-toggle-row">
      <div className="txt">
        <span className="t-heading-s c-normal">{label}</span>
        {description && <span className="t-body-xs c-alt">{description}</span>}
      </div>
      <button type="button" role="switch" aria-checked={on} className={cx("ds-switch", on && "on")} onClick={() => setOn(!on)} />
    </div>
  );
}

/** WF/Role Card — 회원가입 역할 선택 */
export function RoleCard({ avatar, title, description, selected, onSelect }: { /** 44px 캐릭터 */ avatar: ReactNode; title: string; description: string; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className={cx("ds-role-card", selected && "on")} onClick={onSelect}>
      {avatar}
      <span className="txt">
        <strong className="t-heading-m c-strong">{title}</strong>
        <span className="t-body-xs c-alt">{description}</span>
      </span>
      <span className={cx("ds-radio", selected && "on")} />
    </button>
  );
}

/**
 * 시간 막대 (S05 근무 가능 시간 선택 · S14 근무 가능 시간 보기).
 * 6시~24시를 1시간 칸 18개로 보여준다. readOnly가 아니면 끌어서 범위를 고른다.
 * range = [시작 시, 끝 시) 예: [10, 18] = 10:00–18:00
 */
export function HourTimeline({
  range,
  onChange,
  readOnly = false,
  from = 6,
  to = 24,
}: {
  range: [number, number];
  onChange?: (r: [number, number]) => void;
  readOnly?: boolean;
  from?: number;
  to?: number;
}) {
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const barRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);

  const hourAt = (clientX: number) => {
    const r = barRef.current!.getBoundingClientRect();
    const i = Math.floor(((clientX - r.left) / r.width) * hours.length);
    return from + Math.max(0, Math.min(hours.length - 1, i));
  };
  const update = (h: number) => {
    const a = anchor.current!;
    onChange?.([Math.min(a, h), Math.max(a, h) + 1]);
  };

  const pct = (h: number) => `${((h - from) / hours.length) * 100}%`;
  return (
    <div className={cx("ds-timeline", readOnly && "readonly")}>
      <div
        ref={barRef}
        className="bar"
        onPointerDown={
          readOnly
            ? undefined
            : (e) => {
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                anchor.current = hourAt(e.clientX);
                update(anchor.current);
              }
        }
        onPointerMove={readOnly ? undefined : (e) => anchor.current !== null && update(hourAt(e.clientX))}
        onPointerUp={() => (anchor.current = null)}
      >
        {hours.map((h) => (
          <span key={h} className={cx("cell", h >= range[0] && h < range[1] && "on")} title={`${h}시`} />
        ))}
        {!readOnly && (
          <>
            <span className="handle" style={{ left: pct(range[0]) }} />
            <span className="handle" style={{ left: pct(range[1]) }} />
          </>
        )}
      </div>
      <div className="scale t-label-xs-md">
        <span>{from}시</span>
        <span>12시</span>
        <span>18시</span>
        <span>{to}시</span>
      </div>
    </div>
  );
}

/* ── 불러오는 중 · 비어 있음 · 오류 ─────────────────── */

/** 불러오는 중 (가운데 작은 글자) */
export function Loading({ label = "불러오는 중…" }: { label?: string }) {
  return (
    <p className="t-body-s c-assist" role="status" style={{ textAlign: "center", padding: "32px 0" }}>
      {label}
    </p>
  );
}

/** 비어 있음 */
export function Empty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <Card tone="alt" gap={8} className="ds-empty">
      <p className="t-heading-s c-strong">{title}</p>
      {description && <p className="t-body-xs c-alt">{description}</p>}
      {action}
    </Card>
  );
}

/** 오류 + 다시 시도 */
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card tone="red" gap={8}>
      <p className="t-body-s c-strong">{message}</p>
      {onRetry && (
        <Button variant="secondary" block={false} onClick={onRetry}>
          다시 불러오기
        </Button>
      )}
    </Card>
  );
}
