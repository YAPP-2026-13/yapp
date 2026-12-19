// S16 프로필 이미지 꾸미기 (바텀시트) — Figma 146:2820
// 저장 = PATCH /auth/me { character } (lib/session updateCharacter). 화면 키(rudolph 등) ↔ 서버 키(reindeer 등)
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button, Icon, Screen } from "../ds/index.ts";
import { useAction } from "../lib/query.ts";
import { updateCharacter, useMe } from "../lib/session.ts";
import characterSheet from "../assets/img/avatar-characters.png";
import checkWhite from "../assets/icons/s16-check-white.svg";
import "./S16.css";

// WF/Avatar Character — 캐릭터 시트 한 장을 잘라서 쓴다 (Figma crop 값 그대로)
type Character = { key: string; name: string; left: string; top: string };
const CHARACTERS: Character[] = [
  { key: "santa", name: "산타", left: "-23.27%", top: "-10.78%" },
  { key: "snowman", name: "눈사람", left: "-111.85%", top: "-7.54%" },
  { key: "rudolph", name: "루돌프", left: "-203.65%", top: "-10.78%" },
  { key: "elf", name: "엘프", left: "-21.49%", top: "-110.15%" },
  { key: "gingerbread", name: "진저브레드", left: "-113.14%", top: "-110.12%" },
  { key: "penguin", name: "펭귄", left: "-206.89%", top: "-110.12%" },
];
const DEFAULT = "santa";
/** 화면 키 → 서버 캐릭터 키 */
const SERVER_KEY: Record<string, string> = { rudolph: "reindeer", gingerbread: "gingerman" };
const toServer = (k: string) => SERVER_KEY[k] ?? k;
const fromServer = (k: string | undefined) => CHARACTERS.find((c) => toServer(c.key) === k)?.key ?? "rudolph";

export default function S16() {
  const navigate = useNavigate();
  const { me } = useMe();
  const [selected, setSelected] = useState(() => fromServer(me?.character));
  const current = CHARACTERS.find((c) => c.key === selected)!;
  const close = () => navigate({ to: "/my" });
  const save = useAction(async () => {
    await updateCharacter(toServer(selected));
    close();
  });

  return (
    <Screen>
      <div className="s16-dim" onClick={close}>
        <section className="s16-sheet" role="dialog" aria-modal="true" aria-labelledby="s16-title" onClick={(e) => e.stopPropagation()}>
          <div className="handle" />
          <h2 id="s16-title" className="t-heading-xl c-strong">
            나의 크리스마스 캐릭터를 골라보세요
          </h2>

          <div className="s16-preview">
            <div className="row">
              <Icon name="money-candle" className="s16-candle" />
              <span className="ring">
                <Avatar c={current} size={128} />
              </span>
              <Icon name="money-candle" className="s16-candle" />
            </div>
            <p className="t-heading-s c-strong">{current.name}</p>
          </div>

          <div className="s16-picker">
            <div className="ds-row">
              <p className="t-heading-s c-strong" style={{ flex: 1 }}>
                캐릭터 고르기
              </p>
              <span className="t-label-xs-md c-alt">{CHARACTERS.length}종</span>
            </div>
            <div className="grid" role="radiogroup" aria-label="캐릭터">
              {CHARACTERS.map((c) => {
                const on = c.key === selected;
                return (
                  <button key={c.key} type="button" role="radio" aria-checked={on} className={`option${on ? " on" : ""}`} onClick={() => setSelected(c.key)}>
                    <span className="ring">
                      <Avatar c={c} size={64} />
                      {on && (
                        <span className="badge">
                          <img src={checkWhite} width={18} height={18} alt="" />
                        </span>
                      )}
                    </span>
                    <span className={on ? "t-label-xs-md c-strong name-on" : "t-label-xs-md c-alt"}>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {save.error && <p className="t-body-xs c-alt">{save.error}</p>}
          <div className="s16-actions">
            <Button variant="secondary" block={false} onClick={() => setSelected(DEFAULT)}>
              기본 이미지로 변경
            </Button>
            <Button disabled={save.pending} onClick={() => void save.run()}>
              {save.pending ? "저장 중…" : "저장"}
            </Button>
          </div>
        </section>
      </div>
    </Screen>
  );
}

function Avatar({ c, size }: { c: Character; size: number }) {
  return (
    <span className="s16-avatar" style={{ width: size, height: size }}>
      <img src={characterSheet} alt={c.name} style={{ left: c.left, top: c.top }} />
    </span>
  );
}
