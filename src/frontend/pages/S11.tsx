// S11 최종 선택 — Figma 37:544
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import checkCircle from "../assets/icons/check-circle-green.svg";
import radioSelected from "../assets/icons/radio-selected.svg";
import { CharAvatar } from "./_charAvatar.tsx";
import { approvedIds, selectApplicant, selectedApplicant } from "../mocks/demo.ts";
import { APPLICANTS, BASE_PAY, type Applicant } from "../mocks/people.ts";
import "./S11.css";

const won = (n: number) => n.toLocaleString("ko-KR");

export default function S11() {
  const navigate = useNavigate();
  const ids = approvedIds(["a1", "a2"]);
  const approved = APPLICANTS.filter((a) => ids.includes(a.id));
  const notApproved = APPLICANTS.filter((a) => !ids.includes(a.id));
  const [selectedId, setSelectedId] = useState(selectedApplicant().id);
  const selected = approved.find((p) => p.id === selectedId) ?? approved[0]; // 모두 거절되면 없다

  return (
    <Screen>
      <AppBar title="최종 선택" back />
      <Body gap={24} className="s11">
        <div className="s11-approved">
          <div className="ds-row" style={{ gap: 8 }}>
            {selected && <img src={checkCircle} width={20} height={20} alt="" />}
            <p className="t-heading-s c-strong">{selected ? `사장님이 ${approved.length}명을 승인했어요` : "승인된 지원자가 없어요"}</p>
          </div>
          <p className="t-body-xs c-alt">{selected ? "승인된 지원자 중 한 명을 선택해 주세요." : "사장님이 모든 지원자를 거절했어요."}</p>
        </div>

        {selected && (
          <section className="ds-stack" role="radiogroup" aria-label="승인된 지원자">
            <SectionTitle title="승인된 지원자" />
            {approved.map((p) => (
              <PersonRow key={p.id} person={p} status="승인 완료" selected={p.id === selected.id} onSelect={() => setSelectedId(p.id)} />
            ))}
          </section>
        )}

        {selected && notApproved.length > 0 && <SectionDivider />}

        {notApproved.length > 0 && (
          <section className="ds-stack s11-dim">
            <SectionTitle title={`승인되지 않은 지원자 ${notApproved.length}명`} />
            {notApproved.map((p) => (
              <PersonRow key={p.id} person={p} status="미승인" />
            ))}
          </section>
        )}

        {selected && (
          <div className="s11-summary">
            <InfoRow label="총 보상" value={<span className="total">{won(BASE_PAY + selected.extra)}원</span>} />
            <InfoRow label="내가 지급" value={`추가 보상 ${won(selected.extra)}원 (예치)`} />
            <InfoRow label="사장님 지급" value={`기본 급여 ${won(BASE_PAY)}원`} />
          </div>
        )}
      </Body>
      {selected ? (
        <CtaBar hint="지원자가 동의하면 추가 보상을 예치할 수 있어요.">
          <Button
            onClick={() => {
              selectApplicant(selected.id);
              navigate({ to: "/shifts/r1/confirm" });
            }}
          >
            {selected.name} 님에게 확정 요청하기
          </Button>
        </CtaBar>
      ) : (
        <CtaBar>
          <Button onClick={() => navigate({ to: "/shifts/r1/applicants" })}>지원자 목록 보기</Button>
        </CtaBar>
      )}
    </Screen>
  );
}

/** WF/Person Row — selected가 있으면 라디오가 붙는다 */
function PersonRow({ person, status, selected, onSelect }: { person: Applicant; status: string; selected?: boolean; onSelect?: () => void }) {
  const inner = (
    <>
      {onSelect && (selected ? <img src={radioSelected} width={22} height={22} alt="" /> : <span className="s11-radio" />)}
      <CharAvatar character={person.character} size={40} />
      <span className="info">
        <span className="t-heading-s c-strong name">{person.name}</span>
        <Meta items={status === "미승인" ? [person.career] : [person.career, person.trust]} className="t-body-xs c-alt" />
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
