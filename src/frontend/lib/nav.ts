// 뒤로가기 규칙 — 앱 안에서 온 기록이 있으면 브라우저 뒤로, 없으면(딥링크·새 탭) 화면의 부모로 간다.
// 작업을 끝낸 뒤 옮기는 이동(제출·확정·로그인 등)은 replace로 해서 뒤로가기가 끝난 폼·확인 화면으로 돌아가지 않게 한다.
import type { AnyRouter } from "@tanstack/react-router";
import { currentMe, homeOf } from "./session.ts";

/** 이 탭에서 앱 안의 이전 기록이 있나 (TanStack history 인덱스가 0이면 첫 화면) */
export const canGoBack = (router: AnyRouter) => router.history.canGoBack();

/** 앱 안에서 이전 화면이 없을 때 갈 부모 화면 */
export function parentOf(pathname: string): string {
  const home = homeOf(currentMe()?.role);
  const p = pathname.replace(/\/+$/, "") || "/";
  const rules: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
    [/^\/signup\/role$/, "/signup"],
    [/^\/signup$/, "/login"],
    [/^\/shifts\/new$/, home],
    [/^\/shifts\/([^/]+)\/apply$/, (m) => `/shifts/${m[1]}`],
    [/^\/shifts\/([^/]+)\/applicants$/, "/deals"],
    [/^\/shifts\/([^/]+)\/(share|select|confirm)$/, (m) => `/shifts/${m[1]}/applicants`],
    [/^\/shifts\/[^/]+$/, home],
    [/^\/shifts$/, home],
    [/^\/applicants\/[^/]+$/, "/deals"],
    [/^\/bids\/([^/]+)\/final$/, (m) => `/bids/${m[1]}/negotiate`],
    [/^\/bids\/[^/]+\/negotiate$/, "/deals"],
    [/^\/workers\/([^/]+)\/offer$/, (m) => `/workers/${m[1]}`],
    [/^\/workers\/[^/]+$/, "/workers"],
    [/^\/chat\/[^/]+$/, "/chat"],
    [/^\/my\/.+$/, "/my"],
    [/^\/result\//, "/deals"],
  ];
  for (const [re, to] of rules) {
    const m = p.match(re);
    if (m) return typeof to === "string" ? to : to(m);
  }
  return home;
}

/** 뒤로: 앱 안 기록이 있으면 history.back, 없으면 fallback(없으면 부모)으로 replace */
export function goBack(router: AnyRouter, fallback?: string) {
  if (canGoBack(router)) return router.history.back();
  void router.navigate({ to: fallback ?? parentOf(router.state.location.pathname), replace: true });
}
