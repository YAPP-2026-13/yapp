// S02 필터 — Figma 34:206 (홈 위에 뜨는 바텀시트)
import { useRef, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { BottomSheet, Button, ChipGroup, Field, Input, MultiChipGroup, ToggleRow } from "../ds/index.ts";
import { api, type ShiftQuery } from "../lib/api.ts";
import { useMyLocation } from "../lib/geo.ts";
import { isMock } from "../lib/mockMode.ts";
import { goBack } from "../lib/nav.ts";
import { useQuery } from "../lib/query.ts";
import cancelIcon from "../assets/icons/s02-cancel.svg";
import thumbIcon from "../assets/icons/s02-range-thumb.svg";
import S01 from "./S01.tsx";
import S01B from "./S01B.tsx";
import S01L from "./S01L.tsx";
import "./S02.css";

// 어느 화면에서 열었는지 기억해, 시트 뒤에 원래 보던 화면을 깐다 (없으면 홈)
declare module "@tanstack/react-router" {
  interface HistoryState {
    filterFrom?: "workers" | "shifts";
  }
}

const TIMES = ["오전", "오후", "저녁", "종일"];
const CATEGORIES = ["카페", "음식점", "판매", "행사", "기타"];
const CAREERS = ["무관", "6개월 이상", "1년 이상"];
const SORTS = ["총 보상 높은 순", "시급순", "마감 임박순", "가까운 순"];
const DISTANCES = ["전체", "1km", "3km", "5km"];

/** 시간대 칩 → 슬라이더 범위 */
const TIME_RANGE: Record<string, [number, number]> = { 오전: [6, 12], 오후: [12, 20], 저녁: [18, 24], 종일: [6, 24] };
const CAREER_MONTHS: Record<string, number | undefined> = { 무관: undefined, "6개월 이상": 6, "1년 이상": 12 };
const SORT_KEY: Record<string, ShiftQuery["sort"]> = { "총 보상 높은 순": "total", 시급순: "hourly", "마감 임박순": "deadline", "가까운 순": "distance" };
/** 긴급 = 협상 마감이 6시간 안 */
export const URGENT_HOURS = 6;
const PAY_MIN = 30000;
const PAY_MAX = 150000;

const DEFAULTS = {
  time: ["오후"],
  hours: [12, 20] as [number, number],
  categories: ["카페", "판매"],
  pay: [50000, 120000] as [number, number],
  career: ["무관"],
  sort: ["총 보상 높은 순"],
  distance: ["전체"],
  extra: true,
  urgent: true,
};

const won = (n: number) => n.toLocaleString("ko-KR");
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S02() {
  const router = useRouter();
  const from = useRouterState({ select: (s) => s.location.state.filterFrom });

  const [time, setTime] = useState(DEFAULTS.time);
  const [hours, setHours] = useState(DEFAULTS.hours);
  const [categories, setCategories] = useState(DEFAULTS.categories);
  const [pay, setPay] = useState(DEFAULTS.pay);
  const [minTotal, setMinTotal] = useState("");
  const [career, setCareer] = useState(DEFAULTS.career);
  const [sort, setSort] = useState(DEFAULTS.sort);
  const [region, setRegion] = useState("");
  const [distance, setDistance] = useState(DEFAULTS.distance);
  const [extra, setExtra] = useState(DEFAULTS.extra);
  const [urgent, setUrgent] = useState(DEFAULTS.urgent);
  const { here } = useMyLocation();
  const pickTime = (v: string[]) => {
    setTime(v);
    if (v[0] && TIME_RANGE[v[0]]) setHours(TIME_RANGE[v[0]]!);
  };

  // 모든 조건을 서버(GET /shifts)가 거른다. "대타 N건 보기"도 같은 조건으로 센다.
  const radiusKm = distance[0] && distance[0] !== "전체" ? Number(distance[0].replace("km", "")) : undefined;
  const sortKey = SORT_KEY[sort[0] ?? ""] ?? "latest";
  const wholeDay = hours[0] <= 6 && hours[1] >= 24;
  const query: ShiftQuery = {
    region: region.trim() || undefined,
    category: categories.join(",") || undefined,
    minTotal: Number(minTotal.replace(/[^0-9]/g, "")) || undefined,
    startHour: wholeDay ? undefined : hours[0],
    endHour: wholeDay ? undefined : hours[1],
    minBase: pay[0] > PAY_MIN ? pay[0] : undefined,
    maxBase: pay[1] < PAY_MAX ? pay[1] : undefined,
    hasExtra: extra || undefined,
    career: CAREER_MONTHS[career[0] ?? "무관"],
    urgentHours: urgent ? URGENT_HOURS : undefined,
    near: radiusKm || sortKey === "distance" ? `${here.lat.toFixed(5)},${here.lng.toFixed(5)}` : undefined,
    radiusKm,
    sort: sortKey,
  };
  const count = useQuery(() => api.shiftCount(query), [JSON.stringify(query)]);
  const apply = (close: () => void) => {
    if (isMock()) return close();
    const search = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== ""));
    router.navigate({ to: "/shifts", search: search as never, replace: true });
  };

  const reset = () => {
    setTime(DEFAULTS.time);
    setHours(DEFAULTS.hours);
    setCategories(DEFAULTS.categories);
    setPay(DEFAULTS.pay);
    setMinTotal("");
    setCareer(DEFAULTS.career);
    setSort(DEFAULTS.sort);
    setRegion("");
    setDistance(DEFAULTS.distance);
    setExtra(DEFAULTS.extra);
    setUrgent(DEFAULTS.urgent);
  };

  return (
    <BottomSheet
      label="필터"
      className="s02-sheet"
      backdrop={from === "workers" ? <S01B /> : from === "shifts" ? <S01L /> : <S01 />}
      onClosed={() => goBack(router, from === "workers" ? "/workers" : from === "shifts" ? "/shifts" : "/")}
      header={(close) => (
        <>
          <div className="s02-handle" />
          <div className="s02-title">
            <h2 className="t-heading-l c-strong">필터</h2>
            <button className="s02-close" aria-label="닫기" onClick={close}>
              <img src={cancelIcon} width={24} height={24} alt="" />
            </button>
          </div>
        </>
      )}
      footer={(close) => (
        <>
          <Button variant="secondary" block={false} className="s02-reset" onClick={reset}>
            초기화
          </Button>
          <Button onClick={() => apply(close)}>대타 {count.data ?? "-"}건 보기</Button>
        </>
      )}
    >
      <Field label="지역">
        <Input placeholder="성수동, 화양동 외 1곳 (3km 이내)" value={region} onChange={(e) => setRegion(e.target.value)} />
        <ChipGroup options={DISTANCES} value={distance} onChange={setDistance} />
      </Field>

      <Field label="근무 시간 (12/25)">
        <ChipGroup options={TIMES} value={time} onChange={pickTime} />
        <RangeSlider
          min={6}
          max={24}
          step={1}
          value={hours}
          onChange={(v) => {
            setHours(v);
            setTime([]);
          }}
          label={`${hh(hours[0])} – ${hh(hours[1])}`}
          hint={`${hours[1] - hours[0]}시간`}
          minLabel="06:00"
          maxLabel="24:00"
        />
      </Field>

      <Field label="업종">
        <MultiChipGroup options={CATEGORIES} value={categories} onChange={setCategories} />
      </Field>

      <Field label="보상">
        <RangeSlider
          min={30000}
          max={150000}
          step={5000}
          value={pay}
          onChange={setPay}
          label={`${won(pay[0])} – ${won(pay[1])}원`}
          hint="기본 급여"
          minLabel="30,000원"
          maxLabel="150,000원+"
        />
        <Input
          label="최소 총 보상"
          placeholder="90,000"
          suffix="원 이상"
          inputMode="numeric"
          value={minTotal}
          onChange={(e) => setMinTotal(e.target.value)}
        />
        <ToggleRow label="추가 보상 있는 대타만" on={extra} onChange={setExtra} />
      </Field>

      <Field label="경력">
        <ChipGroup options={CAREERS} value={career} onChange={setCareer} />
      </Field>

      <ToggleRow label="긴급 요청만 보기" description={`협상이 ${URGENT_HOURS}시간 안에 마감되는 요청`} on={urgent} onChange={setUrgent} />

      <Field label="정렬">
        <ChipGroup options={SORTS} value={sort} onChange={setSort} />
      </Field>
    </BottomSheet>
  );
}

