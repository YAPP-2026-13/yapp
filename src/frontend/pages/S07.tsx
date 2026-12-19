// S07 지원자 목록 · A04 지원자 리스팅 — Figma 36:379
// GET /shifts/:id + /shifts/:id/bids?sort. shift:<id> 이벤트(새 지원·철회·역제안·사장님 승인)가 오면 다시 부른다.
import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, ChipGroup, CtaBar, Empty, Icon, Meta, Screen } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { Applicant } from "../mocks/bids.ts";
import { CHAR_CROP } from "./_charAvatar.tsx";
import { Pending } from "./_pending.tsx";
import soloGroupIcon from "../assets/icons/solo-group.svg";
import waitingPersonIcon from "../assets/icons/waiting-person.svg";
import confirmIcon from "../assets/icons/confirm.svg";
import infoIcon from "../assets/icons/info-filled.svg";
import avatarSheet from "../assets/img/avatar-characters.png";
import "./S07.css";

const SORTS = ["추가 보상 낮은 순", "경력순", "최근 지원 순", "승인 완료 순"];

/** WF/Avatar Character — 캐릭터 시트 한 장을 잘라 쓴다 (Figma crop 값 그대로) */
type Crop = { left: number; top: number };
export const CROPS = Object.fromEntries(Object.entries(CHAR_CROP).map(([k, [left, top]]) => [k, { left, top }])) as Record<keyof typeof CHAR_CROP, Crop> & {
  rudolph: Crop;
};
CROPS.rudolph = CROPS.reindeer;

const SORT_KEY: Record<string, "amount" | "latest" | "approved"> = {
  "추가 보상 낮은 순": "amount",
  경력순: "latest",
  "최근 지원 순": "latest",
  "승인 완료 순": "approved",
};

export function CharacterAvatar({ crop, size }: { crop: Crop; size: number }) {
  return (
    <span className="s07-avatar" style={{ width: size, height: size }}>
      <img src={avatarSheet} alt="" style={{ left: `${crop.left}%`, top: `${crop.top}%` }} />
    </span>
  );
}

export default function S07() {
  const navigate = useNavigate();
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const [sort, setSort] = useState([SORTS[0]!]);
  const q = useQuery(() => api.applicants(shiftId, SORT_KEY[sort[0]!] ?? "latest"), [shiftId, sort[0]]);
  useTopic(useMe().me ? `shift:${shiftId}` : null, () => q.reload());
  const v = q.data;
  if (!v) return <Pending q={q} title="지원자 목록" />;

  return (
    <Screen>
      <AppBar title="지원자 목록" back />
      <Body>
        <section className="ds-stack" style={{ gap: 6 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <Badge tone="mint">{v.statusBadge}</Badge>
            <Badge>{v.deadline}</Badge>
          </div>
          <Meta items={v.title} className="t-heading-m c-strong" />
          <div className="ds-stack" style={{ gap: 2 }}>
            <Meta items={v.terms} className="t-body-xs c-alt" />
            <p className="t-body-xs c-alt">{v.deadlineAt}</p>
          </div>
        </section>

        <section className="ds-card s07-stats">
          <div className="s07-funnel">
            <Stat icon={soloGroupIcon} value={`${v.counts.total}명`} label="지원자" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={waitingPersonIcon} value={`${v.counts.pending}명`} label="승인 대기" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={confirmIcon} value={`${v.counts.approved}명`} label="사장님 승인" done />
          </div>
          <div className="s07-caption">
            <img src={infoIcon} width={18} height={18} alt="" />
            <p className="t-body-xs c-neutral">사장님이 승인한 지원자 중에서 고를 수 있어요</p>
          </div>
        </section>

        <div className="s07-sort">
          <ChipGroup options={SORTS} value={sort} onChange={setSort} scroll />
        </div>

        <div className="ds-stack" style={{ gap: 12 }}>
          {v.applicants.length === 0 && <Empty title="아직 지원자가 없어요" description="새 지원이 오면 여기에 보여요." />}
          {v.applicants.map((a) => (
            <ApplicantCard key={a.id} a={a} shiftId={shiftId} />
          ))}
        </div>

        <p className="t-body-xs c-alt">제안 금액은 나에게만 보여요.<br />지원자끼리는 서로의 제안과 개인정보를 볼 수 없어요.<br />가장 낮은 금액을 자동으로 고르지 않아요.</p>
      </Body>
      <CtaBar hint="사장님이 승인한 지원자 중에서 고를 수 있어요">
        <Button onClick={() => navigate({ to: `/shifts/${shiftId}/share` })}>사장님에게 승인 요청하기</Button>
      </CtaBar>
    </Screen>
  );
}

function Stat({ icon, value, label, done = false }: { icon: string; value: string; label: string; done?: boolean }) {
  return (
    <div className="s07-stat">
      <span className={done ? "tile done" : "tile"}>
        <img src={icon} width={24} height={24} alt="" />
      </span>
      <p className={done ? "t-heading-l s07-done" : "t-heading-l c-strong"}>{value}</p>
      <p className="t-label-xs-md c-alt">{label}</p>
    </div>
  );
}

/** WF/Bid Card — 사장님 승인(Approved)일 때만 선택하기가 켜진다. */
function ApplicantCard({ a, shiftId }: { a: Applicant; shiftId: string }) {
  const navigate = useNavigate();
  const detail = `/applicants/${a.id}`;
  return (
    <article className="ds-card s07-card">
      <Link to={detail} className="s07-head">
        <CharacterAvatar crop={CROPS[a.avatar]} size={40} />
        <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <p className="t-heading-s c-strong">{a.name}</p>
            {a.noShow && <Badge tone="red">{a.noShow}</Badge>}
          </div>
          <Meta items={a.meta} className="t-body-xs c-alt" />
        </div>
        {a.approved ? <Badge tone="mint">사장님 승인</Badge> : <span className="ds-badge t-label-xs-md s07-badge-wait">승인 대기</span>}
      </Link>
      <div className="s07-offer">
        <span className="t-label-xs-md">희망 추가 보상</span>
        <span className="t-heading-m amount">{a.offer}</span>
      </div>
      <Meta items={a.notes} className="t-body-xs c-neutral" />
      <div className="s07-actions">
        <Button variant="secondary" onClick={() => navigate({ to: detail })}>
          협상하기
        </Button>
        {a.approved ? (
          <Button onClick={() => navigate({ to: `/shifts/${shiftId}/select` })}>선택하기</Button>
        ) : (
          <Button variant="secondary" disabled>
            승인 대기
          </Button>
        )}
      </div>
    </article>
  );
}
