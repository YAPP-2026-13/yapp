const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

/** 짧은 무작위 ID. 예) newId("shf") → "shf_k3j9x0a1b2" */
export function newId(prefix: string, length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let s = "";
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `${prefix}_${s}`;
}

/** 추측하기 어려운 토큰 (세션 ID, 사장님 승인 링크) */
export function newToken(bytes = 24): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");
}
