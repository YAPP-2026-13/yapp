// 서버 호출 한 곳. 화면은 이걸 직접 쓰지 말고 lib/api.ts 의 함수를 쓴다.
// - 쿠키 세션(sid)을 쓰므로 credentials: "include"
// - 오류 응답 { error: { code, message } } 를 ApiError 로 바꾼다
// - 401이면 등록된 핸들러(main.tsx → 로그인 화면으로)를 부른다. quiet 이면 안 부른다.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
/** 로그인이 필요한 API가 401을 돌려주면 부를 함수 (main.tsx 에서 등록) */
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export type ReqOptions = { quiet?: boolean };

export async function http<T>(method: string, path: string, body?: unknown, opts: ReqOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "include",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
  }
  const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (!res.ok) {
    const err = new ApiError(res.status, json?.error?.code ?? "HTTP_ERROR", json?.error?.message ?? "요청을 처리하지 못했어요. 다시 시도해 주세요.");
    if (res.status === 401 && !opts.quiet) onUnauthorized?.();
    throw err;
  }
  return json as T;
}

export const get = <T>(path: string, opts?: ReqOptions) => http<T>("GET", path, undefined, opts);
export const post = <T>(path: string, body: unknown = {}, opts?: ReqOptions) => http<T>("POST", path, body, opts);
export const put = <T>(path: string, body: unknown) => http<T>("PUT", path, body);
export const patch = <T>(path: string, body: unknown) => http<T>("PATCH", path, body);
export const del = <T>(path: string) => http<T>("DELETE", path);

/** 쿼리 문자열 (undefined·빈 값은 뺀다) */
export const qs = (q: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};
