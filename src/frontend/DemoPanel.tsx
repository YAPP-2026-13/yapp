// 시연·테스트용 데모 패널 (오른쪽 아래). 역할을 고르면 그 사람의 첫 화면으로 바로 간다.
// API가 붙으면 여기서 데모 계정으로 로그인시키면 된다.
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { saveRole } from "./mocks/role.ts";
import "./DemoPanel.css";

const PERSONAS = [
  { key: "owner", emoji: "🧑‍🍳", label: "사장님", desc: "공유 링크로 승인 (S10)", to: "/approve/own-r1" },
  { key: "requester", emoji: "🙋", label: "대타 구하는 사람", desc: "대타 등록부터 (S04)", to: "/shifts/new" },
  { key: "worker", emoji: "🎅", label: "대타 할 사람", desc: "홈에서 대타 찾기 (S01)", to: "/" },
] as const;

const KEY = "demo-persona";

export function DemoPanel() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [persona, setPersona] = useState<string | null>(() => localStorage.getItem(KEY));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = PERSONAS.find((p) => p.key === persona);

  return (
    <div className={`demo-panel${open ? " open" : ""}`}>
      {open && (
        <div className="demo-sheet" role="dialog" aria-label="데모">
          <p className="t-label-xs-md demo-title">DEMO · 누구로 볼까요?</p>
          {PERSONAS.map((p) => (
            <button
              key={p.key}
              className={`demo-item${persona === p.key ? " on" : ""}`}
              onClick={() => {
                localStorage.setItem(KEY, p.key);
                if (p.key !== "owner") saveRole(p.key);
                setPersona(p.key);
                setOpen(false);
                navigate({ to: p.to });
              }}
            >
              <span className="emoji">{p.emoji}</span>
              <span className="txt">
                <strong className="t-heading-s">{p.label}</strong>
                <span className="t-body-xs">{p.desc}</span>
              </span>
            </button>
          ))}
          <div className="demo-links t-body-xs">
            <button onClick={() => { setOpen(false); navigate({ to: "/confirm" }); }}>화면 확인 보드</button>
            <button onClick={() => { setOpen(false); navigate({ to: "/screens" }); }}>화면 목록</button>
            <button onClick={() => { setOpen(false); navigate({ to: "/login" }); }}>로그인</button>
          </div>
        </div>
      )}
      <button className="demo-fab t-label-xs-md" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "닫기" : current ? `${current.emoji} ${current.label}` : "🧪 데모"}
      </button>
    </div>
  );
}
