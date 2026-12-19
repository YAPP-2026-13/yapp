// 회원가입 L02 · L03 머리 부분 — 캔디 진행 막대 + 단계, 제목·설명 (Figma 138:2800 · 138:2849)
import type { ReactNode } from "react";
import { StripeBar } from "./_A07Result.tsx";
import "./_signupHero.css";

export function SignupHero({ step, title, description, sticker }: { step: 1 | 2; title: string; description: string; sticker?: ReactNode }) {
  return (
    <div className="signup-hero">
      <div className="progress">
        <StripeBar tone="red" />
        <span className="t-label-xs-md c-strong">{step}/2 단계</span>
      </div>
      <div className="title-row">
        <div className="texts">
          <h1 className="t-heading-xl c-strong">{title}</h1>
          <p className="t-body-s c-alt">{description}</p>
        </div>
        {sticker}
      </div>
    </div>
  );
}
