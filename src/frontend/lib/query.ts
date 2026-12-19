// 작은 useQuery: loading · error · data · reload · setData
// 로더가 값을 바로 돌려주면(목 모드) 첫 렌더부터 data가 있어 깜빡이지 않는다.
import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import { ApiError } from "./http.ts";

export type Loadable<T> = T | Promise<T>;

export type Query<T> = {
  data: T | undefined;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
  setData: (next: T | undefined | ((prev: T | undefined) => T | undefined)) => void;
};

const isPromise = <T,>(v: Loadable<T>): v is Promise<T> => typeof (v as Promise<T>)?.then === "function";

const toApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", e instanceof Error ? e.message : "문제가 생겼어요. 다시 시도해 주세요."));

export function useQuery<T>(load: () => Loadable<T>, deps: DependencyList, opts: { enabled?: boolean } = {}): Query<T> {
  const enabled = opts.enabled ?? true;
  const first = useRef<Loadable<T> | null>(null);
  const [state, setState] = useState<{ data: T | undefined; error: ApiError | null; loading: boolean }>(() => {
    if (!enabled) return { data: undefined, error: null, loading: false };
    try {
      const v = load();
      first.current = v;
      return isPromise(v) ? { data: undefined, error: null, loading: true } : { data: v, error: null, loading: false };
    } catch (e) {
      return { data: undefined, error: toApiError(e), loading: false };
    }
  });
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const my = ++seq.current;
    let v: Loadable<T>;
    if (first.current !== null) {
      v = first.current;
      first.current = null;
    } else {
      try {
        v = load();
      } catch (e) {
        setState((s) => ({ ...s, error: toApiError(e), loading: false }));
        return;
      }
    }
    if (!isPromise(v)) {
      setState({ data: v, error: null, loading: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    v.then(
      (data) => my === seq.current && setState({ data, error: null, loading: false }),
      (e) => my === seq.current && setState((s) => ({ ...s, error: toApiError(e), loading: false })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((next: T | undefined | ((prev: T | undefined) => T | undefined)) => {
    setState((s) => ({ ...s, data: typeof next === "function" ? (next as (p: T | undefined) => T | undefined)(s.data) : next }));
  }, []);
  return { ...state, reload, setData };
}

/** 버튼 동작(POST 등): 실행 중 표시 + 오류 메시지 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R> | R) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(toApiError(e).message);
        return undefined;
      } finally {
        setPending(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn],
  );
  return { run, pending, error, setError };
}
