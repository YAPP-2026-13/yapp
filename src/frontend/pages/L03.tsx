// L03 회원가입 · 역할 선택 (2/2) — Figma 138:2839
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, Button, CtaBar, RoleCard, Screen } from "../ds/index.ts";
import { isMock } from "../lib/mockMode.ts";
import { useAction } from "../lib/query.ts";
import { signup, switchRole } from "../lib/session.ts";
import { SIGNUP_DRAFT_KEY } from "./L02.tsx";

type Role = "requester" | "worker";
const ROLES: { role: Role; emoji: string; title: string; description: string }[] = [
  { role: "requester", emoji: "🙋", title: "대타 요청자", description: "대타를 구하는 사람이에요. 내 근무를 대신해 줄 사람을 찾아요." },
  { role: "worker", emoji: "🎅", title: "대타 근무자", description: "대타로 일하는 사람이에요. 남는 시간에 일하고 보상을 받아요." },
];

export default function L03() {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  // 가입: 요청자는 홈(S01B 근무 가능 인력), 근무자는 이력서 등록부터
  const done = (r: Role) => navigate({ to: r === "worker" ? "/my/resume/new" : "/workers" });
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
      <main className="ds-body" style={{ gap: 28, paddingTop: 28 }}>
        <div className="ds-stack" style={{ gap: 10, alignItems: "flex-start" }}>
          <Badge>2/2</Badge>
          <h1 className="t-heading-xl c-strong">어떤 역할로 시작할까요?</h1>
          <p className="t-body-s c-alt">선택한 역할에 맞는 홈으로 바로 이동해요.</p>
        </div>
        <div className="ds-stack" role="radiogroup" style={{ gap: 12 }}>
          {ROLES.map((r) => (
            <RoleCard key={r.role} emoji={r.emoji} title={r.title} description={r.description} selected={role === r.role} onSelect={() => setRole(r.role)} />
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
