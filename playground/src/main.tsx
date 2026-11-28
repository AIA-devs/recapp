import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./product/theme.css";
import "./product/stage.css";
import "./app.css";

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
