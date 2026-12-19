// TanStack Router — 코드 기반 라우트, CSR. 경로는 screens.ts에서 가져온다.
import type { FC } from "react";
import { createRootRoute, createRoute, createRouter, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import { useMe } from "./lib/session.ts";
import { isMock } from "./lib/mockMode.ts";
import Landing from "./pages/Landing.tsx";
import { SCREENS } from "./screens.ts";
import Screens from "./pages/Screens.tsx";
import Confirm from "./pages/Confirm.tsx";
import My from "./pages/My.tsx";
import RS1 from "./pages/RS1.tsx";
import RS2 from "./pages/RS2.tsx";
import N01 from "./pages/N01.tsx";
import M01 from "./pages/M01.tsx";
import S01L from "./pages/S01L.tsx";
import { ScreenStub } from "./pages/_stub.tsx";
import { DemoPanel } from "./DemoPanel.tsx";

import L01 from "./pages/L01.tsx";
import L02 from "./pages/L02.tsx";
import L03 from "./pages/L03.tsx";
import S01 from "./pages/S01.tsx";
import S01B from "./pages/S01B.tsx";
import S02 from "./pages/S02.tsx";
import S03 from "./pages/S03.tsx";
import S04 from "./pages/S04.tsx";
import S05 from "./pages/S05.tsx";
import S06 from "./pages/S06.tsx";
import S07 from "./pages/S07.tsx";
import S08 from "./pages/S08.tsx";
import S09 from "./pages/S09.tsx";
import S10 from "./pages/S10.tsx";
import S11 from "./pages/S11.tsx";
import S12 from "./pages/S12.tsx";
import S13 from "./pages/S13.tsx";
import S14 from "./pages/S14.tsx";
import S15 from "./pages/S15.tsx";
import S16 from "./pages/S16.tsx";
import A05 from "./pages/A05.tsx";
import A06 from "./pages/A06.tsx";
import A07a from "./pages/A07a.tsx";
import A07b from "./pages/A07b.tsx";
import A07c from "./pages/A07c.tsx";
import A07d from "./pages/A07d.tsx";
import C01 from "./pages/C01.tsx";
import C02 from "./pages/C02.tsx";

const PAGES: Record<string, FC> = {
  L01, L02, L03, S01, S01B, S02, S03, S04, S05, S06, S07, S08, S09, S10, S11, S12, S13, S14, S15, S16,
  A05, A06, A07a, A07b, A07c, A07d, C01, C02, MY: My, RS1, RS1E: RS1, RS2, N01, M01, S01L, LND: Landing,
};

// 로그인 없이 볼 수 있는 화면: 랜딩, 로그인·회원가입, 사장님 승인 링크, 화면 확인 보드·목록. 목 모드(?mock=1)는 전부 열어 둔다.
const PUBLIC = [/^\/welcome/, /^\/login/, /^\/signup/, /^\/approve\//, /^\/confirm/, /^\/screens/];

function AuthGate() {
  const { pathname, href } = useLocation();
  const { me, loaded } = useMe();
  if (isMock() || PUBLIC.some((r) => r.test(pathname))) return <Outlet />;
  if (!loaded) return null;
  // 처음 홈으로 들어온 사람은 랜딩을, 다른 화면 주소로 들어온 사람은 로그인을 본다
  if (!me) return pathname === "/" ? <Navigate to="/welcome" replace /> : <Navigate to="/login" search={{ next: href } as never} replace />;
  return <Outlet />;
}

const rootRoute = createRootRoute({
  component: () => (
    <>
      <AuthGate />
      {/* iframe 안(확인 보드)에서는 데모 패널을 숨긴다 */}
      {window.self === window.top && <DemoPanel />}
    </>
  ),
});

const screenRoutes = SCREENS.map((s) =>
  createRoute({ getParentRoute: () => rootRoute, path: s.path, component: PAGES[s.id] ?? (() => <ScreenStub id={s.id} />) }),
);
const extraRoutes = [
  createRoute({ getParentRoute: () => rootRoute, path: "/screens", component: Screens }),
  createRoute({ getParentRoute: () => rootRoute, path: "/confirm", component: Confirm }),
];

export const router = createRouter({
  // 첫 화면을 그릴 때 View Transition을 쓰면 브라우저에 따라 화면이 비어 버린다(16:30 확인).
  // 그래서 처음엔 끄고, 첫 화면이 그려진 뒤부터 켠다.
  defaultViewTransition: false,
  routeTree: rootRoute.addChildren([...screenRoutes, ...extraRoutes]),
  defaultNotFoundComponent: Screens,
});

// 첫 화면이 끝난 뒤부터 화면을 옮길 때 부드럽게 바뀐다 (ds/responsive.css)
const stopFirst = router.subscribe("onResolved", () => {
  stopFirst();
  setTimeout(() => {
    if ("startViewTransition" in document) router.update({ ...router.options, defaultViewTransition: true });
  }, 300);
});
