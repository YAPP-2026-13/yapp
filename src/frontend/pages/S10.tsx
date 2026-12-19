// S10 사업주 승인 — Figma 37:463 (사장님이 링크로 들어오는 화면, 로그인 없음)
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Dot, InfoRow, Meta, Screen, SectionDivider } from "../ds/index.ts";
import { CharAvatar, type Character } from "./_charAvatar.tsx";
import checkIcon from "../assets/icons/s10-check.svg";
import "./S10.css";

const APPLICANTS: { id: string; name: string; character: Character; meta: string[] }[] = [
  { id: "a1", name: "김하린", character: "reindeer", meta: ["카페 2년", "바리스타 2급"] },
  { id: "a2", name: "박도윤", character: "snowman", meta: ["음식점 1년", "보건증"] },
  { id: "a3", name: "최서연", character: "penguin", meta: ["카페 3개월", "신규"] },
  { id: "a4", name: "정우진", character: "elf", meta: ["판매 6개월"] },
];

export default function S10() {
  const navigate = useNavigate();
  const [checked, setChecked] = useState<string[]>(["a1", "a2"]);
  const [result, setResult] = useState<"approved" | "rejected" | null>(null);

  const toggle = (id: string) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const allChecked = checked.length === APPLICANTS.length;

  return (
    <Screen>
      <AppBar title="사장님 승인" bell={false} />
      <Body gap={24}>
        <div className="ds-stack" style={{ gap: 6 }}>
          <p className="t-heading-l c-strong">대타 승인 요청이 도착했어요</p>
          <p className="t-body-s c-alt">이지민님이 12/25 근무 대타를 구하고 있어요. 함께 일해도 괜찮은 분을 모두 승인해주세요.</p>
        </div>

        <div className="s10-work">
          <p className="t-heading-s c-strong">카페 소복 성수점</p>
          <InfoRow label="일시" value="12/25 10:00 – 18:00" />
          <InfoRow label="업무" value="음료 제조, 포스 계산" />
          <InfoRow
            label="기본 급여"
            value={
              <span className="s10-values">
                75,000원
                <Dot />
                사장님 지급
              </span>
            }
          />
          <InfoRow label="요청자" value="이지민 (기존 근무자)" />
        </div>

        <SectionDivider />

        <section className="ds-stack">
          <div className="s10-head">
            <h2 className="t-heading-m c-strong">지원자 {APPLICANTS.length}명</h2>
            <button className="t-body-xs c-alt" onClick={() => setChecked(allChecked ? [] : APPLICANTS.map((a) => a.id))}>
              {allChecked ? "선택 해제" : "전체 선택"}
            </button>
          </div>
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

        <p className="t-body-xs c-alt">추가 보상 금액과 연락처는 사장님께 공개되지 않아요. 근무 조건이 바뀌면 다시 승인을 요청드려요.</p>
      </Body>

      <CtaBar hint={result === "approved" ? `${checked.length}명을 승인했어요` : result === "rejected" ? "모든 지원자를 거절했어요" : undefined}>
        <Button variant="secondary" className="s10-reject" disabled={result !== null} onClick={() => setResult("rejected")}>
          전체 거절
        </Button>
        <Button disabled={checked.length === 0 || result !== null} onClick={() => { setResult("approved"); setTimeout(() => navigate({ to: "/shifts/$shiftId/select", params: { shiftId: "r1" } }), 900); }}>
          {result === "approved" ? "승인 완료" : `${checked.length}명 승인하기`}
        </Button>
      </CtaBar>
    </Screen>
  );
}
