import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router.tsx";
import "./ds/base.css";
import "./lib/mockMode.ts"; // ?mock=1 플래그를 앱 시작 때 읽어 둔다

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
