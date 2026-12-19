import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router.tsx";
import "./ds/base.css";
import "./ds/responsive.css"; // 태블릿·데스크톱 배치 (휴대폰은 Figma 그대로)
import { isMock } from "./lib/mockMode.ts"; // ?mock=1 플래그를 앱 시작 때 읽어 둔다
import { setUnauthorizedHandler } from "./lib/http.ts";

// 로그인이 필요한 API가 401이면 로그인 화면으로 (돌아올 경로를 next 로). 목 모드에서는 서버를 안 부르니 해당 없음.
setUnauthorizedHandler(() => {
  if (isMock()) return;
  const here = router.state.location;
  if (here.pathname === "/login" || here.pathname.startsWith("/signup") || here.pathname.startsWith("/approve/")) return;
  void router.navigate({ to: "/login", search: { next: here.href } as never, replace: true });
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
