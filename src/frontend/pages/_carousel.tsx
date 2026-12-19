// 옆으로 넘기는 카드 묶음 + 아래 점 표시. 손가락·트랙패드는 브라우저 스크롤 그대로,
// 마우스로 끌거나 점을 누르면 놓을 때의 빠르기를 이어받는 스프링으로 멈춘다. 점은 넘기는 만큼 따라 움직인다.
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import "./_carousel.css";

type Slide = { label: string; render: (active: boolean) => ReactNode };

export function Carousel({ label, slides }: { label: string; slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  /** v = 스크롤 빠르기(px/초) */
  const drag = useRef<{ x: number; left: number; lastX: number; lastT: number; v: number } | null>(null);
  const frame = useRef(0);
  const dragged = useRef(false);
  const [index, setIndex] = useState(0);

  /** 카드 한 장 + 사이 간격 */
  const pitch = () => {
    const [a, b] = track.current!.children as unknown as HTMLElement[];
    return b ? b.offsetLeft - a!.offsetLeft : 1;
  };
  const clamp = (i: number) => Math.max(0, Math.min(slides.length - 1, i));
  const stop = () => {
    cancelAnimationFrame(frame.current);
    track.current?.classList.remove("moving");
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** i번째 카드로 — 흔들림 없이 멈추는 스프링. v0는 손을 놓을 때의 빠르기 */
  const goTo = (i: number, v0 = 0) => {
    const el = track.current!;
    const to = clamp(i) * pitch();
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.scrollLeft = to;
      return;
    }
    el.classList.add("moving"); // 움직이는 동안 스냅을 끈다
    const W = 11;
    const a = el.scrollLeft - to;
    const b = v0 + W * a;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const t = (now - t0) / 1000;
      const d = (a + b * t) * Math.exp(-W * t);
      el.scrollLeft = to + d;
      if (t < 0.1 || (Math.abs(d) > 0.4 && t < 1.5)) {
        frame.current = requestAnimationFrame(tick);
      } else {
        el.scrollLeft = to;
        stop();
      }
    };
    frame.current = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    const p = track.current!.scrollLeft / pitch();
    root.current!.style.setProperty("--p", String(p));
    setIndex(clamp(Math.round(p)));
  };
  const onPointerDown = (e: PointerEvent) => {
    dragged.current = false;
    stop();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { x: e.clientX, left: track.current!.scrollLeft, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    track.current!.classList.add("moving");
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!dragged.current) {
      if (Math.abs(dx) < 6) return;
      dragged.current = true;
      track.current!.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = d.v * 0.6 + ((d.lastX - e.clientX) / dt) * 1000 * 0.4;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    track.current!.scrollLeft = d.left - dx;
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    // 멈춰 있다가 놓으면 빠르기는 0으로 본다
    const v = e.timeStamp - d.lastT > 80 ? 0 : d.v;
    const from = d.left / pitch();
    const now = track.current!.scrollLeft / pitch();
    // 빠르게 튕기면 그 방향으로, 천천히 놓으면 1/4 넘게 간 쪽으로
    const moved = now - from;
    const dir = Math.abs(v) > 300 ? Math.sign(v) : Math.abs(moved) > 0.25 ? Math.sign(moved) : 0;
    goTo(Math.round(from) + dir, v);
  };
  // 끌고 난 뒤의 클릭으로 링크가 열리지 않게 막는다
  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <section ref={root} className="carousel" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={track}
        className="track"
        onScroll={onScroll}
        onWheel={stop}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {slides.map((s, i) => (
          <div key={s.label} className="slide" role="group" aria-roledescription="slide" aria-label={`${i + 1}/${slides.length} ${s.label}`} inert={i !== index}>
            {s.render(i === index)}
          </div>
        ))}
      </div>
      <div className="dots">
        {slides.map((s, i) => (
          <button key={s.label} type="button" style={{ "--i": i } as CSSProperties} aria-label={`${s.label} 카드 보기`} aria-current={i === index || undefined} onClick={() => goTo(i)} />
        ))}
      </div>
    </section>
  );
}
