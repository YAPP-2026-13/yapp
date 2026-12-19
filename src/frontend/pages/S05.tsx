// S05 근무 가능 시간 등록 — Figma 35:353
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, Chip, ChipGroup, CtaBar, Dot, Field, HourTimeline, Icon, Input, MultiChipGroup, Screen, SectionDivider, ToggleRow } from "../ds/index.ts";
import "./S05.css";

const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S05() {
  const navigate = useNavigate();
  const [range, setRange] = useState<[number, number]>([10, 18]);
  const [minHours, setMinHours] = useState(["4시간"]);
  const [areaText, setAreaText] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const [distance, setDistance] = useState(["3km"]);
  const [fields, setFields] = useState(["카페", "판매"]);
  const [payType, setPayType] = useState(["시급"]);
  const [minPay, setMinPay] = useState("");
  const [workType, setWorkType] = useState(["모두 가능"]);
  const [urgent, setUrgent] = useState(["30분"]);

  const ready = (areas.length > 0 || areaText.trim() !== "") && fields.length > 0 && minPay !== "";

  const addArea = () => {
    const next = areaText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !areas.includes(s));
    if (next.length) setAreas([...areas, ...next]);
    setAreaText("");
  };

  return (
    <Screen>
      <AppBar title="근무 가능 시간 등록" back />
      <main className="ds-body s05-body">
        <section className="s05-intro">
          <div className="ds-stack" style={{ flex: 1, gap: 4 }}>
            <h2 className="t-heading-l c-strong">크리스마스에 언제 일할 수 있나요?</h2>
            <p className="t-body-s c-alt">조건에 맞는 대타를 먼저 보여주고, 사장님과 알바생의 직접 제안도 받을 수 있어요.</p>
          </div>
          <Icon name="money-candle" className="s05-candle" />
        </section>

        <section className="s05-resume">
          <div className="ds-stack" style={{ flex: 1, gap: 4 }}>
            <p className="t-heading-s c-normal">등록한 이력서</p>
            <div className="ds-meta t-body-xs c-alt">
              <span>카페 바리스타 2년</span>
              <Dot />
              <span>보건증 있음</span>
            </div>
          </div>
          <Button variant="text" block={false} className="s05-resume-btn" onClick={() => navigate({ to: "/my/resume" })}>
            이력서 보기
          </Button>
        </section>

        <SectionDivider />

        <Field label="근무 가능 시간 (12/25, 끌어서 선택)">
          <HourTimeline range={range} onChange={setRange} />
          <p className="t-body-xs c-alt">
            선택: {pad(range[0])} – {pad(range[1])} ({range[1] - range[0]}시간)
          </p>
        </Field>

        <Field label="최소 근무 시간">
          <ChipGroup options={["1시간", "2시간", "4시간", "상관없음"]} value={minHours} onChange={setMinHours} />
        </Field>

        <SectionDivider />

        <div className="ds-stack" style={{ gap: 10 }}>
          <Input
            label="활동 지역"
            placeholder="성수동, 건대입구"
            suffix="추가"
            value={areaText}
            onChange={(e) => setAreaText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addArea()}
            onSuffixClick={addArea}
          />
          {areas.length > 0 && (
            <div className="ds-chips">
              {areas.map((a) => (
                <Chip key={a} label={`${a} ✕`} selected onClick={() => setAreas(areas.filter((x) => x !== a))} />
              ))}
            </div>
          )}
        </div>

        <Field label="이동 거리">
          <ChipGroup options={["1km", "3km", "5km", "10km"]} value={distance} onChange={setDistance} />
        </Field>

        <SectionDivider />

        <Field label="근무 분야">
          <MultiChipGroup options={["카페", "음식점", "판매", "행사", "기타"]} value={fields} onChange={setFields} />
        </Field>

        <Field label="희망 최소 보상">
          <ChipGroup options={["시급", "총 보상"]} value={payType} onChange={setPayType} />
          <Input
            inputMode="numeric"
            placeholder={payType[0] === "시급" ? "13,000" : "100,000"}
            suffix="원 이상"
            value={minPay}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/[^0-9]/g, ""));
              setMinPay(n ? n.toLocaleString("ko-KR") : "");
            }}
          />
        </Field>

        <Field label="근무 방식">
          <ChipGroup options={["일반 근무", "대기 근무", "모두 가능"]} value={workType} onChange={setWorkType} />
        </Field>

        <Field label="긴급 대응 (호출 후 도착)">
          <ChipGroup options={["15분", "30분", "1시간", "어려움"]} value={urgent} onChange={setUrgent} />
        </Field>

        <ToggleRow label="프로필 공개" description="기존 알바생과 사장님이 직접 근무를 제안할 수 있어요" defaultOn />
      </main>

      <CtaBar>
        <Button disabled={!ready} onClick={() => navigate({ to: "/workers" })}>등록하기</Button>
      </CtaBar>
    </Screen>
  );
}