/** WF/Range Slider — 두 손잡이로 최소·최대 범위를 고른다. */
function RangeSlider({
  min,
  max,
  step,
  value,
  onChange,
  label,
  hint,
  minLabel,
  maxLabel,
}: {
  min: number;
  max: number;
  step: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
  label: string;
  hint: string;
  minLabel: string;
  maxLabel: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<0 | 1 | null>(null);
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  const valueAt = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    return Math.round((min + ratio * (max - min)) / step) * step;
  };
  const move = (clientX: number) => {
    const v = valueAt(clientX);
    const i = dragging.current;
    if (i === 0) onChange([Math.min(v, value[1] - step), value[1]]);
    if (i === 1) onChange([value[0], Math.max(v, value[0] + step)]);
  };

  return (
    <div className="s02-range">
      <div className="s02-range-value">
        <span className="t-heading-s c-strong">{label}</span>
        <span className="t-label-xs-md c-alt">{hint}</span>
      </div>
      <div
        ref={trackRef}
        className="s02-range-track"
        onPointerDown={(e) => {
          const v = valueAt(e.clientX);
          dragging.current = Math.abs(v - value[0]) <= Math.abs(v - value[1]) ? 0 : 1;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          move(e.clientX);
        }}
        onPointerMove={(e) => dragging.current !== null && move(e.clientX)}
        onPointerUp={() => (dragging.current = null)}
      >
        <span className="rail" />
        <span className="range" style={{ left: `${pct(value[0])}%`, right: `${100 - pct(value[1])}%` }} />
        {value.map((v, i) => (
          <span key={i} className="thumb" style={{ left: `${pct(v)}%` }}>
            <img src={thumbIcon} width={40} height={40} alt="" />
          </span>
        ))}
      </div>
      <div className="s02-range-scale t-label-xs-md c-alt">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}
