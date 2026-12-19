// S15 근무 제안 — Figma 38:880
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Dot, InfoRow, Input, Meta, Screen, SectionDivider } from "../ds/index.ts";
import radioOn from "../assets/icons/s15-radio-on.svg";
import errorFilled from "../assets/icons/s15-error-filled.svg";
import { offerTo } from "../mocks/demo.ts";
import { findWorker } from "../mocks/people.ts";
import "./S15.css";

const BASE = 75000;
const won = (n: number) => n.toLocaleString("ko-KR");

const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S15() {
  const navigate = useNavigate();
  const { workerId } = useParams({ strict: false }) as { workerId?: string };
  const worker = findWorker(workerId);
  const [shift, setShift] = useState<"mine" | "new">("mine");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [extra, setExtra] = useState("");

  // 비어 있으면 Figma 예시(+20,000) 기준으로 보여준다
  const extraNum = extra.trim() === "" ? 20000 : Number(extra.replace(/[^0-9]/g, "")) || 0;
  const total = BASE + extraNum;
  const short = worker.wanted.total - total;
  const ready = start.trim() !== "" && end.trim() !== "" && /[1-9]/.test(extra);

  return (
    <Screen>
      <AppBar title="근무 제안" back />
      <Body gap={24}>
        <div className="s15-to">
          <p className="t-heading-s c-strong">{worker.name}님에게 제안해요</p>
          <Meta items={[`가능 ${hour(worker.range[0])} – ${hour(worker.range[1])}`, worker.wanted.label]} className="t-body-xs c-alt" />
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <h2 className="t-heading-m c-strong">어떤 근무를 제안할까요?</h2>
          <button type="button" role="radio" aria-checked={shift === "mine"} className={shift === "mine" ? "s15-option on" : "s15-option"} onClick={() => setShift("mine")}>
            <Radio on={shift === "mine"} />
            <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Meta items={["내 대타 요청", "카페 소복 성수점"]} className="t-heading-s c-strong" />
              <Meta items={["12/25 10:00 – 18:00", "음료 제조, 포스"]} className="t-body-xs c-alt" />
            </span>
          </button>
          <button type="button" role="radio" aria-checked={shift === "new"} className={shift === "new" ? "s15-option on" : "s15-option"} onClick={() => setShift("new")}>
            <Radio on={shift === "new"} />
            <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <span className="t-heading-s c-strong">새 근무 조건 작성</span>
              <span className="t-body-xs c-alt">사장님이 직접 인력을 찾을 때</span>
            </span>
          </button>
        </section>

        <div className="s15-time">
          <Input label="시작" placeholder="10:00" inputMode="numeric" value={start} onChange={(e) => setStart(e.target.value)} />
          <Input label="종료" placeholder="18:00" inputMode="numeric" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <p className="t-body-xs c-alt">
          근무자가 가능한 시간 안에서만 고를 수 있어요.
        </p>

        <div className="s15-pay">
          <InfoRow
            label="기본 급여"
            value={
              <span className="s15-values">
                {won(BASE)}원
                <Dot />
                사장님 지급
              </span>
            }
          />
          <Input label="추가 보상 (내가 지급)" placeholder="+20,000" suffix="원" inputMode="numeric" value={extra} onChange={(e) => setExtra(e.target.value)} />
          <InfoRow label="총 보상" value={`${won(total)}원`} />
          {short > 0 && (
            <div className="s15-warning">
              <img src={errorFilled} width={18} height={18} alt="" />
              <p className="t-body-xs c-strong">
                희망 보상({worker.wanted.basis}, {won(worker.wanted.total)}원)보다 {won(short)}원 적어요
              </p>
            </div>
          )}
        </div>

        <SectionDivider />

        <Input label="메시지 (선택)" placeholder="예) 오픈 경험이 있으면 좋아요" />
      </Body>

      <CtaBar hint="근무자가 수락하고 사장님이 승인하면 거래가 확정돼요">
        <Button
          disabled={!ready}
          onClick={() => {
            offerTo(worker, { mine: shift === "mine", time: `12/25 ${start.trim()} – ${end.trim()}`, extra: extraNum });
            navigate({ to: "/deals" });
          }}
        >
          제안 보내기
        </Button>
      </CtaBar>
    </Screen>
  );
}

function Radio({ on }: { on: boolean }) {
  return on ? <img src={radioOn} width={22} height={22} alt="" /> : <span className="s15-radio-off" />;
}
