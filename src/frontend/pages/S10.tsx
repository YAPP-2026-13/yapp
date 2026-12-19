// S10 사업주 승인 — Figma 37:463 (사장님이 링크로 들어오는 화면, 로그인 없음)
// GET /approvals/:token (로그인 없이 토큰으로). 승인·거절 POST /approvals/:token/decisions.
// 소켓을 ?ownerToken= 으로 다시 열어 approval:<shiftId> 의 새 지원(bid.created)을 받는다.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Dot, Empty, InfoRow, Meta, Screen, SectionDivider } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { reset as resetRealtime, useTopic } from "../lib/realtime.ts";
import { OWNER_DEFAULT_CHECKED, type OwnerApprovalView } from "../mocks/approval.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { Pending } from "./_pending.tsx";
import checkIcon from "../assets/icons/s10-check.svg";
import "./S10.css";

export default function S10() {
  const { token = "own-r1" } = useParams({ strict: false }) as { token?: string };
  const q = useQuery(() => api.ownerView(token), [token]);
  useEffect(() => {
    if (isMock()) return;
    resetRealtime({ ownerToken: token });
    return () => resetRealtime({ ownerToken: null });
  }, [token]);
  useTopic(q.data ? `approval:${q.data.shiftId}` : null, (e) => e.event === "bid.created" && q.reload());
  if (!q.data) return <Pending q={q} title="사장님 승인" back={false} />;
  return <Approve token={token} v={q.data} />;
}

function Approve({ token, v }: { token: string; v: OwnerApprovalView }) {
  const navigate = useNavigate();
  const APPLICANTS = v.applicants;
  const [checked, setChecked] = useState<string[]>(() => (isMock() ? OWNER_DEFAULT_CHECKED : APPLICANTS.filter((a) => a.approval === "approved").map((a) => a.id)));
  const [result, setResult] = useState<"approved" | "rejected" | null>(null);
  const decide = useAction(async (kind: "approved" | "rejected") => {
    const ids = APPLICANTS.map((a) => a.id);
    if (kind === "approved") await api.decide(token, checked, ids.filter((id) => !checked.includes(id) && APPLICANTS.find((a) => a.id === id)?.approval === "approved"));
    else await api.decide(token, [], ids);
    setResult(kind);
    if (kind === "approved") setTimeout(() => navigate({ to: "/shifts/$shiftId/select", params: { shiftId: v.shiftId } }), 900);
  });

  const toggle = (id: string) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const allChecked = checked.length === APPLICANTS.length;

  return (
    <Screen>
      <AppBar title="사장님 승인" bell={false} />
      <Body gap={24}>
        <div className="ds-stack" style={{ gap: 6 }}>
          <p className="t-heading-l c-strong">대타 승인 요청이 도착했어요</p>
          <p className="t-body-s c-alt">{v.requesterName}님이 {v.time.split(" ")[0]} 근무 대타를 구하고 있어요. 함께 일해도 괜찮은 분을 모두 승인해주세요.</p>
        </div>

        <div className="s10-work">
          <p className="t-heading-s c-strong">{v.store}</p>
          <InfoRow label="일시" value={v.time} />
          {v.tasks && <InfoRow label="업무" value={v.tasks} />}
          <InfoRow
            label="기본 급여"
            value={
              <span className="s10-values">
                {v.base}
                <Dot />
                사장님 지급
              </span>
            }
          />
          <InfoRow label="요청자" value={`${v.requesterName} (기존 근무자)`} />
        </div>

        <SectionDivider />

        <section className="ds-stack">
          <div className="s10-head">
            <h2 className="t-heading-m c-strong">지원자 {APPLICANTS.length}명</h2>
            <button className="t-body-xs c-alt" onClick={() => setChecked(allChecked ? [] : APPLICANTS.map((a) => a.id))}>
              {allChecked ? "선택 해제" : "전체 선택"}
            </button>
          </div>
          {APPLICANTS.length === 0 && <Empty title="아직 지원자가 없어요" description="지원자가 생기면 이 링크에 자동으로 추가돼요." />}
          {APPLICANTS.map((a) => {
            const on = checked.includes(a.id);
            return (
              <button key={a.id} type="button" role="checkbox" aria-checked={on} className="s10-person" onClick={() => toggle(a.id)}>
                <span className={on ? "s10-check on" : "s10-check"}>{on && <img src={checkIcon} width={18} height={18} alt="" />}</span>
                <CharAvatar character={a.character} size={40} />
                <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <span className="t-heading-s c-strong">{a.name}</span>
                  <Meta items={a.meta} className="t-body-xs c-alt" />
                </span>
              </button>
            );
          })}
        </section>

        <p className="t-body-xs c-alt">추가 보상과 연락처는 비공개예요. 조건이 바뀌면 다시 요청해요.</p>
      </Body>

      <CtaBar hint={decide.error ?? (result === "approved" ? `${checked.length}명을 승인했어요` : result === "rejected" ? "모든 지원자를 거절했어요" : undefined)}>
        <Button variant="secondary" className="s10-reject" disabled={result !== null || decide.pending || APPLICANTS.length === 0} onClick={() => decide.run("rejected")}>
          전체 거절
        </Button>
        <Button disabled={checked.length === 0 || result !== null || decide.pending} onClick={() => decide.run("approved")}>
          {result === "approved" ? "승인 완료" : `${checked.length}명 승인하기`}
        </Button>
      </CtaBar>
    </Screen>
  );
}
