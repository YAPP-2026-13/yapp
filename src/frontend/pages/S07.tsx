// S07 지원자 목록 · A04 지원자 리스팅 — Figma 36:379
import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Badge, Body, Button, ChipGroup, CtaBar, Icon, Meta, Screen } from "../ds/index.ts";
import soloGroupIcon from "../assets/icons/solo-group.svg";
import waitingPersonIcon from "../assets/icons/waiting-person.svg";
import confirmIcon from "../assets/icons/confirm.svg";
import infoIcon from "../assets/icons/info.svg";
import avatarSheet from "../assets/img/avatar-characters.png";
import "./S07.css";

const SORTS = ["추가 보상 낮은 순", "경력순", "최근 지원 순", "승인 완료 순"];

/** WF/Avatar Character — 캐릭터 시트 한 장을 잘라 쓴다 (Figma crop 값 그대로) */
type Crop = { left: number; top: number };
export const CROPS = {
  elf: { left: -21.49, top: -110.15 },
  snowman: { left: -111.85, top: -7.54 },
  rudolph: { left: -203.65, top: -10.78 },
  penguin: { left: -206.89, top: -110.12 },
} satisfies Record<string, Crop>;

type Applicant = {
  id: string;
  name: string;
  meta: string[];
  approved: boolean;
  offer: string;
  notes: string[];
  avatar: keyof typeof CROPS;
};

const APPLICANTS: Applicant[] = [
  { id: "a2", name: "정우진", meta: ["판매 6개월", "신뢰도 4.6"], approved: false, offer: "+22,000원", notes: ["12/19 13:40 지원"], avatar: "elf" },
  { id: "a3", name: "박도윤", meta: ["음식점 1년", "신뢰도 4.9"], approved: true, offer: "+25,000원", notes: ["12/19 14:10 지원", "사장님 승인 완료"], avatar: "snowman" },
  { id: "a1", name: "김하린", meta: ["카페 2년", "바리스타", "신뢰도 4.8"], approved: false, offer: "+28,000원", notes: ["보상 협상 중", "제안 4회", "내 응답 대기"], avatar: "rudolph" },
  { id: "a4", name: "최서연", meta: ["카페 3개월", "신규"], approved: false, offer: "+35,000원", notes: ["12/19 16:05 지원"], avatar: "penguin" },
];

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

  return (
    <Screen>
      <AppBar title="지원자 목록" back />
      <Body>
        <section className="ds-stack" style={{ gap: 6 }}>
          <div className="ds-row" style={{ gap: 6 }}>
            <Badge tone="green">경매 진행 중</Badge>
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
            <Stat icon={soloGroupIcon} value="4명" label="지원자" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={waitingPersonIcon} value="3명" label="승인 대기" />
            <Icon name="chevron-right" size={18} />
            <Stat icon={confirmIcon} value="1명" label="사장님 승인" done />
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
          {APPLICANTS.map((a) => (
            <ApplicantCard key={a.id} a={a} shiftId={shiftId} />
          ))}
        </div>

        <p className="t-body-xs c-alt">
          제안 금액은 나에게만 보여요. 지원자끼리는 서로의 제안과 개인정보를 볼 수 없어요. 최저가 지원자를 자동으로 추천하거나 확정하지 않아요.
        </p>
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
function ApplicantCard({ a, shiftId }: { a: Applicant; shiftId: string }) {
  const navigate = useNavigate();
  const detail = `/applicants/${a.id}`;
  return (
    <article className="ds-card s07-card">
      <Link to={detail} className="s07-head">
        <CharacterAvatar crop={CROPS[a.avatar]} size={40} />
        <div className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <p className="t-heading-s c-strong">{a.name}</p>
          <Meta items={a.meta} className="t-body-xs c-alt" />
        </div>
        {a.approved ? <Badge tone="green">사장님 승인</Badge> : <span className="ds-badge t-label-xs-md s07-badge-wait">승인 대기</span>}
      </Link>
      <div className="s07-offer">
        <span className="t-label-xs-md">희망 추가 보상</span>
        <span className="t-heading-m amount">{a.offer}</span>
      </div>
      <Meta items={a.notes} className="t-body-xs c-neutral" />
      <div className="s07-actions">
        <Button variant="secondary" onClick={() => navigate({ to: detail })}>
          보상 협상
        </Button>
        {a.approved ? (
          <Button onClick={() => navigate({ to: `/shifts/${shiftId}/select` })}>선택하기</Button>
        ) : (
          <Button variant="secondary" disabled className="s07-disabled">
            승인 대기
          </Button>
        )}
      </div>
    </article>
  );
}
