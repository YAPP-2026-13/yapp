// 로그인한 나(GET /auth/me)를 앱 전체가 같이 본다. useMe()로 읽고, 로그인·로그아웃·역할 전환이 갱신한다.
// 목 모드: 서버 없이 김하린(근무자)으로 보이고, 역할 전환은 로컬 상태만 바꾼다.
import { useSyncExternalStore } from "react";
import type { User } from "../../backend/domain/member/member.schema.ts";
import { get, patch, post } from "./http.ts";
import { isMock } from "./mockMode.ts";
import { setRealtimeUser } from "./realtime.ts";
import { MOCK_ME } from "../mocks/me.ts";

export type Me = User;
export type Role = User["role"];

type State = { me: Me | null; loaded: boolean };
let state: State = isMock() ? { me: MOCK_ME, loaded: true } : { me: null, loaded: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  setRealtimeUser(state.me?.id ?? null); // 로그인하면 소켓 연결, 로그아웃하면 닫기 (같은 사람이면 그대로)
  listeners.forEach((l) => l());
};

let inflight: Promise<Me | null> | null = null;
/** 세션 확인 (한 번만, 결과는 캐시) */
export function loadMe(force = false): Promise<Me | null> {
  if (isMock()) return Promise.resolve(state.me);
  if (state.loaded && !force) return Promise.resolve(state.me);
  if (inflight && !force) return inflight;
  inflight = get<{ user: Me }>("/auth/me", { quiet: true })
    .then((r) => r.user)
    .catch(() => null)
    .then((me) => {
      set({ me, loaded: true });
      inflight = null;
      return me;
    });
  return inflight;
}

export function useMe(): State {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  if (!s.loaded) void loadMe();
  return s;
}

export const currentMe = () => state.me;

export async function login(loginId: string, password: string): Promise<Me> {
  const { user } = await post<{ user: Me }>("/auth/login", { loginId, password }, { quiet: true });
  set({ me: user, loaded: true });
  return user;
}

export type SignupInput = { loginId: string; password: string; name: string; age: number; birthDate: string; phone: string; role: Role };
export async function signup(input: SignupInput): Promise<Me> {
  const { user } = await post<{ user: Me }>("/auth/signup", input, { quiet: true });
  set({ me: user, loaded: true });
  return user;
}

export async function logout(): Promise<void> {
  if (!isMock()) await post("/auth/logout").catch(() => undefined);
  set({ me: isMock() ? MOCK_ME : null, loaded: true });
}

/** 마이: 대타 구하기(requester) ⇄ 대타 하기(worker) */
export async function switchRole(role: Role): Promise<Me> {
  if (isMock()) {
    const me = { ...(state.me ?? MOCK_ME), role };
    set({ me });
    return me;
  }
  const { user } = await patch<{ user: Me }>("/auth/me/role", { role });
  set({ me: user });
  return user;
}

export async function updateCharacter(character: string): Promise<void> {
  if (isMock()) {
    if (state.me) set({ me: { ...state.me, character } });
    return;
  }
  const { user } = await patch<{ user: Me }>("/auth/me", { character });
  set({ me: user });
}

/** 역할별 첫 화면: 근무자 → 대타 찾기(/), 요청자 → 근무 가능 인력(/workers) */
export const homeOf = (role: Role | undefined | null) => (role === "requester" ? "/workers" : "/");
