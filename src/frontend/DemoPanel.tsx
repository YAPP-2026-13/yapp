// 시연·테스트용 데모 패널 (오른쪽 아래). 역할을 고르면 그 시드 계정으로 로그인하고 첫 화면으로 간다.
// 목 모드(?mock=1)면 로그인 없이 화면만 옮긴다.
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { isMock } from "./lib/mockMode.ts";
import { login, signup, switchRole, useMe } from "./lib/session.ts";
import "./DemoPanel.css";

const PERSONAS = [
  { key: "requester", emoji: "🙋", label: "대타 구하는 사람", desc: "테스트 계정 requester로 로그인", to: "/workers", loginId: "requester", name: "이지민" },
  { key: "worker", emoji: "🎅", label: "대타 할 사람", desc: "테스트 계정 worker로 로그인", to: "/", loginId: "worker", name: "김하린" },
] as const;

const DEMO_PASSWORD = "demo1234";

const KEY = "demo-persona";

export function DemoPanel() {
  const navigate = useNavigate();
  // 기본으로 펼쳐 둔다. 직접 닫으면 그 탭에서는 닫힌 채로 둔다.
  // 넓은 화면(휴대폰 틀 바깥에 자리가 있음)에서는 기본으로 펼쳐 둔다. 휴대폰 화면에서는 접어 둔다.
  const wide = typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches;
  const [open, setOpenState] = useState(() => wide && sessionStorage.getItem("demo-closed") !== "1");
  const setOpen = (v: boolean) => {
    if (v) sessionStorage.removeItem("demo-closed");
    else sessionStorage.setItem("demo-closed", "1");
    setOpenState(v);
  };
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { me } = useMe();
  // 라벨은 실제 로그인한 역할을 따른다 (마이에서 역할을 바꿔도 맞게)
  const current = me ? PERSONAS.find((p) => p.key === me.role) : null;

  return (
    <div className={`demo-panel${open ? " open" : ""}`}>
      {open && (
        <div className="demo-sheet" role="dialog" aria-label="데모">
          <p className="t-label-xs-md demo-title">DEMO · 누구로 볼까요?</p>
          {PERSONAS.map((p) => (
            <button
              key={p.key}
              className={`demo-item${current?.key === p.key ? " on" : ""}`}
              onClick={async () => {
                setError(null);
                if (p.loginId && isMock()) await switchRole(p.loginId);
                if (p.loginId && !isMock()) {
                  try {
                    // 테스트 계정으로 로그인. DB에 없으면(새 DB 등) 같은 아이디로 가입해서 들어간다.
                    await login(p.loginId, DEMO_PASSWORD).catch(() =>
                      signup({ loginId: p.loginId, password: DEMO_PASSWORD, name: p.name, age: 24, birthDate: "2002-01-01", phone: "010-0000-0000", role: p.key }),
                    );
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "로그인하지 못했어요. 다시 눌러 주세요.");
                    return;
                  }
                }
                localStorage.setItem(KEY, p.key);
                navigate({ to: p.to, replace: true });
              }}
            >
              <span className="emoji">{p.emoji}</span>
              <span className="txt">
                <strong className="t-heading-s">{p.label}</strong>
                <span className="t-body-xs">{p.desc}</span>
              </span>
            </button>
          ))}
          {error && <p className="t-body-xs" style={{ color: "var(--text-primary-normal)" }}>{error}</p>}
          <div className="demo-links t-body-xs">
            <button onClick={() => { navigate({ to: "/confirm" }); }}>화면 확인 보드</button>
            <button onClick={() => { navigate({ to: "/login", state: { manualLogin: true } as never }); }}>로그인</button>
          </div>
        </div>
      )}
      <button className="demo-fab t-label-xs-md" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "닫기" : (
          <>
            {current ? current.emoji : "🧪"}
            <span className="demo-fab-label"> {current ? current.label : "데모"}</span>
          </>
        )}
      </button>
    </div>
  );
}
