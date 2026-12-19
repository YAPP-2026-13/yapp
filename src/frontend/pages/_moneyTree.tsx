// graphic/money-tree (Figma 282:3668) — 보상이 쌓이는 트리.
// 화면에 보이면 50%까지 한 번에 이어서 차고(동전은 아래부터 하나씩), 그 뒤로는 누를 때마다 75→100→처음부터.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { COINS } from "./_moneyTreeCoins.ts";
import "./_moneyTree.css";

const TREE = "M59.6667 4C63 -1.33333 66.3333 -1.33333 69.6667 4L94.6667 41C97.3333 45 96 47 90.6667 47H82.6667L111.667 83C115 87.6667 113.667 90 107.667 90H97.6667L127.667 128C131 133.333 129.333 136 122.667 136H6.66667C0 136 -1.66667 133.333 1.66667 128L31.6667 90H21.6667C15.6667 90 14.3333 87.6667 17.6667 83L46.6667 47H38.6667C33.3333 47 32 45 34.6667 41L59.6667 4Z";
const STAR = "M12.1561 1.56863C13.3854 -0.522876 14.6146 -0.522876 15.8439 1.56863L18.9171 8.47059L26.2927 9.72549C28.3415 10.1438 28.5463 11.1895 26.9073 12.8627L21.3756 18.5098L22.6049 26.0392C23.0146 28.1307 22.1951 28.549 20.1463 27.2941L14 23.5294L7.85366 27.2941C5.80488 28.549 4.98537 28.1307 5.39512 26.0392L6.62439 18.5098L1.09268 12.8627C-0.546341 11.1895 -0.341463 10.1438 1.70732 9.72549L9.08293 8.47059L12.1561 1.56863Z";

/** 단계별 초록이 차오른 높이(위쪽 y, 180×190 기준)와 별 색 */
const STEPS = [
  { percent: 0, top: 158, star: "#C9D9CB" },
  { percent: 25, top: 123.5, star: "#A5DECA" },
  { percent: 50, top: 89, star: "#80E3BD" },
  { percent: 75, top: 54.5, star: "#B5F18F" },
  { percent: 100, top: 20, star: "#DFFF73" },
];
const AUTO_STEP = 2; // 50%

export function MoneyTree({ active }: { active: boolean }) {
  const [step, setStep] = useState(0);
  const drained = useRef(false); // 방금 100%에서 비웠는지 — 다 비워질 때까지 조금 더 기다린다

  useEffect(() => {
    if (active && step === 0) {
      const t = setTimeout(() => setStep(AUTO_STEP), drained.current ? 1000 : 350);
      return () => clearTimeout(t);
    }
    if (!active && step > 0) {
      // 카드가 화면에서 완전히 나간 뒤에 비워, 다시 볼 때 또 차오르게 한다
      const t = setTimeout(() => {
        drained.current = false;
        setStep(0);
      }, 800);
      return () => clearTimeout(t);
    }
  }, [active, step]);

  const tap = () => {
    if (step < AUTO_STEP) return;
    drained.current = step === STEPS.length - 1;
    setStep((step + 1) % STEPS.length);
  };

  const { percent, top, star } = STEPS[step]!;
  return (
    <button
      type="button"
      className={`money-tree s${step}`}
      aria-label={`보상 트리 ${percent}%, 눌러서 채우기`}
      onClick={tap}
    >
      <svg width="153" height="161" viewBox="0 0 180 190" fill="none" aria-hidden>
        <clipPath id="money-tree-clip">
          <path d={TREE} transform="translate(25.333 22)" />
        </clipPath>
        <rect x="79" y="149" width="22" height="27" rx="4" className="paint" style={{ fill: step ? "#046E43" : "#D5DFD6" }} />
        <path d={TREE} transform="translate(25.333 22)" fill="#E0E8DF" />
        <g clipPath="url(#money-tree-clip)">
          <rect width="180" height="170" fill="#015634" className="level" style={{ transform: `translateY(${top}px)` }} />
          <g transform="translate(0 20)">
            {COINS.map((c, i) => (
              <g key={i} className={step >= c.step ? "coin on" : "coin"} style={{ "--order": c.order } as CSSProperties}>
                {c.paths.map((p) => (
                  <path key={p.d} {...p} />
                ))}
              </g>
            ))}
          </g>
        </g>
        <g transform="translate(76)">
          <path d={STAR} className="paint star" style={{ fill: star }} />
        </g>
      </svg>
    </button>
  );
}
