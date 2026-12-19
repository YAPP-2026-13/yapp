// L02 회원가입 · 계정 만들기 (1/2) — Figma 138:2790
// 입력칸마다 바로 확인한다: 칸을 벗어나면(blur) 안내가 뜨고, 그 뒤로는 칠 때마다 바뀐다.
// 모든 칸이 맞아야 '다음'이 켜진다. 규칙은 서버 signupSchema 와 같다.
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, Input, Screen } from "../ds/index.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import { SignupHero } from "./_signupHero.tsx";
import "./L02.css";

type Key = "loginId" | "password" | "passwordConfirm" | "name" | "age" | "birthDate" | "phone";
type Field = {
  key: Key;
  label: string;
  placeholder: string;
  type?: string;
  inputMode?: "numeric" | "tel";
  hint?: string;
  check: (v: string, form: Record<string, string>) => string | null;
};

const FIELDS: Field[] = [
  {
    key: "loginId",
    label: "아이디",
    placeholder: "아이디를 입력해 주세요",
    hint: "영문·숫자·_ . - 로 3~30자",
    check: (v) =>
      !v.trim() ? "아이디를 입력해 주세요"
      : v.trim().length < 3 ? "3자 이상으로 정해 주세요"
      : v.trim().length > 30 ? "30자까지 쓸 수 있어요"
      : !/^[a-zA-Z0-9_.-]+$/.test(v.trim()) ? "영문·숫자·_ . - 만 쓸 수 있어요"
      : null,
  },
  {
    key: "password",
    label: "비밀번호",
    placeholder: "비밀번호를 입력해 주세요",
    type: "password",
    hint: "6자 이상",
    check: (v) => (!v ? "비밀번호를 입력해 주세요" : v.length < 6 ? `6자 이상으로 정해 주세요 (지금 ${v.length}자)` : v.length > 100 ? "100자까지 쓸 수 있어요" : null),
  },
  {
    key: "passwordConfirm",
    label: "비밀번호 확인",
    placeholder: "비밀번호를 한 번 더 입력해 주세요",
    type: "password",
    check: (v, f) => (!v ? "비밀번호를 한 번 더 입력해 주세요" : v !== f.password ? "위 비밀번호와 같게 입력해 주세요" : null),
  },
  { key: "name", label: "이름", placeholder: "홍길동", check: (v) => (!v.trim() ? "이름을 입력해 주세요" : v.trim().length > 30 ? "30자까지 쓸 수 있어요" : null) },
  {
    key: "age",
    label: "나이",
    placeholder: "숫자만 입력해 주세요",
    inputMode: "numeric",
    check: (v) => {
      if (!v.trim()) return "나이를 입력해 주세요";
      if (!/^\d+$/.test(v.trim())) return "숫자만 입력해 주세요";
      const n = Number(v);
      return n < 14 ? "만 14세부터 가입할 수 있어요" : n > 100 ? "나이를 다시 확인해 주세요" : null;
    },
  },
  {
    key: "birthDate",
    label: "생년월일",
    placeholder: "YYYY.MM.DD",
    type: "date",
    check: (v) => {
      if (!v) return "생년월일을 골라 주세요";
      const d = new Date(v.replaceAll(".", "-"));
      if (Number.isNaN(d.getTime()) || !/^\d{4}[-.]\d{2}[-.]\d{2}$/.test(v)) return "날짜를 다시 확인해 주세요";
      return d > new Date() ? "오늘 이전 날짜로 골라 주세요" : null;
    },
  },
  {
    key: "phone",
    label: "전화번호",
    placeholder: "010-0000-0000",
    type: "tel",
    inputMode: "tel",
    check: (v) => (!v.trim() ? "전화번호를 입력해 주세요" : !/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(v.trim()) ? "010-0000-0000 형식으로 입력해 주세요" : null),
  },
];

/** L02 → L03 사이에 입력값을 잠깐 들고 있는 곳 (가입은 L03에서 역할을 고른 뒤 한 번에) */
export const SIGNUP_DRAFT_KEY = "signup-draft";

/** 숫자만 쳐도 010-1234-5678 모양으로 하이픈을 넣는다 */
const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

export default function L02() {
  const navigate = useNavigate();
  const [form, setForm] = useState<Record<string, string>>(() => JSON.parse(sessionStorage.getItem(SIGNUP_DRAFT_KEY) ?? "{}"));
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const errors = Object.fromEntries(FIELDS.map((f) => [f.key, f.check(form[f.key] ?? "", form)])) as Record<Key, string | null>;
  const valid = FIELDS.every((f) => !errors[f.key]);

  const setValue = (key: Key, raw: string) => setForm((prev) => ({ ...prev, [key]: key === "phone" ? formatPhone(raw) : raw }));

  const field = (f: Field) => {
    const value = form[f.key] ?? "";
    const err = touched[f.key] ? errors[f.key] : null;
    const ok = touched[f.key] && !errors[f.key];
    return (
      <div key={f.key} className={`l02-field${err ? " is-error" : ""}${ok ? " is-ok" : ""}${value ? "" : " is-empty"}`}>
        <Input
          label={f.label}
          placeholder={f.placeholder}
          type={f.type}
          inputMode={f.inputMode}
          value={value}
          aria-invalid={!!err}
          onChange={(e) => setValue(f.key, e.target.value)}
          onBlur={() => value && setTouched((t) => ({ ...t, [f.key]: true }))}
        />
        {err ? (
          <p className="l02-msg t-body-xs" role="alert">{err}</p>
        ) : ok ? (
          <p className="l02-msg t-body-xs">확인했어요</p>
        ) : f.hint ? (
          <p className="l02-msg is-hint t-body-xs">{f.hint}</p>
        ) : null}
      </div>
    );
  };

  return (
    <Screen>
      <AppBar title="회원가입" back bell={false} />
      <main className="ds-body signup-body" style={{ gap: 28, paddingTop: 28 }}>
        <SignupHero step={1} title="계정을 만들어요" description="정보를 입력하면 바로 가입돼요." sticker={<CharAvatar character="elf" size={64} />} />
        <div className="ds-stack" style={{ gap: 16 }}>
          {FIELDS.map((f) =>
            // 나이·생년월일은 한 줄에 나란히
            f.key === "birthDate" ? null : f.key === "age" ? (
              <div key="age-birth" className="l02-pair">
                {field(f)}
                {field(FIELDS.find((x) => x.key === "birthDate")!)}
              </div>
            ) : (
              field(f)
            ),
          )}
        </div>
      </main>
      <CtaBar>
        <Button
          disabled={!valid}
          onClick={() => {
            const { passwordConfirm: _, ...draft } = form;
            sessionStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify(draft));
            navigate({ to: "/signup/role" });
          }}
        >
          다음
        </Button>
      </CtaBar>
    </Screen>
  );
}
