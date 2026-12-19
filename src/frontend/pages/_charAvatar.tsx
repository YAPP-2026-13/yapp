// WF/Avatar Character (Figma 139:2858) — 캐릭터 시트 한 장을 잘라 쓴다. S01B·S10·S14·C01·C02에서 사용.
// ds/로 옮길 후보. 위치 값은 Figma CROP(%) 그대로라 크기와 무관하다.
import sheet from "../assets/img/avatar-characters.png";

export type Character = "santa" | "snowman" | "reindeer" | "elf" | "gingerman" | "penguin";

/** 캐릭터 시트 안 위치(%) — S11처럼 직접 자르는 화면도 쓴다 */
export const CHAR_CROP: Record<Character, [left: number, top: number]> = {
  santa: [-23.27, -10.78],
  snowman: [-111.85, -7.54],
  reindeer: [-203.65, -10.78],
  elf: [-21.49, -110.15],
  gingerman: [-113.14, -110.12],
  penguin: [-206.89, -110.12],
};

export function CharAvatar({ character, size = 40 }: { character: Character; size?: 28 | 40 | 44 | 64 }) {
  const [left, top] = CHAR_CROP[character];
  return (
    <span style={{ position: "relative", width: size, height: size, flex: "none", borderRadius: "var(--radius-rounded)", overflow: "hidden", display: "block" }}>
      <img
        src={sheet}
        alt=""
        style={{ position: "absolute", maxWidth: "none", width: "323.26%", height: "215.51%", left: `${left}%`, top: `${top}%` }}
      />
    </span>
  );
}

/** WF/Avatar — 사진 없는 사용자: 이름 첫 글자 + 초록 톤 */
export function InitialAvatar({ initial, size = 44 }: { initial: string; size?: 28 | 40 | 44 | 64 }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        flex: "none",
        borderRadius: "var(--radius-rounded)",
        background: "var(--tag-green-background)",
        color: "var(--tag-green-text)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 600,
        fontSize: size <= 28 ? 12 : 17,
      }}
    >
      {initial}
    </span>
  );
}
