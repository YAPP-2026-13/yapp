// 확인 보드 (/confirm) — Figma 캔버스처럼 모든 화면을 iframe으로 한눈에 본다.
// 각 화면은 실제 앱 경로를 375×812로 띄운 것이라, 안에서 눌러보고 스크롤할 수 있다.
import { useState } from "react";
import { SCREENS, figmaUrl, samplePath } from "../screens.ts";
import "./Confirm.css";

const W = 375;
const H = 812;
const SCALES = [0.5, 0.75, 1];

export default function Confirm() {
  const [scale, setScale] = useState(0.75);
  const [nonce, setNonce] = useState(0);
  const groups = [...new Set(SCREENS.map((s) => s.group))];

  return (
    <div className="cf-board">
      <header className="cf-top">
        <div>
          <h1 className="t-heading-l">SOLO EXCHANGE · 화면 확인 보드</h1>
          <p className="t-body-xs">Figma 프레임 {SCREENS.length}개를 실제 앱으로 띄웠어요. 화면 안에서 눌러볼 수 있어요.</p>
        </div>
        <div className="cf-tools">
          {SCALES.map((s) => (
            <button key={s} className={scale === s ? "on" : ""} onClick={() => setScale(s)}>
              {Math.round(s * 100)}%
            </button>
          ))}
          <button onClick={() => setNonce(nonce + 1)} title="모든 화면 처음 상태로">
            ↻ 초기화
          </button>
        </div>
      </header>

      {groups.map((g) => (
        <section key={g} className="cf-section">
          <h2 className="t-heading-m">{g}</h2>
          <div className="cf-row" style={{ ["--fw" as string]: `${W * scale}px` }}>
            {SCREENS.filter((s) => s.group === g).map((s) => {
              const path = samplePath(s.path);
              return (
                <figure key={s.id} className="cf-frame" style={{ width: W * scale }}>
                  <figcaption>
                    <span className="id">{s.id}</span>
                    <span className="name">{s.name}</span>
                  </figcaption>
                  <div className="cf-device" style={{ width: W * scale, height: H * scale }}>
                    <iframe
                      key={nonce}
                      title={`${s.id} ${s.name}`}
                      src={`${path}?mock=1`}
                      loading="lazy"
                      width={W}
                      height={H}
                      style={{ transform: `scale(${scale})` }}
                    />
                  </div>
                  <div className="cf-links">
                    <a href={`${path}?mock=1`} target="_blank" rel="noreferrer">{path}</a>
                    <a href={figmaUrl(s.figma)} target="_blank" rel="noreferrer">Figma ↗</a>
                  </div>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
