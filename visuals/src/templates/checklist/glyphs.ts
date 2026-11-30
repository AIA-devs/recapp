import { make } from "../../render/svg.js";
import type { Level } from "./limits.js";
import type { TallyKey } from "./state.js";

export type ResultKey = TallyKey;

export const RESULT_KEYS: readonly ResultKey[] = ["none", "done", "partly", "changed", "dropped", "not-done"];

const HALF = 6.5;
const RADIUS = 2.5;

function path(doc: Document, parent: Element, d: string, cls: string): SVGPathElement {
  return make(doc, "path", { d, class: cls }, parent);
}

function box(doc: Document, parent: Element, cls: string): SVGRectElement {
  return make(doc, "rect", { x: -HALF, y: -HALF, width: 2 * HALF, height: 2 * HALF, rx: RADIUS, class: cls }, parent);
}

export function resultGlyph(doc: Document, key: ResultKey): SVGGElement {
  const g = make(doc, "g", { class: `rv-cl-result rv-cl-result-${key}` });
  switch (key) {
    case "none":
      box(doc, g, "rv-cl-box-empty");
      break;
    case "done":
      box(doc, g, "rv-cl-box");
      path(doc, g, "M-3.4 0.2-1 2.7 3.5-2.5", "rv-cl-ink");
      break;
    case "partly":
      box(doc, g, "rv-cl-box");
      path(doc, g, `M${String(-HALF)} ${String(-HALF)}V${String(HALF - RADIUS)}A${String(RADIUS)} ${String(RADIUS)} 0 0 0 ${String(-HALF + RADIUS)} ${String(HALF)}H${String(HALF)}Z`, "rv-cl-ink-fill");
      box(doc, g, "rv-cl-box-line");
      break;
    case "changed":
      box(doc, g, "rv-cl-box");
      path(doc, g, "M-2.8 3.4V0.6Q-2.8-1.9-0.3-1.9H3.2M1.1-4 3.3-1.9 1.1 0.2", "rv-cl-ink");
      break;
    case "dropped":
      box(doc, g, "rv-cl-box");
      path(doc, g, "M-3.2 3.2 3.2-3.2", "rv-cl-mid");
      break;
    case "not-done":
      box(doc, g, "rv-cl-box-accent");
      path(doc, g, "M-2.8-2.8 2.8 2.8M2.8-2.8-2.8 2.8", "rv-cl-paper");
      break;
  }
  return g;
}

export const RISK_DOTS = { gap: 4.6, below: 10.6, r: 1.35 } as const;

export function riskGlyph(doc: Document, level: Level | null): SVGGElement {
  const g = make(doc, "g", { class: "rv-cl-risk" });
  path(doc, g, "M0-6.6 7.2 5.8H-7.2Z", "rv-cl-triangle");
  path(doc, g, "M0-2.2V1.4", "rv-cl-ink");
  make(doc, "circle", { cx: 0, cy: 3.6, r: 0.95, class: "rv-cl-ink-fill" }, g);
  const count = level === "high" ? 3 : level === "medium" ? 2 : level === "low" ? 1 : 0;
  for (let i = 0; i < count; i++) make(doc, "circle", { cx: (i - (count - 1) / 2) * RISK_DOTS.gap, cy: RISK_DOTS.below, r: RISK_DOTS.r, class: "rv-cl-ink-fill" }, g);
  return g;
}
