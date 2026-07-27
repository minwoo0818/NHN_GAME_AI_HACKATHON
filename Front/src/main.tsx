import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const root = document.getElementById("app");
if (!root) throw new Error("#app 을 찾을 수 없다");

// 예외가 나도 흰 화면이 되지 않게 한다.
window.addEventListener("error", (e) => {
  console.error("[치명적]", e.error ?? e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  console.error("[처리되지 않은 거부]", e.reason);
});

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
