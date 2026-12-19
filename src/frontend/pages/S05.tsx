// S05 근무 가능 시간 등록 — Figma 35:353
// GET /availability/me(+ /resumes/me 요약)로 채우고, 등록하기 = PUT /availability/me
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, Chip, ChipGroup, CtaBar, Dot, Field, HourTimeline, Icon, Input, MultiChipGroup, Screen, SectionDivider, ToggleRow } from "../ds/index.ts";
import { workersApi } from "../lib/api.workers.ts";
import { useAction, useQuery } from "../lib/query.ts";
import type { AvailabilityForm } from "../mocks/workers.ts";
import { Pending } from "./_pending.tsx";
import "./S05.css";

const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function S05() {
  const q = useQuery(() => workersApi.availability(), []);
  if (!q.data) return <Pending q={q} title="근무 가능 시간 등록" />;
  return <S05Form init={q.data.form} resume={q.data.resume} date={q.data.date} />;
}

function S05Form({ init, resume, date }: { init: AvailabilityForm; resume: string[] | null; date: string }) {
  const navigate = useNavigate();
  const [range, setRange] = useState<[number, number]>(init.range);
  const [minHours, setMinHours] = useState([init.minHours]);
  const [areaText, setAreaText] = useState("");
  const [areas, setAreas] = useState<string[]>(init.areas);
  const [distance, setDistance] = useState([init.distance]);
  const [fields, setFields] = useState(init.fields);
  const [payType, setPayType] = useState([init.payType]);
  const [minPay, setMinPay] = useState(init.minPay);
  const [workType, setWorkType] = useState([init.workType]);
  const [urgent, setUrgent] = useState([init.urgent]);
  const [isPublic, setIsPublic] = useState(init.isPublic);
  // 필수(지역·분야·최소 보상)를 채우기 전엔 등록 버튼을 끈다. 입력만 하고 "추가"를 안 누른 지역도 친다
  const typedAreas = areaText.split(",").map((s) => s.trim()).filter((s) => s && !areas.includes(s));
  const ready = areas.length + typedAreas.length > 0 && fields.length > 0 && minPay !== "";
  const save = useAction(async () => {
    await workersApi.saveAvailability(
      {
        range,
        minHours: minHours[0] ?? "상관없음",
        areas: [...areas, ...typedAreas],
        distance: distance[0] ?? "3km",
        fields,
        payType: payType[0] ?? "시급",
        minPay,
        workType: workType[0] ?? "모두 가능",
        urgent: urgent[0] ?? "어려움",
        isPublic,
      },
      date,
    );
    navigate({ to: "/", replace: true });
  });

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
            <p className="t-body-s c-alt">조건에 맞는 대타를 먼저 보여드려요.<br />사장님과 알바생에게 직접 제안도 받을 수 있어요.</p>
          </div>
          <Icon name="money-candle" className="s05-candle" />
        </section>

        <section className="s05-resume">
          <div className="ds-stack" style={{ flex: 1, gap: 4 }}>
            <p className="t-heading-s c-normal">등록한 이력서</p>
            <div className="ds-meta t-body-xs c-alt">
              {resume ? (
                resume.map((t, i) => (
                  <span key={t} style={{ display: "contents" }}>
                    {i > 0 && <Dot />}
                    <span>{t}</span>
                  </span>
                ))
              ) : (
                <span>아직 등록한 이력서가 없어요</span>
              )}
            </div>
          </div>
          <Button variant="text" block={false} className="s05-resume-btn" onClick={() => navigate({ to: resume ? "/my/resume" : "/my/resume/new" })}>
            {resume ? "이력서 보기" : "이력서 등록하기"}
          </Button>
        </section>

        <SectionDivider />

        <Field label={`근무 가능 시간 (${date.slice(5).replace("-", "/")}, 끌어서 선택)`}>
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

        <Field label="부르면 얼마나 걸리나요?">
          <ChipGroup options={["15분", "30분", "1시간", "어려움"]} value={urgent} onChange={setUrgent} />
        </Field>

        <ToggleRow label="프로필 공개" description="기존 알바생과 사장님이 직접 근무를 제안할 수 있어요" on={isPublic} onChange={setIsPublic} />
      </main>

      <CtaBar hint={save.error ?? undefined}>
        <Button disabled={!ready || save.pending || range[1] <= range[0]} onClick={() => void save.run()}>
          {save.pending ? "저장 중…" : "가능 시간 등록하기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}
