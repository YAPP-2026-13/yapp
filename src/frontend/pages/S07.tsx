// S07 지원자 목록 · A04 지원자 리스팅 — Figma 36:379
import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, ChipGroup, CtaBar, Icon, Meta, Screen } from "../ds/index.ts";
import soloGroupIcon from "../assets/icons/solo-group.svg";
import waitingPersonIcon from "../assets/icons/waiting-person.svg";
import confirmIcon from "../assets/icons/confirm.svg";
import infoIcon from "../assets/icons/info-filled.svg";
import { CharAvatar } from "./_charAvatar.tsx";
import { approvedIds, selectApplicant } from "../mocks/demo.ts";
import { APPLICANTS, type Applicant } from "../mocks/people.ts";
import "./S07.css";

const SORTS = ["추가 보상 낮은 순", "경력순", "최근 지원 순", "승인 완료 순"];

const ORDER = ["a4", "a2", "a1", "a3"]; // 추가 보상 낮은 순
const LIST = ORDER.map((id) => APPLICANTS.find((a) => a.id === id)!);

export default function S07() {
  const navigate = useNavigate();
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const approved = approvedIds(["a2"]);
  const [sort, setSort] = useState([SORTS[0]!]);

  return (
    <Screen>
      <AppBar title="지원자 목록" back />
      <Body>
        <section className="ds-stack" style={{ gap: 6 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <Badge tone="mint">경매 진행 중</Badge>
            <Badge>마감까지 3시간</Badge>
          </div>
          <Meta items={["카페 소복 성수점", "12/25 10:00 – 18:00"]} className="t-heading-m c-strong" />
          <div className="ds-stack" style={{ gap: 2 }}>
            <Meta items={["기본 급여 75,000", "최초 추가 보상 +20,000", "협상 가능"]} className="t-body-xs c-alt" />
            <p className="t-body-xs c-alt">마감 12/24 22:00</p>
          </div>
        </section>

        <section className="ds-card s07-stats">
          <div className="s07-funnel">
            <Stat icon={soloGroupIcon} value={`${LIST.length}명`} label="지원자" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={waitingPersonIcon} value={`${LIST.length - approved.length}명`} label="승인 대기" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={confirmIcon} value={`${approved.length}명`} label="사장님 승인" done />
          </div>
          <div className="s07-caption">
            <img src={infoIcon} width={18} height={18} alt="" />
            <p className="t-body-xs c-neutral">사장님이 승인한 지원자 중에서 최종 선택할 수 있어요</p>
          </div>
        </section>

        <div className="s07-sort">
          <ChipGroup options={SORTS} value={sort} onChange={setSort} scroll />
        </div>

        <div className="ds-stack" style={{ gap: 12 }}>
          {LIST.map((a) => (
            <ApplicantCard key={a.id} a={a} approved={approved.includes(a.id)} shiftId={shiftId} />
          ))}
        </div>

        <p className="t-body-xs c-alt">제안 금액은 나에게만 보이고, 자동으로 확정되지 않아요.</p>
      </Body>
      <CtaBar hint="사장님이 승인한 지원자 중에서 최종 선택할 수 있어요">
        <Button onClick={() => navigate({ to: `/shifts/${shiftId}/share` })}>사장님께 승인 요청하기</Button>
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
function ApplicantCard({ a, approved, shiftId }: { a: Applicant; approved: boolean; shiftId: string }) {
  const navigate = useNavigate();
  const detail = `/applicants/${a.id}`;
  return (
    <article className="ds-card s07-card">
      <Link to={detail} className="s07-head">
        <CharAvatar character={a.character} size={40} />
        <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <p className="t-heading-s c-strong">{a.name}</p>
          <Meta items={a.meta} className="t-body-xs c-alt" />
        </div>
        {approved ? <Badge tone="mint">사장님 승인</Badge> : <span className="ds-badge t-label-xs-md s07-badge-wait">승인 대기</span>}
      </Link>
      <div className="s07-offer">
        <span className="t-label-xs-md">희망 추가 보상</span>
        <span className="t-heading-m amount">+{a.extra.toLocaleString("ko-KR")}원</span>
      </div>
      <Meta items={approved ? [...a.notes, "사장님 승인 완료"] : a.notes} className="t-body-xs c-neutral" />
      <div className="s07-actions">
        <Button variant="secondary" onClick={() => navigate({ to: detail })}>
          보상 협상
        </Button>
        {approved ? (
          <Button
            onClick={() => {
              selectApplicant(a.id);
              navigate({ to: `/shifts/${shiftId}/select` });
            }}
          >
            선택하기
          </Button>
        ) : (
          <Button variant="secondary" disabled>
            승인 대기
          </Button>
        )}
      </div>
    </article>
  );
}
