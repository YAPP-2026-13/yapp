// Figma 아이콘(DDOK Multicolor Icon 등)을 SVG 그대로 쓴다. 색이 들어간 SVG라 <img>로 넣는다.
import addCircleFilled from "../assets/icons/add-circle-filled.svg";
import arrowLeft from "../assets/icons/arrow-left.svg";
import bell from "../assets/icons/bell.svg";
import alarmFilled from "../assets/icons/alarm-filled.svg";
import assignment from "../assets/icons/assignment.svg";
import assignmentFilled from "../assets/icons/assignment-filled.svg";
import calendarClockFilled from "../assets/icons/calendar-clock-filled.svg";
import chatBubble from "../assets/icons/chat-bubble.svg";
import chatBubbleFilled from "../assets/icons/chat-bubble-filled-20.svg";
import chatBubbleFilled24 from "../assets/icons/chat-bubble-filled.svg";
import chevronRight from "../assets/icons/chevron-right.svg";
import chevronRight20 from "../assets/icons/chevron-right-20.svg";
import christmasClock from "../assets/icons/christmas-clock.svg";
import clock from "../assets/icons/clock.svg";
import flame from "../assets/icons/flame.svg";
import groupFilled from "../assets/icons/group-filled.svg";
import homeActive from "../assets/icons/home-active.svg";
import homeFilled from "../assets/icons/home-filled.svg";
import legendDotLime from "../assets/icons/legend-dot-lime.svg";
import legendDotRed from "../assets/icons/legend-dot-red.svg";
import lightning from "../assets/icons/lightning.svg";
import locationFilled from "../assets/icons/location-filled.svg";
import lock from "../assets/icons/lock.svg";
import lockFilled from "../assets/icons/lock-filled.svg";
import moneyCandle from "../assets/icons/money-candle.svg";
import notchBottom from "../assets/icons/notch-bottom.svg";
import notchTop from "../assets/icons/notch-top.svg";
import person from "../assets/icons/person.svg";
import personFilled from "../assets/icons/person-filled.svg";
import trendUp from "../assets/icons/trend-up.svg";
import tune from "../assets/icons/tune.svg";
import wallet from "../assets/icons/wallet.svg";

export const icons = {
  "add-circle-filled": addCircleFilled,
  "arrow-left": arrowLeft,
  bell,
  "alarm-filled": alarmFilled,
  assignment,
  "assignment-filled": assignmentFilled,
  "calendar-clock-filled": calendarClockFilled,
  "chat-bubble": chatBubble,
  "chat-bubble-filled": chatBubbleFilled,
  "chat-bubble-filled-24": chatBubbleFilled24,
  person,
  "person-filled": personFilled,
  "chevron-right": chevronRight,
  "chevron-right-20": chevronRight20,
  "christmas-clock": christmasClock,
  clock,
  flame,
  "group-filled": groupFilled,
  "home-active": homeActive,
  "home-filled": homeFilled,
  "legend-dot-lime": legendDotLime,
  "legend-dot-red": legendDotRed,
  lightning,
  "location-filled": locationFilled,
  lock,
  "lock-filled": lockFilled,
  "money-candle": moneyCandle,
  "notch-bottom": notchBottom,
  "notch-top": notchTop,
  "trend-up": trendUp,
  tune,
  wallet,
} as const;

export type IconName = keyof typeof icons;

type IconProps = { name: IconName; size?: number; className?: string; alt?: string; tint?: boolean };

/**
 * tint=false(기본): Figma 색 그대로.
 * tint=true: 단색 아이콘을 글자색(currentColor)으로 칠한다. 하단 탭 활성/비활성처럼 색만 바뀌는 곳에 쓴다.
 */
export function Icon({ name, size = 24, className, alt = "", tint = false }: IconProps) {
  if (tint) {
    const url = `url("${icons[name]}")`;
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        className={className}
        style={{ width: size, height: size, flex: "none", display: "inline-block", backgroundColor: "currentColor", maskImage: url, WebkitMaskImage: url, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}
      />
    );
  }
  return <img src={icons[name]} width={size} height={size} alt={alt} className={className} style={{ flex: "none" }} />;
}
