/** 현재 시각을 주는 함수. 테스트에서 바꿔 끼운다. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export const iso = (d: Date) => d.toISOString();
export const addHours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);
export const addDays = (d: Date, days: number) => addHours(d, days * 24);

/** 사람이 넣은 시각 문자열("2026-12-24T22:00", "...Z", "...+09:00")을 UTC ISO로 */
export function toIso(input: string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error(`잘못된 시각: ${input}`);
  return d.toISOString();
}
