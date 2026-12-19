// 온보딩(L03)에서 고른 역할을 기억해 홈을 정한다. API 붙이면 로그인한 사용자의 역할로 교체.
export type Role = "requester" | "worker";

const KEY = "demo-role";

export const saveRole = (role: Role) => localStorage.setItem(KEY, role);

/** 역할별 홈: 근무자 → 대타 찾기(/), 요청자 → 근무자 찾기(/workers) */
export const homeOf = (role = localStorage.getItem(KEY)) => (role === "requester" ? "/workers" : "/");
