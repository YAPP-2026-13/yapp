// S15 근무 제안 — Figma 38:880
// 근무자(GET /workers/:id) + 내 모집 중 공고(GET /shifts?mine) → POST /offers. 시간은 근무자 가능 시간 안이어야 한다.
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppBar, Body, Button, CtaBar, Dot, InfoRow, Input, Meta, Screen, SectionDivider } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { digits, parseTime } from "../lib/format.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction, useQuery } from "../lib/query.ts";
import type { MyShiftOption, WorkerDetail } from "../mocks/workers.ts";
import { Pending } from "./_pending.tsx";
import radioOn from "../assets/icons/s15-radio-on.svg";
import errorFilled from "../assets/icons/s15-error-filled.svg";
import "./S15.css";

const won = (n: number) => n.toLocaleString("ko-KR");

export default function S15() {
  const { workerId = "w1" } = useParams({ strict: false }) as { workerId?: string };
  const worker = useQuery(() => api.worker(workerId), [workerId]);
  const shifts = useQuery(() => api.myOpenShifts(), []);
  if (!worker.data || !shifts.data) return <Pending q={worker.data ? shifts : worker} title="근무 제안" />;
  return <OfferForm w={worker.data} myShifts={shifts.data} />;
}

function OfferForm({ w, myShifts }: { w: WorkerDetail; myShifts: MyShiftOption[] }) {
  const navigate = useNavigate();
  const mineShift = myShifts[0] ?? null;
  const [shift, setShift] = useState<"mine" | "new">(mineShift ? "mine" : "new");
  const [extra, setExtra] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [store, setStore] = useState("");
  const [basePay, setBasePay] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const BASE = shift === "mine" && mineShift ? mineShift.basePay : isMock() ? 75000 : digits(basePay);
  const WANTED = w.wantedTotal;
  // 비어 있으면 Figma 예시(+20,000) 기준으로 보여준다
  const extraNum = extra.trim() === "" ? 20000 : Number(extra.replace(/[^0-9]/g, "")) || 0;
  const total = BASE + extraNum;
  const short = WANTED === null ? 0 : WANTED - total;
  const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;
  // 필수(시작·종료·추가 보상, 새 근무면 사업장명·기본 급여)를 채우기 전엔 보내기 버튼을 끈다
  const ready = start.trim() !== "" && end.trim() !== "" && /[1-9]/.test(extra) && (shift !== "new" || isMock() || (store.trim() !== "" && digits(basePay) > 0));

  const submit = useAction(async () => {
    if (isMock()) {
      setSent(true);
      setTimeout(() => navigate({ to: "/deals", replace: true }), 900);
      return;
    }
    const startTime = parseTime(start) ?? (shift === "mine" && mineShift ? mineShift.start : pad(w.range[0]));
    const endTime = parseTime(end) ?? (shift === "mine" && mineShift ? mineShift.end : pad(w.range[1]));
    if (shift === "new" && (!store.trim() || !digits(basePay))) throw new Error("사업장명과 기본 급여를 입력해 주세요.");
    await api.sendOffer({
      workerId: w.id,
      shiftId: shift === "mine" ? mineShift?.id : null,
      storeName: shift === "new" ? store.trim() : undefined,
      date: shift === "new" ? `2026-${w.dateLabel.split("/").map((x) => x.padStart(2, "0")).join("-")}` : undefined,
      basePay: shift === "new" ? digits(basePay) : undefined,
      startTime,
      endTime,
      extraPay: extraNum,
      message: message.trim() || null,
    });
    setSent(true);
    setTimeout(() => navigate({ to: "/deals", replace: true }), 900);
  });

  return (
    <Screen>
      <AppBar title="근무 제안" back />
      <Body gap={24}>
        <div className="s15-to">
          <p className="t-heading-s c-strong">{w.name} 님에게 제안해요</p>
          <Meta items={[`가능 ${w.rangeMeta[0]}`, ...w.conditions.filter((c) => c.label === "희망 보상").flatMap((c) => c.values.map((v) => `희망 ${v}`))]} className="t-body-xs c-alt" />
        </div>

        <SectionDivider />

        <section className="ds-stack" style={{ gap: 10 }}>
          <h2 className="t-heading-m c-strong">어떤 근무를 제안할까요?</h2>
          {mineShift && (
            <button type="button" role="radio" aria-checked={shift === "mine"} className={shift === "mine" ? "s15-option on" : "s15-option"} onClick={() => setShift("mine")}>
              <Radio on={shift === "mine"} />
              <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Meta items={["내 대타 요청", mineShift.store]} className="t-heading-s c-strong" />
                <Meta items={[mineShift.time, mineShift.tasks].filter(Boolean)} className="t-body-xs c-alt" />
              </span>
            </button>
          )}
          <button type="button" role="radio" aria-checked={shift === "new"} className={shift === "new" ? "s15-option on" : "s15-option"} onClick={() => setShift("new")}>
            <Radio on={shift === "new"} />
            <span className="ds-stack" style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <span className="t-heading-s c-strong">새 근무 조건 쓰기</span>
              <span className="t-body-xs c-alt">사장님이 직접 사람을 찾을 때</span>
            </span>
          </button>
        </section>

        {shift === "new" && !isMock() && (
          <div className="ds-stack" style={{ gap: 12 }}>
            <Input label="사업장명" placeholder="예) 하루오븐 베이커리" value={store} onChange={(e) => setStore(e.target.value)} />
            <Input
              label="기본 급여 (사장님 지급)"
              placeholder="75,000"
              suffix="원"
              inputMode="numeric"
              value={basePay}
              onChange={(e) => setBasePay(digits(e.target.value) ? won(digits(e.target.value)) : "")}
            />
          </div>
        )}

        <div className="s15-time">
          <Input label="시작" placeholder={shift === "mine" && mineShift ? mineShift.start : "10:00"} inputMode="numeric" value={start} onChange={(e) => setStart(e.target.value)} />
          <Input label="종료" placeholder={shift === "mine" && mineShift ? mineShift.end : "18:00"} inputMode="numeric" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <p className="t-body-xs c-alt">근무자가 일할 수 있는 시간 안에서 골라 주세요.</p>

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
          {BASE > 0 && (
            <InfoRow label="노쇼 보증금" value={<Meta items={[`${won(Math.floor(BASE / 200) * 100)}원`, "근무자가 수락하면 예치돼요"]} className="" />} />
          )}
          {short > 0 && WANTED !== null && (
            <div className="s15-warning">
              <img src={errorFilled} width={18} height={18} alt="" />
              <p className="t-body-xs c-strong">
                희망 보상({w.wantedText}, {won(WANTED)}원)보다 {won(short)}원 적어요
              </p>
            </div>
          )}
        </div>

        <SectionDivider />

        <Input label="메시지 (선택)" placeholder="예) 오픈 경험이 있으면 좋아요" value={message} onChange={(e) => setMessage(e.target.value)} />
      </Body>

      <CtaBar hint={submit.error ?? (sent ? "제안을 보냈어요. 근무자가 수락하면 알려드릴게요" : "근무자가 수락하고 사장님이 승인하면 거래가 확정돼요")}>
        <Button disabled={!ready || sent || submit.pending} onClick={() => submit.run()}>
          {sent ? "제안을 보냈어요" : "제안 보내기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}

function Radio({ on }: { on: boolean }) {
  return on ? <img src={radioOn} width={22} height={22} alt="" /> : <span className="s15-radio-off" />;
}
