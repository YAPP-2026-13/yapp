// S06 대타 지원 · A03 입찰 등록 — Figma 35:493
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Button, Chip, CtaBar, Dot, Input, Screen, SectionDivider } from "../ds/index.ts";
import heroMoney from "../assets/icons/s06-hero-money.svg";
import radioOn from "../assets/icons/s06-radio-on.svg";
import { findShift, findShiftDetail } from "../mocks/data.ts";
import { applyTo } from "../mocks/demo.ts";
import "./S06.css";

const MAX = 100_000;
const STEP = 1_000;
const QUICK_STEPS = [5_000, 10_000, 15_000]; // 첫 추가 보상에 더하는 금액

const won = (n: number) => n.toLocaleString("ko-KR");
const clamp = (n: number) => Math.max(0, Math.min(MAX, Math.round(n / STEP) * STEP));

type Mode = "asis" | "propose";

export default function S06() {
  const navigate = useNavigate();
  const { shiftId } = useParams({ strict: false }) as { shiftId?: string };
  const shift = findShift(shiftId);
  const { base, extra: firstExtra, workHours } = findShiftDetail(shiftId);
  const [mode, setMode] = useState<Mode>("propose");
  const [amount, setAmount] = useState(firstExtra + 10_000);
  const [reason, setReason] = useState("");

  const extra = mode === "asis" ? firstExtra : amount;
  const total = base + extra;
  const hourly = Math.round(total / workHours / 100) * 100;
  const pct = (amount / MAX) * 100;

  const submit = () => {
    applyTo(shift.id, extra);
    navigate({ to: "/deals" });
  };

  return (
    <Screen>
      <AppBar title="보상 제안하기" back />
      <main className="ds-body s06-body">
        <section className="ds-stack" style={{ gap: 4 }}>
          <img src={heroMoney} width={44} height={44} alt="" />
          <h2 className="t-heading-l c-strong">
            크리스마스의 내 시간,
            <br />
            얼마면 좋을까요?
          </h2>
          <p className="t-body-s c-alt">기본 급여는 그대로, 크리스마스 추가 보상만 제안해요.</p>
        </section>

        <section className="s06-summary">
          <div className="ds-meta t-heading-s c-strong">
            <span>{shift.store}</span>
            <Dot />
            <span>{shift.category}</span>
          </div>
          <div className="ds-meta t-body-xs c-neutral">
            <span>{shift.time}</span>
            <Dot />
            <span>{shift.breakTime}</span>
            <Dot />
            <span>{shift.location} {shift.distance}</span>
          </div>
        </section>

        <div className="s06-stats">
          <div className="stat">
            <div className="ds-meta t-label-xs-md c-alt">
              <span>기본 급여</span>
              <Dot />
              <span>사장님 지급</span>
            </div>
            <p className="t-heading-m c-strong">{won(base)}원</p>
          </div>
          <div className="stat">
            <p className="t-label-xs-md c-alt">첫 추가 보상</p>
            <p className="t-heading-m c-strong">+{won(firstExtra)}원</p>
          </div>
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }} role="radiogroup">
          <h3 className="t-heading-m c-strong">어떻게 지원할까요?</h3>
          <button type="button" role="radio" aria-checked={mode === "asis"} className={`s06-option${mode === "asis" ? " on" : ""}`} onClick={() => setMode("asis")}>
            <Radio on={mode === "asis"} />
            <span className="txt">
              <strong className="t-heading-s c-strong">제시된 보상으로 지원하기</strong>
              <span className="ds-meta t-body-xs c-alt">
                <span>추가 보상 +{won(firstExtra)}원</span>
                <Dot />
                <span>총 {won(base + firstExtra)}원</span>
              </span>
            </span>
          </button>
          <button type="button" role="radio" aria-checked={mode === "propose"} className={`s06-option${mode === "propose" ? " on" : ""}`} onClick={() => setMode("propose")}>
            <Radio on={mode === "propose"} />
            <span className="txt">
              <strong className="t-heading-s c-strong">보상 제안하기</strong>
              <span className="t-body-xs c-alt">경험, 이동 거리, 근무 시간을 고려해 금액을 정해요</span>
            </span>
          </button>
        </section>

        <SectionDivider />

        {mode === "propose" && (
          <section className="ds-stack" style={{ gap: 10 }}>
            <p className="t-heading-s c-normal">희망 추가 보상</p>
            <div className="s06-stepper">
              <button type="button" className="t-heading-l c-strong" aria-label="1,000원 내리기" onClick={() => setAmount((a) => clamp(a - STEP))}>
                −
              </button>
              <span className="value t-heading-l c-strong">+{won(amount)}원</span>
              <button type="button" className="t-heading-l c-strong" aria-label="1,000원 올리기" onClick={() => setAmount((a) => clamp(a + STEP))}>
                +
              </button>
            </div>
            <div className="ds-stack" style={{ gap: 6 }}>
              <input
                type="range"
                className="s06-slider"
                min={0}
                max={MAX}
                step={STEP}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                style={{ ["--pct" as string]: `${pct}%` }}
                aria-label="희망 추가 보상"
              />
              <div className="ds-row t-label-xs-md c-alt" style={{ justifyContent: "space-between" }}>
                <span>0원</span>
                <span>{won(MAX)}원</span>
              </div>
            </div>
            <div className="ds-chips">
              {QUICK_STEPS.map((s) => firstExtra + s).map((q) => (
                <Chip key={q} label={`+${won(q)}`} selected={amount === q} onClick={() => setAmount(q)} />
              ))}
            </div>
            <p className="t-body-xs c-alt">1,000원 단위로 제안해요. 다른 지원자는 볼 수 없어요.</p>
          </section>
        )}

        <section className="s06-breakdown">
          <Row label="기본 급여" value={[`${won(base)}원`, "사장님 지급"]} />
          <Row label="추가 보상" value={[`+${won(extra)}원`, "요청자 지급"]} />
          <Row label="예상 총 보상" value={[`${won(total)}원`]} highlight />
          <Row label="시간당 환산" value={[`약 ${won(hourly)}원 (휴게 제외 ${workHours}시간)`]} />
        </section>

        <Input label="제안 사유 (선택)" placeholder="예) 카페 마감 경력 2년이에요." value={reason} onChange={(e) => setReason(e.target.value)} />
        <p className="t-body-xs c-alt">확정 전까지 수정·철회할 수 있고, 요청자가 직접 골라요.</p>
      </main>

      <CtaBar>
        <Button disabled={mode === "propose" && amount === 0} onClick={submit}>
          {mode === "asis" ? "이 조건으로 지원하기" : `추가 보상 ${won(amount)}원 제안하기`}
        </Button>
      </CtaBar>
    </Screen>
  );
}

function Radio({ on }: { on: boolean }) {
  return on ? <img src={radioOn} width={22} height={22} alt="" /> : <span className="s06-radio" />;
}

function Row({ label, value, highlight = false }: { label: string; value: string[]; highlight?: boolean }) {
  return (
    <div className="s06-row">
      <span className="k t-body-s">{label}</span>
      <span className={`v t-body-s${highlight ? " hl" : ""}`}>
        {value.map((v, i) => (
          <span key={v} className="ds-row" style={{ gap: 6 }}>
            {i > 0 && <Dot />}
            {v}
          </span>
        ))}
      </span>
    </div>
  );
}
