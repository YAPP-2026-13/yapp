// L02 회원가입 · 계정 만들기 (1/2) — Figma 138:2790
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, Input, Screen } from "../ds/index.ts";

const FIELDS = [
  { key: "loginId", label: "아이디", placeholder: "아이디를 입력해 주세요" },
  { key: "password", label: "비밀번호", placeholder: "비밀번호를 입력해 주세요", type: "password" },
  { key: "name", label: "이름", placeholder: "홍길동" },
  { key: "age", label: "나이", placeholder: "숫자만 입력해 주세요", inputMode: "numeric" as const },
  { key: "birthDate", label: "생년월일", placeholder: "YYYY.MM.DD", type: "date" },
  { key: "phone", label: "전화번호", placeholder: "010-0000-0000", type: "tel", inputMode: "tel" as const },
];

/** L02 → L03 사이에 입력값을 잠깐 들고 있는 곳 (가입은 L03에서 역할을 고른 뒤 한 번에) */
export const SIGNUP_DRAFT_KEY = "signup-draft";

export default function L02() {
  const navigate = useNavigate();
  const [form, setForm] = useState<Record<string, string>>(() => JSON.parse(sessionStorage.getItem(SIGNUP_DRAFT_KEY) ?? "{}"));
  const filled = FIELDS.every((f) => form[f.key]?.trim());
  return (
    <Screen>
      <AppBar title="회원가입" back bell={false} />
      <main className="ds-body" style={{ gap: 28, paddingTop: 28 }}>
        <div className="ds-stack" style={{ gap: 10, alignItems: "flex-start" }}>
          <Badge>1/2</Badge>
          <h1 className="t-heading-xl c-strong">계정을 만들어요</h1>
          <p className="t-body-s c-alt">정보를 입력하면 바로 가입돼요.</p>
        </div>
        <div className="ds-stack" style={{ gap: 16 }}>
          {FIELDS.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              placeholder={f.placeholder}
              type={f.type}
              inputMode={f.inputMode}
              value={form[f.key] ?? ""}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          ))}
        </div>
      </main>
      <CtaBar>
        <Button
          disabled={!filled}
          onClick={() => {
            sessionStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(form));
            navigate({ to: "/signup/role" });
          }}
        >
          다음
        </Button>
      </CtaBar>
    </Screen>
  );
}
