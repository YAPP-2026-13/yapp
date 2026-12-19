// S11 최종 선택 — Figma 37:544
// 지원자 중 사장님 승인(approved)만 고를 수 있다. POST /shifts/:id/select {bidId} → 거래 확정(S12)
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Empty, InfoRow, Meta, Screen, SectionDivider, SectionTitle } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { useTopic } from "../lib/realtime.ts";
import { useMe } from "../lib/session.ts";
import type { SelectPerson as Person, SelectView } from "../mocks/deals.ts";
import { Pending } from "./_pending.tsx";
import checkCircle from "../assets/icons/check-circle-green.svg";
import radioSelected from "../assets/icons/radio-selected.svg";
import avatarSheet from "../assets/img/avatar-characters.png";
import "./S11.css";

const won = (n: number) => n.toLocaleString("ko-KR");

export default function S11() {
  const { shiftId = "r1" } = useParams({ strict: false }) as { shiftId?: string };
  const q = useQuery(() => api.selectView(shiftId), [shiftId]);
  useTopic(useMe().me ? `shift:${shiftId}` : null, (e) => e.event === "approval.updated" && q.reload());
  if (!q.data) return <Pending q={q} title="최종 선택" />;
  return <Select v={q.data} />;
}

function Select({ v }: { v: SelectView }) {
  const navigate = useNavigate();
  const BASE_PAY = v.basePay;
  const APPROVED = v.approved;
  const NOT_APPROVED = v.notApproved;
  const [selectedId, setSelectedId] = useState(APPROVED[0]?.id ?? "");
  const selected = APPROVED.find((p) => p.id === selectedId);
  const submit = useAction(async () => {
    if (!selected) return;
    if (!isMock()) await api.select(v.shiftId, selected.id);
    navigate({ to: `/shifts/${v.shiftId}/confirm`, replace: true });
  });

  return (
    <Screen>
      <AppBar title="최종 선택" back />
      <Body gap={24} className="s11">
        <div className="s11-approved">
          <div className="ds-row" style={{ gap: 8 }}>
            <img src={checkCircle} width={20} height={20} alt="" />
            <p className="t-heading-s c-strong">사장님이 {APPROVED.length}명을 승인했어요</p>
          </div>
          <p className="t-body-xs c-alt">승인된 지원자 중 한 명을 골라 주세요.</p>
        </div>

        <section className="ds-stack" role="radiogroup" aria-label="승인된 지원자">
          <SectionTitle title="승인된 지원자" />
          {APPROVED.length === 0 && <Empty title="아직 승인된 지원자가 없어요" description="사장님에게 승인 링크를 보내 주세요." />}
          {APPROVED.map((p) => (
            <PersonRow key={p.id} person={p} status="승인 완료" selected={p.id === selectedId} onSelect={() => setSelectedId(p.id)} />
          ))}
        </section>

        <SectionDivider />

        <section className="ds-stack s11-dim">
          <SectionTitle title={`승인되지 않은 지원자 ${NOT_APPROVED.length}명`} />
          {NOT_APPROVED.map((p) => (
            <PersonRow key={p.id} person={p} status="승인 안 됨" />
          ))}
        </section>

        {selected && (
          <div className="s11-summary">
            <InfoRow label="총 보상" value={<span className="total">{won(BASE_PAY + selected.extra)}원</span>} />
            <InfoRow label="내가 지급" value={`추가 보상 ${won(selected.extra)}원 (예치)`} />
            <InfoRow label="사장님 지급" value={`기본 급여 ${won(BASE_PAY)}원`} />
          </div>
        )}
      </Body>
      <CtaBar hint={submit.error ?? "지원자가 동의하면 추가 보상을 예치할 수 있어요."}>
        {selected ? (
          <Button disabled={submit.pending} onClick={() => submit.run()}>
            {selected.name} 님에게 확정 요청하기
          </Button>
        ) : (
          <Button onClick={() => navigate({ to: `/shifts/${v.shiftId}/share` })}>사장님에게 승인 요청하기</Button>
        )}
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
