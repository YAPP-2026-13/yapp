// S01-B 홈 · 근무 가능 인력 — Figma 38:587
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
// GET /workers?region&date&startHour&endHour&field (로그인 필요). 요청자 역할의 홈. 칩을 누르면 다시 불러온다.
import { AppBar, BottomNav, Button, Chip, Empty, ErrorBox, Icon, Loading, Meta, Screen, SectionTitle, Segmented } from "../ds/index.ts";
import { filterFromChips, workersApi } from "../lib/api.workers.ts";
import { useQuery } from "../lib/query.ts";
import { useMe } from "../lib/session.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { AlarmLink } from "./_alarm.tsx";
import "./S01B.css";

const FILTERS = ["성수동 3km", "12/25 오후", "카페", "긴급 가능"];

export default function S01B() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"대타 찾기" | "근무자 찾기">("근무자 찾기");
  const [filters, setFilters] = useState<string[]>(["성수동 3km"]);
  const q = useQuery(() => workersApi.list(filterFromChips(filters)), [filters.join("|")]);
  const { me } = useMe();

  return (
    <Screen bg="home">
      <AppBar title="SOLO EXCHANGE" brand action={<AlarmLink />} />
      <main className="ds-body">
        <Segmented
          options={["대타 찾기", "근무자 찾기"]}
          value={tab}
          onChange={(v) => {
            setTab(v);
            if (v === "대타 찾기") navigate({ to: "/" });
          }}
        />

        <div className="s01b-filters">
          <button className="icon-btn" aria-label="필터" onClick={() => navigate({ to: "/filter" })}>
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

        <SectionTitle title={`크리스마스에 일할 수 있는 ${q.data?.total ?? "-"}명`} action="희망 시급순" />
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
          <div className="ds-row" style={{ gap: 12 }}>
            <div className="ds-stack" style={{ flex: 1, gap: 4 }}>
              <p className="t-heading-s c-strong">나도 크리스마스에 일할 수 있어요</p>
              <p className="t-body-xs c-alt">가능 시간을 등록하면 사장님과 알바생이 먼저 제안해요.</p>
            </div>
            <Icon name="money-candle" size={28} className="s01b-candle" />
          </div>
          <Button variant="secondary" onClick={() => navigate({ to: "/availability" })}>
            근무 가능 시간 등록
          </Button>
        </div>}
      </main>
      <BottomNav active="home" />
    </Screen>
  );
}
