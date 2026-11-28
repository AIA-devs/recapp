import type { Mark, Status } from "../core/schema.js";
import { make } from "./svg.js";

type Doc = Document;

function path(doc: Doc, parent: Element, d: string, cls?: string): SVGPathElement {
  const attrs: Record<string, string> = { d };
  if (cls) attrs["class"] = cls;
  return make(doc, "path", attrs, parent);
}

export function kindGlyph(doc: Doc, kind: string): SVGGElement {
  const g = make(doc, "g", { class: "rv-kind" });
  switch (kind) {
    case "service":
      path(doc, g, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z");
      make(doc, "circle", { cx: 8, cy: 8, r: 2.1 }, g);
      break;
    case "function":
      path(doc, g, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14");
      path(doc, g, "M4.6 6.6H10");
      break;
    case "worker":
      path(doc, g, "M13 8A5 5 0 1 1 11.4 4.4");
      path(doc, g, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      path(doc, g, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      make(doc, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, g);
      path(doc, g, "M1.8 5.8H14.2");
      break;
    case "database":
      path(doc, g, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6");
      path(doc, g, "M6.2 3.2V12.8");
      break;
    case "cache":
      path(doc, g, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      make(doc, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, g);
      path(doc, g, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      make(doc, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, g);
      make(doc, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, g);
      make(doc, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, g);
      break;
    case "file":
      path(doc, g, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      make(doc, "circle", { cx: 8, cy: 8, r: 6.2 }, g);
      path(doc, g, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      make(doc, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, g);
      break;
  }
  return g;
}

export interface StatusGlyph {
  element: SVGGElement;
  dots: SVGCircleElement[];
}

export function statusGlyph(doc: Doc, status: Status): StatusGlyph {
  const g = make(doc, "g", { class: `rv-status rv-status-${status}` });
  const dots: SVGCircleElement[] = [];
  switch (status) {
    case "active":
      make(doc, "circle", { r: 6, class: "rv-chip-accent" }, g);
      break;
    case "busy":
      make(doc, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, g);
      for (let i = 0; i < 3; i++) dots.push(make(doc, "circle", { cx: -6 + i * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, g));
      break;
    case "ok":
      make(doc, "circle", { r: 8, class: "rv-chip" }, g);
      path(doc, g, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      make(doc, "circle", { r: 8, class: "rv-chip-strong" }, g);
      path(doc, g, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      make(doc, "circle", { r: 8, class: "rv-chip" }, g);
      path(doc, g, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
    default:
      break;
  }
  return { element: g, dots };
}

export function markGlyph(doc: Doc, mark: Mark): SVGGElement {
  const g = make(doc, "g", { class: `rv-markglyph rv-markglyph-${mark}` });
  switch (mark) {
    case "added":
      make(doc, "circle", { r: 7.5, class: "rv-chip-accent" }, g);
      path(doc, g, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      make(doc, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, g);
      path(doc, g, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      make(doc, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, g);
      path(doc, g, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return g;
}

export function openSign(doc: Doc): SVGGElement {
  const g = make(doc, "g", { class: "rv-open-sign" });
  make(doc, "circle", { r: 8, class: "rv-chip" }, g);
  for (const [x, y] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6],
  ] as const) {
    make(doc, "rect", { x, y, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, g);
  }
  return g;
}

export function chevron(doc: Doc): SVGGElement {
  const g = make(doc, "g", { class: "rv-chevron" });
  make(doc, "circle", { r: 7.5, class: "rv-chip-accent" }, g);
  path(doc, g, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent");
  return g;
}
