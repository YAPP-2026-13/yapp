// S11 최종 선택 — Figma 37:544
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import checkCircle from "../assets/icons/check-circle-green.svg";
import radioSelected from "../assets/icons/radio-selected.svg";
import avatarSheet from "../assets/img/avatar-characters.png";
import "./S11.css";

const BASE_PAY = 75_000;

// 아바타는 캐릭터 시트 한 장을 잘라 쓴다 (Figma WF/Avatar Character). x·y = 시트 안 위치(%)
type Person = { id: string; name: string; meta: string[]; extra: number; avatar: [number, number] };
const APPROVED: Person[] = [
  { id: "a1", name: "김하린", meta: ["카페 2년", "신뢰도 4.8"], extra: 28_000, avatar: [-203.65, -10.78] },
  { id: "a2", name: "박도윤", meta: ["음식점 1년", "신뢰도 4.9"], extra: 25_000, avatar: [-111.85, -7.54] },
];
const NOT_APPROVED: Person[] = [
  { id: "a3", name: "최서연", meta: ["카페 3개월"], extra: 35_000, avatar: [-206.89, -110.12] },
  { id: "a4", name: "정우진", meta: ["판매 6개월"], extra: 22_000, avatar: [-21.49, -110.15] },
];

const won = (n: number) => n.toLocaleString("ko-KR");

export default function S11() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(APPROVED[0]!.id);
  const selected = APPROVED.find((p) => p.id === selectedId)!;

  return (
    <Screen>
      <AppBar title="최종 선택" back />
      <Body gap={24} className="s11">
        <div className="s11-approved">
          <div className="ds-row" style={{ gap: 8 }}>
            <img src={checkCircle} width={20} height={20} alt="" />
            <p className="t-heading-s c-strong">사장님이 {APPROVED.length}명을 승인했어요</p>
          </div>
          <p className="t-body-xs c-alt">승인된 지원자 중 한 명을 선택해 주세요.</p>
        </div>

        <section className="ds-stack" role="radiogroup" aria-label="승인된 지원자">
          <SectionTitle title="승인된 지원자" />
          {APPROVED.map((p) => (
            <PersonRow key={p.id} person={p} status="승인 완료" selected={p.id === selectedId} onSelect={() => setSelectedId(p.id)} />
          ))}
        </section>

        <SectionDivider />

        <section className="ds-stack s11-dim">
          <SectionTitle title={`승인되지 않은 지원자 ${NOT_APPROVED.length}명`} />
          {NOT_APPROVED.map((p) => (
            <PersonRow key={p.id} person={p} status="미승인" />
          ))}
        </section>

        <div className="s11-summary">
          <InfoRow label="총 보상" value={<span className="total">{won(BASE_PAY + selected.extra)}원</span>} />
          <InfoRow label="내가 지급" value={`추가 보상 ${won(selected.extra)}원 (예치)`} />
          <InfoRow label="사장님 지급" value={`기본 급여 ${won(BASE_PAY)}원`} />
        </div>
      </Body>
      <CtaBar hint="지원자가 동의하면 추가 보상을 예치할 수 있어요.">
        <Button onClick={() => navigate({ to: "/shifts/r1/confirm" })}>{selected.name} 님에게 확정 요청하기</Button>
      </CtaBar>
    </Screen>
  );
}

/** WF/Person Row — selected가 있으면 라디오가 붙는다 */
function PersonRow({ person, status, selected, onSelect }: { person: Person; status: string; selected?: boolean; onSelect?: () => void }) {
  const inner = (
    <>
      {onSelect && (selected ? <img src={radioSelected} width={22} height={22} alt="" /> : <span className="s11-radio" />)}
      <span className="s11-avatar">
        <img src={avatarSheet} alt="" style={{ left: `${person.avatar[0]}%`, top: `${person.avatar[1]}%` }} />
      </span>
      <span className="info">
        <span className="t-heading-s c-strong name">{person.name}</span>
        <Meta items={person.meta} className="t-body-xs c-alt" />
      </span>
      <span className="right">
        <span className="t-heading-s c-strong">+{won(person.extra)}</span>
        <span className="t-label-xs-md c-assist">{status}</span>
      </span>
    </>
  );
  return onSelect ? (
    <button type="button" role="radio" aria-checked={selected} className="s11-row" onClick={onSelect}>
      {inner}
    </button>
  ) : (
    <div className="s11-row">{inner}</div>
  );
}
