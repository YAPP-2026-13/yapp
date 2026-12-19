// RS1 이력서 등록 — Figma 80:1756. /my/resume/edit 로 오면 수정 모드(기존 값 채움)
// (API 연결 전: 저장하면 마이페이지 / 수정이면 내 이력서로)
import { useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Input, Screen } from "../ds/index.ts";
import "./RS.css";

const FIELDS = [
  { key: "name", label: "이름", placeholder: "이름을 입력해 주세요", required: true },
  { key: "field", label: "근무 분야", placeholder: "예) 카페", required: true },
  { key: "experience", label: "업무 경험", placeholder: "예) 카페 바리스타 2년", required: true },
  { key: "documents", label: "보유 서류 (선택)", placeholder: "예) 보건증", required: false },
];

// 목 데이터: 지금 등록돼 있는 이력서 (RS2와 같은 값)
const SAVED = { name: "김하린", field: "카페", experience: "카페 바리스타 2년", documents: "보건증" };

export default function RS1() {
  const navigate = useNavigate();
  const editing = useLocation().pathname.endsWith("/edit");
  const [form, setForm] = useState<Record<string, string>>(editing ? SAVED : {});
  const ready = FIELDS.every((f) => !f.required || form[f.key]?.trim());
  return (
    <Screen>
      <AppBar title={editing ? "이력서 수정" : "이력서 등록"} back />
      <main className="ds-body rs-body">
        <div className="ds-stack" style={{ gap: 6 }}>
          <h1 className="t-heading-l c-strong">{editing ? "이력서를 고쳐볼까요?" : "어떤 일을 해봤나요?"}</h1>
          <p className="t-body-s c-alt">
            이력서를 한 번 등록해 두면
            <br />
            근무 가능 시간을 올릴 때마다 다시 쓸 수 있어요.
          </p>
        </div>
        <div className="ds-stack" style={{ gap: 16 }}>
          {FIELDS.map((f) => (
            <Input key={f.key} label={f.label} placeholder={f.placeholder} value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
          ))}
        </div>
        <div className="rs-hint">
          <p className="t-heading-s c-normal">등록한 이력서는 어디서 보나요?</p>
          <p className="t-body-s c-neutral">마이페이지에서 등록한 이력서를 다시 볼 수 있어요.</p>
        </div>
      </main>
      <CtaBar>
        {/* Figma 연결은 S01-B → 안내 문구대로 마이페이지로 보낸다 */}
        <Button disabled={!ready} onClick={() => navigate({ to: editing ? "/my/resume" : "/my" })}>
          {editing ? "수정 완료" : "이력서 등록하기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}
