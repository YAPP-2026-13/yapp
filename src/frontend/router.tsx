// TanStack Router — 코드 기반 라우트, CSR. 경로는 screens.ts에서 가져온다.
import { useEffect, type FC } from "react";
import { createRootRoute, createRoute, createRouter, Navigate, Outlet, useLocation, useRouter } from "@tanstack/react-router";
import { currentMe, homeOf, useMe } from "./lib/session.ts";
import { isMock } from "./lib/mockMode.ts";
import { SCREENS } from "./screens.ts";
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
  A05, A06, A07a, A07b, A07c, A07d, C01, C02, MY: My, RS1, RS1E: RS1, RS2, N01, M01, S01L,
};

// 로그인 없이 볼 수 있는 화면: 로그인·회원가입, 사장님 승인 링크, 화면 확인 보드·목록. 목 모드(?mock=1)는 전부 열어 둔다.
const PUBLIC = [/^\/login/, /^\/signup/, /^\/approve\//, /^\/confirm/];

const AUTH_PAGE = /^\/(login|signup)(\/|$)/;

function AuthGate() {
  const { pathname, href, state } = useLocation();
  const { me, loaded } = useMe();
  const router = useRouter();
  // 로그인한 채로 로그인·가입 화면에 "들어오면"(뒤로가기·새로고침 등) 홈으로 바꾼다.
  // 기록 한 칸마다 한 번만 본다 — 로그인 버튼을 눌러 me가 생기는 순간에는 화면이 직접 next로 옮긴다.
  // 데모 패널의 "로그인"(계정 바꾸기)은 state.manualLogin으로 열어 두고 건너뛴다.
  const entry = (state as { __TSR_key?: string; key?: string }).__TSR_key ?? href;
  useEffect(() => {
    if (!loaded || isMock() || !AUTH_PAGE.test(pathname)) return;
    const who = currentMe();
    if (who && !(state as { manualLogin?: boolean }).manualLogin) void router.navigate({ to: homeOf(who.role), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, loaded]);
  if (isMock() || PUBLIC.some((r) => r.test(pathname))) return <Outlet />;
  if (!loaded) return null;
  if (!me) return <Navigate to="/login" search={{ next: href } as never} replace />;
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
  createRoute({ getParentRoute: () => rootRoute, path: "/confirm", component: Confirm }),
];

export const router = createRouter({
  defaultViewTransition: true, // 화면을 옮길 때 부드럽게 바뀐다 (ds/responsive.css)
  routeTree: rootRoute.addChildren([...screenRoutes, ...extraRoutes]),
  defaultNotFoundComponent: () => <Navigate to="/" replace />,
});
