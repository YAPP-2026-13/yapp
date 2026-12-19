// 서버 값(ISO 시각·숫자) → 화면 글자. 목 데이터와 같은 모양으로 맞춘다.

export const won = (n: number) => n.toLocaleString("ko-KR");
/** 3000 → "+3,000", -5000 → "−5,000", 0 → "0" */
export const signedWon = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("ko-KR")}`;

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-25" → "12/25" */
export const md = (date: string) => {
  const [, m, d] = date.split("-");
  return `${Number(m)}/${Number(d)}`;
};

/** "12/25 10:00–18:00" (sep 기본 "–", S07처럼 " – " 도 쓴다) */
export const timeRange = (date: string, start: string, end: string, sep = "–") => `${md(date)} ${start}${sep}${end}`;

/** ISO → "12/24 22:00" (로컬 시각) */
export const mdhm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** ISO → "16:42" */
export const hm = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
/** "2026-12-25" → "12월 25일 (금)" */
export const dayLabel = (date: string) => {
  const d = new Date(`${date}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
};

/** 휴게 분 → "1시간" · "30분" · "1시간 30분" · "없음" */
export const breakText = (min: number) => {
  if (!min) return "없음";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h ? `${h}시간` : "", m ? `${m}분` : ""].filter(Boolean).join(" ");
};

/** 남은 시간 "3시간 12분" (지났으면 "마감") */
export const remaining = (iso: string, now = Date.now()) => {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "마감";
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h >= 24) return `${Math.floor(h / 24)}일 ${h % 24}시간`;
  return h ? `${h}시간 ${m}분` : `${m}분`;
};

/** "마감까지 3시간" (카드 배지) */
export const deadlineLabel = (iso: string, now = Date.now()) => {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "협상 마감";
  const h = Math.floor(ms / 3_600_000);
  if (h >= 24) return `마감까지 ${Math.floor(h / 24)}일`;
  return h ? `마감까지 ${h}시간` : `마감까지 ${Math.max(1, Math.floor(ms / 60_000))}분`;
};

/** 휴게 뺀 근무 시간(시간 단위, 소수 가능) */
export const workHours = (start: string, end: string, breakMinutes: number) => {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h! * 60 + m!;
  };
  let mins = toMin(end) - toMin(start);
  if (mins <= 0) mins += 24 * 60;
  return Math.max(0.5, (mins - breakMinutes) / 60);
};

/** "방금" · "12분 전" · "3시간 전" · "어제" · "12/19" */
export const relTime = (iso: string, now = Date.now()) => {
  const ms = now - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  if (h < 48) return "어제";
  return mdhm(iso).split(" ")[0]!;
};

/** "+20,000" 같은 입력에서 숫자만 */
export const digits = (s: string) => Number(s.replace(/[^0-9]/g, "")) || 0;

/** "1시간 30분" · "90" · "1.5" → 분 */
export const parseBreak = (s: string) => {
  const t = s.trim();
  if (!t) return 0;
  const h = /(\d+(?:\.\d+)?)\s*시간/.exec(t);
  const m = /(\d+)\s*분/.exec(t);
  if (h || m) return Math.round(Number(h?.[1] ?? 0) * 60 + Number(m?.[1] ?? 0));
  const n = Number(t);
  return Number.isFinite(n) ? (n <= 8 ? Math.round(n * 60) : Math.round(n)) : 0;
};

/** "10" · "10:00" · "1000" → "10:00" (형식이 아니면 null) */
export const parseTime = (s: string): string | null => {
  const t = s.trim();
  let m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) m = /^(\d{1,2})(\d{2})$/.exec(t);
  if (m) return Number(m[1]) <= 24 && Number(m[2]) < 60 ? `${pad(Number(m[1]))}:${m[2]}` : null;
  const h = /^(\d{1,2})$/.exec(t);
  return h && Number(h[1]) <= 24 ? `${pad(Number(h[1]))}:00` : null;
};

/** datetime-local 입력값 ↔ ISO */
export const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fromLocalInput = (v: string) => new Date(v).toISOString();
