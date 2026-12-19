// L01 로그인 — Figma 132:2741 (API 연결 전: 버튼은 홈으로 이동만)
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AppBar, Badge, Button, Input, Screen } from "../ds/index.ts";

export default function L01() {
  const navigate = useNavigate();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  return (
    <Screen>
      <AppBar title="로그인" />
      <form
        className="ds-body"
        style={{ gap: 32, paddingTop: 32 }}
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: "/" });
        }}
      >
        <div className="ds-stack" style={{ gap: 12, alignItems: "flex-start" }}>
          <Badge tone="strong">SOLO EXCHANGE</Badge>
          <h1 className="t-heading-xl c-strong">
            크리스마스에 뭐해?
            <br />
            솔로면 일이라도 하자 🎄
          </h1>
          <p className="t-body-s c-alt">아이디와 비밀번호를 입력하고 바로 시작하세요.</p>
        </div>
        <div className="ds-stack" style={{ gap: 16 }}>
          <Input label="아이디" placeholder="아이디를 입력하세요" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} />
          <Input label="비밀번호" type="password" placeholder="비밀번호를 입력하세요" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        <Button disabled={!id || !pw}>로그인</Button>
      </form>
      <p className="t-body-xs c-alt" style={{ textAlign: "center", padding: "12px 16px 28px" }}>
        계정이 없나요?{" "}
        <Link to="/signup" className="c-strong" style={{ fontWeight: 600 }}>
          회원가입
        </Link>
      </p>
    </Screen>
  );
}
