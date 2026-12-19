// L01 로그인 — Figma 132:2741 기반, 홈과 같은 크리스마스 톤으로 꾸밈 (API 연결 전: 홈으로 이동만)
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Icon, Input } from "../ds/index.ts";
import { homeOf } from "../mocks/role.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import "./L01.css";

// 눈송이 위치·속도는 고정값 (렌더마다 바뀌지 않게)
const SNOW = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 4 + ((i * 7) % 5),
  delay: -((i * 1.7) % 9),
  dur: 7 + ((i * 3) % 6),
}));

export default function L01() {
  const navigate = useNavigate();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);

  return (
    <div className="ds-screen bg-home l01">
      <div className="l01-snow" aria-hidden>
        {SNOW.map((s, i) => (
          <span key={i} style={{ left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }} />
        ))}
      </div>

      <section className="l01-hero">
        <p className="l01-brand">SOLO EXCHANGE</p>
        <div className="l01-chars" aria-hidden>
          <span className="c c1"><CharAvatar character="reindeer" size={64} /></span>
          <span className="c c2"><CharAvatar character="santa" size={64} /></span>
          <span className="c c3"><CharAvatar character="snowman" size={64} /></span>
        </div>
        <h1 className="t-display-l c-strong">
          크리스마스에 뭐해?
          <br />
          <mark>솔로면 일이라도 하자</mark> 🎄
        </h1>
        <div className="l01-ticker t-body-xs">
          <Icon name="flame" size={14} />
          지금 열린 대타 <b>128건</b>
          <span className="dot" />
          평균 총보상 <b>98,000원</b>
        </div>
      </section>

      <form
        className="l01-card"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: homeOf() });
        }}
      >
        <Input label="아이디" placeholder="아이디를 입력하세요" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} />
        <Input
          label="비밀번호"
          type={showPw ? "text" : "password"}
          placeholder="비밀번호를 입력하세요"
          autoComplete="current-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          suffix={pw ? (showPw ? "숨기기" : "보기") : undefined}
          onSuffixClick={() => setShowPw(!showPw)}
        />
        <Button block disabled={!id || !pw}>로그인</Button>
        <p className="l01-signup t-body-xs">
          처음이에요?{" "}
          <Link to="/signup">회원가입하고 대타 시작하기</Link>
        </p>
      </form>

      <button type="button" className="l01-peek t-body-xs" onClick={() => navigate({ to: "/" })}>
        로그인 없이 구경하기 →
      </button>
    </div>
  );
}
