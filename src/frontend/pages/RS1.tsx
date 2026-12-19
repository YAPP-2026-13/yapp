// RS1 이력서 등록 — Figma 80:1756. /my/resume/edit 로 오면 수정 모드(기존 값 채움)
// 업무 경험은 여러 건: 가게 · 맡은 일 · 분야 · 기간 · 한 일.
// 수정 모드는 GET /resumes/me 로 채운다. 저장 = PUT /resumes/me (경력까지 통째로) → 등록이면 마이 / 수정이면 내 이력서로
import { useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Field, Input, MultiChipGroup, Screen, ChipGroup } from "../ds/index.ts";
import { workersApi } from "../lib/api.workers.ts";
import { useAction, useQuery } from "../lib/query.ts";
import { DOC_OPTIONS, FIELD_OPTIONS, type Experience, type Resume } from "../mocks/resume.ts";
import { Pending } from "./_pending.tsx";
import "./RS.css";

const EMPTY: Experience = { place: "", role: "", field: "카페", period: "", duration: "", tasks: "" };

const BLANK: Resume = { name: "", fields: [], experiences: [{ ...EMPTY }], documents: [], intro: "" };

export default function RS1() {
  const editing = useLocation().pathname.endsWith("/edit");
  const q = useQuery(() => workersApi.myResume(), [], { enabled: editing });
  if (!editing) return <RS1Form editing={false} init={BLANK} />;
  if (q.data === undefined) return <Pending q={q} title="이력서 수정" />;
  // 이력서가 아직 없으면 빈 폼으로 (저장하면 새로 만들어진다)
  return <RS1Form editing init={q.data ?? BLANK} />;
}

function RS1Form({ editing, init }: { editing: boolean; init: Resume }) {
  const navigate = useNavigate();
  const [name, setName] = useState(init.name);
  const [fields, setFields] = useState<string[]>(init.fields);
  const [exps, setExps] = useState<Experience[]>(init.experiences.map((e) => ({ ...e })));
  const [docs, setDocs] = useState<string[]>(init.documents);
  const [intro, setIntro] = useState(init.intro);

  const setExp = (i: number, patch: Partial<Experience>) => setExps(exps.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const ready = name.trim() && fields.length > 0 && exps.some((e) => e.place.trim() && e.role.trim());
  const save = useAction(async () => {
    await workersApi.saveResume({ name, fields, experiences: exps, documents: docs, intro });
    navigate({ to: editing ? "/my/resume" : "/my", replace: true });
  });

  return (
    <Screen>
      <AppBar title={editing ? "이력서 수정" : "이력서 등록"} back />
      <main className="ds-body rs-body">
        <div className="ds-stack" style={{ gap: 6 }}>
          <h1 className="t-heading-l c-strong">{editing ? "이력서를 고쳐 볼까요?" : "어떤 일을 해 봤나요?"}</h1>
          <p className="t-body-s c-alt">
            {editing ? "바꿀 부분만 고쳐 주세요." : "이력서를 한 번 등록해 두면"}
            <br />
            {editing ? "근무 가능 시간을 올릴 때 고친 이력서를 써요." : "근무 가능 시간을 올릴 때마다 다시 쓸 수 있어요."}
          </p>
        </div>

        <Input label="이름" placeholder="이름을 입력해 주세요" value={name} onChange={(e) => setName(e.target.value)} />

        <Field label="근무 분야 (여러 개 선택)">
          <MultiChipGroup options={FIELD_OPTIONS} value={fields} onChange={setFields} />
        </Field>

        <Field label={<span className="ds-row" style={{ justifyContent: "space-between" }}>업무 경험 <span className="t-body-xs c-alt">{exps.length}건</span></span>} gap={12}>
          {exps.map((e, i) => (
            <section key={i} className="rs-exp-form">
              <div className="ds-row" style={{ justifyContent: "space-between" }}>
                <span className="t-heading-s c-strong">경력 {i + 1}</span>
                {exps.length > 1 && (
                  <button type="button" className="rs-remove t-body-xs" onClick={() => setExps(exps.filter((_, j) => j !== i))}>
                    삭제
                  </button>
                )}
              </div>
              <Input placeholder="가게 이름 · 예) 카페 소복 성수점" value={e.place} onChange={(ev) => setExp(i, { place: ev.target.value })} />
              <div className="rs-two">
                <Input placeholder="맡은 일 · 예) 바리스타" value={e.role} onChange={(ev) => setExp(i, { role: ev.target.value })} />
                <Input placeholder="기간 · 예) 2년" value={e.duration} onChange={(ev) => setExp(i, { duration: ev.target.value })} />
              </div>
              <Input placeholder="근무 시기 · 예) 2023.03 – 2025.02" value={e.period} onChange={(ev) => setExp(i, { period: ev.target.value })} />
              <ChipGroup options={FIELD_OPTIONS} value={[e.field]} onChange={([v]) => setExp(i, { field: v ?? e.field })} scroll />
              <textarea
                className="rs-textarea t-body-s"
                rows={3}
                placeholder="한 일 · 예) 에스프레소 추출, 오픈/마감 정산"
                value={e.tasks}
                onChange={(ev) => setExp(i, { tasks: ev.target.value })}
              />
            </section>
          ))}
          <button type="button" className="rs-add t-heading-s" onClick={() => setExps([...exps, { ...EMPTY }])}>
            + 경력 추가
          </button>
        </Field>

        <Field label="보유 서류 (선택)">
          <MultiChipGroup options={DOC_OPTIONS} value={docs} onChange={setDocs} />
        </Field>

        <Field label="한 줄 소개 (선택)">
          <textarea className="rs-textarea t-body-s" rows={2} placeholder="사장님에게 하고 싶은 말" value={intro} onChange={(e) => setIntro(e.target.value)} />
        </Field>

        <div className="rs-hint">
          <p className="t-heading-s c-normal">등록한 이력서는 어디서 보나요?</p>
          <p className="t-body-s c-neutral">마이 탭에서 언제든 다시 볼 수 있어요.</p>
        </div>
      </main>
      <CtaBar hint={save.error ?? undefined}>
        <Button disabled={!ready || save.pending} onClick={() => void save.run()}>
          {save.pending ? "저장 중…" : editing ? "저장하기" : "이력서 등록하기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}
