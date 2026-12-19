// S01-L 대타 전체 목록 — Figma 214:3348 (S01 '전체보기'에서 진입)
// S02 필터에서 오면 ?category=카페,판매&startHour=12&endHour=20&hasExtra=true&urgentHours=6&sort=total … 이 붙는다 (모두 서버가 거른다).
import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { AppBar, Chip, Empty, ErrorBox, Icon, Loading, MapView, Screen, ShiftCard } from "../ds/index.ts";
import { api, type ShiftQuery } from "../lib/api.ts";
import { hasCoords, useMyLocation, withDistance } from "../lib/geo.ts";
import { useQuery } from "../lib/query.ts";
import "./S01.css";

const SORTS = ["마감 임박순", "총 보상순", "시급순", "가까운 순"] as const;
type SortLabel = (typeof SORTS)[number];
const SORT_KEY: Record<SortLabel, NonNullable<ShiftQuery["sort"]>> = { "마감 임박순": "deadline", "총 보상순": "total", 시급순: "hourly", "가까운 순": "distance" };
const SORT_LABEL = Object.fromEntries(Object.entries(SORT_KEY).map(([k, v]) => [v, k])) as Record<string, SortLabel>;

type Search = Record<string, string | number | boolean | undefined>;
const num = (v: Search[string]) => (v === undefined || v === "" ? undefined : Number(v));
const str = (v: Search[string]) => (v === undefined || v === "" ? undefined : String(v));

export default function S01L() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as Search;
  const [sort, setSort] = useState<SortLabel>(SORT_LABEL[String(search.sort)] ?? "마감 임박순");
  const { here } = useMyLocation();
  const sortKey = SORT_KEY[sort];
  const radiusKm = num(search.radiusKm);
  // S02 에서 넘어온 조건을 그대로 서버에 보낸다. 가까운 순·거리 필터는 내 위치를 붙인다.
  const query: ShiftQuery = {
    region: str(search.region),
    category: str(search.category),
    minTotal: num(search.minTotal),
    negotiable: !!search.negotiable,
    startHour: num(search.startHour),
    endHour: num(search.endHour),
    minBase: num(search.minBase),
    maxBase: num(search.maxBase),
    hasExtra: search.hasExtra === true || search.hasExtra === "true" || undefined,
    minExtra: num(search.minExtra),
    career: num(search.career),
    urgentHours: num(search.urgentHours),
    radiusKm,
    near: radiusKm || sortKey === "distance" ? `${here.lat.toFixed(5)},${here.lng.toFixed(5)}` : undefined,
    sort: sortKey,
  };
  const q = useQuery(() => api.shifts(query), [JSON.stringify(query)]);
  const [mapView, setMapView] = useState(false);
  const list = (q.data?.list ?? []).map((s) => withDistance(s, here));
  const pins = [...new Map(list.flatMap((s) => (hasCoords(s) ? [[s.id, { ...s, lat: s.lat, lng: s.lng }] as const] : []))).values()];
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const man = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  const chips = [
    query.region,
    radiusKm ? `${radiusKm}km 이내` : null,
    query.category?.split(",").join("·"),
    query.startHour !== undefined || query.endHour !== undefined ? `${hh(query.startHour ?? 0)}–${hh(query.endHour ?? 24)}` : null,
    query.minBase || query.maxBase ? `기본 ${query.minBase ? man(query.minBase) : ""}–${query.maxBase ? man(query.maxBase) : ""}` : null,
    query.minTotal ? `총 ${man(query.minTotal)} 이상` : null,
    query.hasExtra ? "추가 보상 있음" : null,
    query.career !== undefined ? `경력 ${query.career >= 12 ? `${query.career / 12}년` : `${query.career}개월`} 이하 요구` : null,
    query.urgentHours ? "긴급" : null,
  ].filter(Boolean) as string[];
  return (
    <Screen bg="alt">
      <AppBar title="곧 마감되는 대타" back />
      <main className="ds-body" style={{ gap: 16 }}>
        <div className="s01-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter", state: { filterFrom: "shifts" } })}>
            <Icon name="tune" />
          </button>
          {chips.length ? (
            chips.map((c) => <Chip key={c} label={c} selected onClick={() => navigate({ to: "/filter" })} />)
          ) : (
            <>
              <Chip label="성수동 외 2" selected />
              <Chip label="12/25 오후" />
              <Chip label="카페" />
              <Chip label="총 보상순" />
            </>
          )}
        </div>
        <div className="ds-row" style={{ justifyContent: "space-between" }}>
          <p className="t-heading-s c-strong">전체 {q.data?.total ?? "-"}건</p>
          <button
            className="t-label-xs-md c-strong s01l-map-toggle"
            aria-pressed={mapView}
            onClick={() => setMapView((v) => !v)}
          >
            <Icon name={mapView ? "assignment" : "location-filled"} size={16} />
            {mapView ? "목록으로 보기" : "지도로 보기"}
          </button>
          <button
            className="t-body-xs c-alt"
            style={{ border: 0, background: "none", cursor: "pointer" }}
            onClick={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]!)}
          >
            {sort} ▾
          </button>
        </div>
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : !q.data ? (
          <Loading />
        ) : q.data.list.length === 0 ? (
          <Empty title="조건에 맞는 대타가 없어요" description="필터를 바꿔 보세요." />
        ) : mapView ? (
          <MapView
            center={here}
            zoom={14}
            height={460}
            fit
            markers={[
              { id: "me", lat: here.lat, lng: here.lng, tone: "lime" as const },
              ...pins.map((s) => ({
                id: s.id,
                lat: s.lat,
                lng: s.lng,
                label: s.total,
                onClick: () => navigate({ to: "/shifts/$shiftId", params: { shiftId: s.id } }),
              })),
            ]}
          />
        ) : (
          list.map((s, i) => <ShiftCard key={`${s.id}-${i}`} shift={s} to={`/shifts/${s.id}`} />)
        )}
      </main>
    </Screen>
  );
}
