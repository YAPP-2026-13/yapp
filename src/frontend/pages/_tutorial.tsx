// 처음 홈에 들어온 사람에게 한 번만 보여 주는 안내 (배경을 어둡게 하고 가리킨 곳 옆에 문장을 띄운다).
// 다시 보려면 주소 끝에 ?tutorial=1
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { isMock } from "../lib/mockMode.ts";
import "./_tutorial.css";

type Step = { target?: string; title: string; body: string };

const STEPS: Step[] = [
  { title: "솔로인데 크리스마스에 쉬어서 뭐해?", body: "커플은 크리스마스를 즐기고, 솔로는 대타를 뛰고 추가 보상을 받아요. 30초만 둘러볼게요." },
  { target: ".s01-market-box", title: "크리스마스 대타 시세", body: "시간대별 평균 보상이 실시간으로 바뀌어요. 크리스마스에 가까울수록 올라가요." },
  { target: '.ds-body a.ds-card[href*="/shifts/"]', title: "급할수록 추가 보상이 붙어요", body: "대타 카드를 눌러 조건을 보고, 원하는 추가 보상을 제안하며 지원할 수 있어요." },
  { target: ".ds-fab", title: "커플이라면 여기서 대타를 구해요", body: "근무를 올리면 솔로들이 지원해요. 사장님 승인과 최종 선택까지 한 번에 끝나요." },
];

const KEY = "tutorial-done";
// 인앱 브라우저·사생활 보호 모드에서 저장소가 막혀도 홈이 멈추지 않게
const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };

export function Tutorial() {
  const [i, setI] = useState<number | null>(() => {
    if (new URLSearchParams(location.search).get("tutorial") === "1") return 0;
    // 화면 확인 보드(iframe)·목 모드에서는 띄우지 않는다
    if (window.self !== window.top || isMock()) return null;
    return seen() ? null : 0;
  });
  const [rect, setRect] = useState<DOMRect | null>(null);
  // "대타 구하기" 버튼(.ds-fab)은 역할에 따라 홈에 없을 수 있어, 화면에 없으면 그 단계를 뺀다
  const [hasFab, setHasFab] = useState(true);
  useEffect(() => { setHasFab(!!document.querySelector(".ds-fab")); }, [i]);
  const steps = hasFab ? STEPS : STEPS.filter((s) => s.target !== ".ds-fab");
  const step = i === null ? null : steps[i];

  const measure = useCallback(() => {
    if (!step?.target) return setRect(null);
    const el = document.querySelector(step.target);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  // 가리킬 곳을 화면 가운데로 옮긴 뒤 자리를 잰다
  useLayoutEffect(() => {
    if (!step?.target) return setRect(null);
    const el = document.querySelector(step.target);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    measure();
    const t1 = setTimeout(measure, 350), t2 = setTimeout(measure, 700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [step, measure]);

  useEffect(() => {
    if (i === null) return;
    addEventListener("resize", measure);
    addEventListener("scroll", measure, true);
    return () => { removeEventListener("resize", measure); removeEventListener("scroll", measure, true); };
  }, [i, measure]);

  // Esc로 닫기
  useEffect(() => {
    if (i === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { markSeen(); setI(null); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [i]);

  if (i === null || !step) return null;
  const done = () => { markSeen(); setI(null); };
  const next = () => (i + 1 < steps.length ? setI(i + 1) : done());
  const last = i === steps.length - 1;

  // 말풍선은 가리킨 곳 아래(공간이 없으면 위)에, 가로는 화면(앱 틀) 안에 둔다
  const pad = 8;
  const below = rect ? rect.bottom + 180 < innerHeight : true;
  // 데스크톱에서는 가운데 휴대폰 틀(.ds-screen) 안에 가둔다
  const frame = document.querySelector(".ds-screen")?.getBoundingClientRect();
  const minLeft = (frame?.left ?? 0) + 12, maxLeft = (frame?.right ?? innerWidth) - 12 - Math.min(340, innerWidth - 24);
  const bubbleStyle = rect
    ? { top: below ? rect.bottom + pad + 10 : undefined, bottom: below ? undefined : innerHeight - rect.top + pad + 10, left: Math.max(minLeft, Math.min(rect.left, maxLeft)) }
    : undefined;

  return (
    <div className="tut" role="dialog" aria-modal="true" aria-label="처음 안내" key={i}>
      {rect ? (
        <>
          {/* 가리킨 곳 둘레를 네 조각으로 어둡게 */}
          <div className="tut-shade" style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad) }} />
          <div className="tut-shade" style={{ top: rect.bottom + pad, left: 0, right: 0, bottom: 0 }} />
          <div className="tut-shade" style={{ top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2 }} />
          <div className="tut-shade" style={{ top: rect.top - pad, left: rect.right + pad, right: 0, height: rect.height + pad * 2 }} />
          <div className="tut-hole" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        </>
      ) : (
        <div className="tut-dim" />
      )}
      <div className={rect ? "tut-bubble" : "tut-bubble center"} style={bubbleStyle}>
        <p className="tut-count t-label-xs-md">{i + 1} / {steps.length}</p>
        <p className="t-heading-s">{step.title}</p>
        <p className="t-body-s tut-body">{step.body}</p>
        <div className="tut-actions">
          {!last && <button className="tut-skip t-body-s" onClick={done}>건너뛰기</button>}
          <button className="tut-next t-label-m" onClick={next} autoFocus>{last ? "시작하기" : i === 0 ? "둘러보기" : "다음"}</button>
        </div>
      </div>
    </div>
  );
}
