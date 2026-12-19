// LND 랜딩 — 로그인 안 한 사람이 처음 보는 화면. 시작하기(/signup)·로그인(/login)
// 홈과 같은 크리스마스 톤: 빨강은 누르는 것, 라임은 강조, 초록은 보상.
import { useNavigate } from "@tanstack/react-router";
import { Button, Icon } from "../ds/index.ts";
import { api } from "../lib/api.ts";
import { useQuery } from "../lib/query.ts";
import { CharAvatar } from "./_charAvatar.tsx";
import heroGift from "../assets/img/hero-gift.svg";
import heroPerson from "../assets/img/hero-person.svg";
import heroGlow from "../assets/img/hero-glow.svg";
import heroClock from "../assets/img/hero-clock.svg";
import "./Landing.css";

// 눈송이 위치·속도는 고정값 (렌더마다 바뀌지 않게)
const SNOW = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 41) % 100,
  size: 4 + ((i * 7) % 5),
  delay: -((i * 1.3) % 9),
  dur: 8 + ((i * 3) % 6),
}));

const VALUES = [
  { img: heroPerson, title: "커플은 쉬고, 솔로는 벌고", desc: "크리스마스 근무를 대신 맡아 주고 추가 보상까지 받아요." },
  { img: heroGift, title: "보상은 경매로 올라가요", desc: "급할수록 추가 보상이 붙어요. 원하는 금액을 직접 제안해요." },
  { img: heroClock, title: "사장님 승인까지 한 번에", desc: "링크 하나로 사장님이 승인하고, 확정되면 바로 채팅해요." },
];

export default function Landing() {
  const navigate = useNavigate();
  const stats = useQuery(() => api.market(), []).data;

  return (
    <div className="lnd">
      <div className="lnd-snow" aria-hidden>
        {SNOW.map((s, i) => (
          <span key={i} style={{ left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }} />
        ))}
      </div>

      <div className="lnd-wrap">
        <section className="lnd-hero">
          <p className="lnd-brand">대타 클로스</p>
          <div className="lnd-art" aria-hidden>
            <img className="glow" src={heroGlow} alt="" />
            <span className="c c1"><CharAvatar character="elf" size={64} /></span>
            <span className="c c2"><CharAvatar character="santa" size={64} /></span>
            <span className="c c3"><CharAvatar character="penguin" size={64} /></span>
          </div>
          <h1 className="t-display-l c-strong">
            솔로인데
            <br />
            <mark>크리스마스에 쉬어서 뭐해?</mark>
          </h1>
          <p className="t-body-s c-neutral lnd-sub">
            커플은 크리스마스를 즐기고,
            <br />
            솔로는 대타를 뛰고 추가 보상을 받아요 🎄
          </p>
          <div className="lnd-ticker t-body-xs">
            <Icon name="flame" size={14} />
            지금 열린 대타 <b>{stats?.open ?? "-"}</b>
            <span className="dot" />
            평균 총보상 <b>{stats?.average ?? "-"}</b>
          </div>
        </section>

        <section className="lnd-side">
          <ul className="lnd-values">
            {VALUES.map((v, i) => (
              <li key={v.title} style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
                <span className="ic">
                  <img src={v.img} width={34} height={34} alt="" />
                </span>
                <span className="ds-stack" style={{ gap: 2 }}>
                  <strong className="t-heading-s c-strong">{v.title}</strong>
                  <span className="t-body-xs c-alt">{v.desc}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="lnd-cta">
            <Button onClick={() => navigate({ to: "/signup" })}>시작하기</Button>
            <Button variant="secondary" onClick={() => navigate({ to: "/login" })}>
              로그인
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
