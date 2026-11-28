import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { App } from "./App";
import "./theme.css";
import "./app.css";

function render(root: HTMLElement): void {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element");

if (import.meta.env.VITE_RECAPP_STATIC === "1") void import("./static/install").then(({ installStatic }) => installStatic()).then(() => render(root));
else render(root);
