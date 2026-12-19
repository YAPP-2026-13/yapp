// S02 필터 — Figma 34:206 (홈 위에 뜨는 바텀시트)
import { useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Button, ChipGroup, Field, Input, MultiChipGroup, Screen, ToggleRow } from "../ds/index.ts";
import { api, type ShiftQuery } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useQuery } from "../lib/query.ts";
import cancelIcon from "../assets/icons/s02-cancel.svg";
import thumbIcon from "../assets/icons/s02-range-thumb.svg";
import "./S02.css";

const TIMES = ["오전", "오후", "저녁", "종일"];
const CATEGORIES = ["카페", "음식점", "판매", "행사", "기타"];
const CAREERS = ["무관", "6개월 이상", "1년 이상"];
const SORTS = ["총 보상 높은 순", "시급순", "마감 임박순", "가까운 순"];

const DEFAULTS = {
  time: ["오후"],
  hours: [12, 20] as [number, number],
  categories: ["카페", "판매"],
  pay: [50000, 120000] as [number, number],
  career: ["무관"],
  sort: ["총 보상 높은 순"],
};

const won = (n: number) => n.toLocaleString("ko-KR");
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S02() {
  const router = useRouter();
  const close = () => router.history.back();

  const [time, setTime] = useState(DEFAULTS.time);
  const [hours, setHours] = useState(DEFAULTS.hours);
  const [categories, setCategories] = useState(DEFAULTS.categories);
  const [pay, setPay] = useState(DEFAULTS.pay);
  const [minTotal, setMinTotal] = useState("");
  const [career, setCareer] = useState(DEFAULTS.career);
  const [sort, setSort] = useState(DEFAULTS.sort);
  const [resetKey, setResetKey] = useState(0);

  // 서버가 거르는 조건: 업종·총 보상 최소·정렬 (나머지는 아직 화면에만)
  const query: ShiftQuery = {
    category: categories.join(",") || undefined,
    minTotal: Number(minTotal.replace(/[^0-9]/g, "")) || undefined,
    sort: sort[0] === "총 보상 높은 순" ? "total" : sort[0] === "마감 임박순" ? "deadline" : "latest",
  };
  const count = useQuery(() => api.shiftCount(query), [JSON.stringify(query)]);
  const apply = () => {
    if (isMock()) return close();
    router.navigate({ to: "/shifts", search: { category: query.category, minTotal: query.minTotal, sort: query.sort } as never });
  };

  const reset = () => {
    setTime(DEFAULTS.time);
    setHours(DEFAULTS.hours);
    setCategories(DEFAULTS.categories);
    setPay(DEFAULTS.pay);
    setMinTotal("");
    setCareer(DEFAULTS.career);
    setSort(DEFAULTS.sort);
    setResetKey((k) => k + 1); // ToggleRow(비제어)도 처음 상태로
  };

  return (
    <Screen>
      <div className="s02-dim" onClick={close}>
        <section className="s02-sheet" role="dialog" aria-label="필터" onClick={(e) => e.stopPropagation()}>
          <div className="s02-handle" />
          <div className="s02-title">
            <h2 className="t-heading-l c-strong">필터</h2>
            <button className="s02-close" aria-label="닫기" onClick={close}>
              <img src={cancelIcon} width={24} height={24} alt="" />
            </button>
          </div>

          <Input label="지역" placeholder="성수동, 화양동 외 1곳 (3km 이내)" />

          <Field label="근무 시간 (12/25)">
            <ChipGroup options={TIMES} value={time} onChange={setTime} />
            <RangeSlider
              min={6}
              max={24}
              step={1}
              value={hours}
              onChange={setHours}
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
              label="총 보상 최소"
              placeholder="90,000"
              suffix="원 이상"
              inputMode="numeric"
              value={minTotal}
              onChange={(e) => setMinTotal(e.target.value)}
            />
            <ToggleRow key={`extra-${resetKey}`} label="추가 보상 있는 대타만" defaultOn />
          </Field>

          <Field label="경력">
            <ChipGroup options={CAREERS} value={career} onChange={setCareer} />
          </Field>

          <ToggleRow key={`urgent-${resetKey}`} label="긴급 요청만 보기" description="바로 근무 가능한 요청" defaultOn />

          <Field label="정렬">
            <ChipGroup options={SORTS} value={sort} onChange={setSort} />
          </Field>

          <div className="s02-actions">
            <Button variant="secondary" block={false} className="s02-reset" onClick={reset}>
              초기화
            </Button>
            <Button onClick={apply}>대타 {count.data ?? "-"}건 보기</Button>
          </div>
        </section>
      </div>
    </Screen>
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
