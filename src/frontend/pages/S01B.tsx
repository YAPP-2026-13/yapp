// S01-B 홈 · 근무 가능 인력 — Figma 38:587
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
// GET /workers?region&date&startHour&endHour&field&urgent&sort (로그인 필요). 요청자 역할의 홈. 칩·정렬을 누르면 다시 불러온다.
// 역할을 요청자로 바꾼 근무자도 가능 시간을 공개했으면 보인다 (나 자신은 빠짐).
import { AppBar, BottomNav, Button, Fab, Chip, Empty, ErrorBox, Icon, Loading, Meta, Screen, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { filterFromChips, workersApi, type WorkerSort } from "../lib/api.workers.ts";
import { useQuery } from "../lib/query.ts";
import { useMe } from "../lib/session.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { AlarmLink } from "./_alarm.tsx";
import "./S01B.css";

const FILTERS = ["성수동 3km", "12/25 오후", "카페", "긴급 가능"];
const SORTS = ["희망 시급순", "평점·완료 거래순", "최근 업데이트순"] as const;
const SORT_KEY: Record<(typeof SORTS)[number], WorkerSort> = { "희망 시급순": "pay", "평점·완료 거래순": "rating", "최근 업데이트순": "recent" };

export default function S01B() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<string[]>(["성수동 3km"]);
  const [sort, setSort] = useState<(typeof SORTS)[number]>("희망 시급순");
  const q = useQuery(() => workersApi.list({ ...filterFromChips(filters), sort: SORT_KEY[sort] }), [filters.join("|"), sort]);
  const { me } = useMe();
  const isRequester = me?.role === "requester";
  // 위: 내가 올린 대타 (요청자만) / 아래: 근무 가능 인력
  const mine = useQuery(() => (isRequester ? api.myShifts() : Promise.resolve([])), [isRequester]);

  return (
    <Screen bg="home">
      <AppBar title="대타 클로스" brand action={<AlarmLink />} />
      <main className="ds-body">
        {isRequester && (
          <section className="ds-stack" style={{ gap: 8 }}>
            <SectionTitle title="내가 올린 대타" action="전체보기" onAction={() => navigate({ to: "/deals" })} />
            {mine.error && <ErrorBox message={mine.error.message} onRetry={mine.reload} />}
            {!mine.data && !mine.error && <Loading />}
            {mine.data?.length === 0 && (
              <Link to="/shifts/new" className="s01b-mine-empty t-body-s c-alt">
                아직 올린 대타가 없어요. <span className="c-primary">대타 구하기 →</span>
              </Link>
            )}
            {(mine.data ?? []).slice(0, 3).map((r) => (
              <Link key={r.id} to="/shifts/$shiftId/applicants" params={{ shiftId: r.id }} className="s01b-myshift">
                <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <p className="t-heading-s c-strong s01b-ellipsis">{r.store}</p>
                  <p className="t-body-xs c-alt s01b-ellipsis">{r.time}</p>
                </div>
                <div className="s01b-right">
                  <span className="s01b-status t-label-xs-md">{r.status}</span>
                  <p className="t-body-xs c-neutral">{r.applicants}</p>
                </div>
                <Icon name="chevron-right" />
              </Link>
            ))}
          </section>
        )}

        {isRequester && <div className="s01b-divider" />}

        <div className="s01b-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter", state: { filterFrom: "workers" } })}>
            <Icon name="tune" />
          </button>
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={f}
              selected={filters.includes(f)}
              onClick={() => setFilters((c) => (c.includes(f) ? c.filter((x) => x !== f) : [...c, f]))}
            />
          ))}
        </div>

        <SectionTitle
          title={`크리스마스에 일할 수 있는 ${q.data?.total ?? "-"}명`}
          action={sort}
          onAction={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]!)}
        />
        <div className="ds-stack">
          {q.error && <ErrorBox message={q.error.message} onRetry={q.reload} />}
          {!q.data && !q.error && <Loading />}
          {q.data?.list.length === 0 && <Empty title="아직 공개된 근무자가 없어요" />}
          {(q.data?.list ?? []).map((w) => (
            <Link key={w.id} to={`/workers/${w.id}`} className="s01b-worker">
              <CharAvatar character={w.character} size={40} />
              <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <p className="t-heading-s c-strong s01b-ellipsis">{w.name}</p>
                <Meta items={w.meta} className="t-body-xs c-alt" />
              </div>
              <div className="s01b-right">
                <p className="t-heading-s c-strong">{w.pay}</p>
                <p className="t-label-xs-md c-assist">{w.note}</p>
              </div>
            </Link>
          ))}
        </div>

        {me?.role !== "requester" && <div className="s01b-mine">
          <div className="ds-stack" style={{ gap: 4 }}>
            <p className="t-heading-s c-strong">나도 크리스마스에 일할 수 있어요</p>
            <p className="t-body-xs c-neutral">
              가능 시간을 등록하면
              <br />
              사장님과 알바생이 먼저 제안해요.
            </p>
          </div>
          <Button variant="secondary" onClick={() => navigate({ to: "/availability" })}>
            가능 시간 등록하기
          </Button>
        </div>}
      </main>
      {me?.role === "requester" && <Fab to="/shifts/new" label="대타 구하기" />}
      <BottomNav active="home" />
    </Screen>
  );
}
