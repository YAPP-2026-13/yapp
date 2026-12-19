// L03 회원가입 · 역할 선택 (2/2) — Figma 138:2839
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Button, CtaBar, RoleCard, Screen } from "../ds/index.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction } from "../lib/query.ts";
import { signup, switchRole } from "../lib/session.ts";
import { CharAvatar, type Character } from "./_charAvatar.tsx";
import { SignupHero } from "./_signupHero.tsx";
import { SIGNUP_DRAFT_KEY } from "./L02.tsx";

type Role = "requester" | "worker";
const ROLES: { role: Role; character: Character; title: string; description: string }[] = [
  { role: "requester", character: "santa", title: "대타 요청자", description: "대타를 구하는 사람이에요.\n내 근무를 대신해 줄 사람을 찾아요." },
  { role: "worker", character: "reindeer", title: "대타 근무자", description: "대타로 일하는 사람이에요.\n남는 시간에 일하고 보상을 받아요." },
];

export default function L03() {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  // 가입: 요청자는 홈(S01B 근무 가능 인력), 근무자는 이력서 등록부터
  const done = (r: Role) => navigate({ to: r === "worker" ? "/my/resume/new" : "/workers", replace: true });
  const submit = useAction(async (r: Role) => {
    if (isMock()) {
      await switchRole(r);
      return done(r);
    }
    const f = JSON.parse(sessionStorage.getItem(SIGNUP_DRAFT_KEY) ?? "{}") as Record<string, string>;
    if (!f.loginId) throw new Error("계정 정보가 없어요. 이전 화면에서 다시 입력해 주세요.");
    await signup({
      loginId: f.loginId.trim(),
      password: f.password ?? "",
      name: (f.name ?? "").trim(),
      age: Number(f.age),
      birthDate: f.birthDate ?? "",
      phone: (f.phone ?? "").trim(),
      role: r,
    });
    sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
    done(r);
  });
  return (
    <Screen>
      <AppBar title="회원가입" back bell={false} />
      <main className="ds-body signup-body" style={{ gap: 28, paddingTop: 28 }}>
        <SignupHero step={2} title="어떤 역할로 시작할까요?" description="선택한 역할에 맞는 홈으로 바로 이동해요." />
        <div className="ds-stack" role="radiogroup" style={{ gap: 12 }}>
          {ROLES.map((r) => (
            <RoleCard key={r.role} avatar={<CharAvatar character={r.character} size={44} />} title={r.title} description={r.description} selected={role === r.role} onSelect={() => setRole(r.role)} />
          ))}
        </div>
      </main>
      <CtaBar hint={submit.error ?? undefined}>
        <Button disabled={!role || submit.pending} onClick={() => role && submit.run(role)}>
          {submit.pending ? "가입 중…" : "가입하고 시작하기"}
        </Button>
      </CtaBar>
    </Screen>
  );
}
