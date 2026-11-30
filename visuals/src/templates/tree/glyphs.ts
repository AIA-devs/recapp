import { make } from "../../render/svg.js";

export const KIND_GLYPHS = ["folder", "file", "module", "component", "function"] as const;

function path(doc: Document, parent: Element, d: string, cls: string): SVGPathElement {
  return make(doc, "path", { d, class: cls }, parent);
}

export function kindGlyph(doc: Document, kind: string): SVGGElement | null {
  if (!(KIND_GLYPHS as readonly string[]).includes(kind)) return null;
  const g = make(doc, "g", { class: `rv-tr-kind rv-tr-kind-${kind}` });
  switch (kind) {
    case "folder":
      path(doc, g, "M-6.5-4.4H-2.1L-0.4-2.5H6.5V5.4H-6.5Z", "rv-tr-line");
      break;
    case "file":
      path(doc, g, "M-4.6-6.5H1.3L4.6-3.2V6.5H-4.6Z", "rv-tr-line");
      path(doc, g, "M1.3-6.5V-3.2H4.6", "rv-tr-line");
      break;
    case "module":
      make(doc, "rect", { x: -5, y: -5, width: 10, height: 10, rx: 1.8, class: "rv-tr-line" }, g);
      break;
    case "component":
      path(doc, g, "M-2.7-4.4-6.5 0-2.7 4.4M2.7-4.4 6.5 0 2.7 4.4", "rv-tr-line");
      break;
    default:
      path(doc, g, "M3.5-5.7C1.5-6.3 0.5-5.3 0.2-3.4L-1.1 5C-1.4 6.5-2.5 7-3.9 6.5M-2.8-1.3H2.7", "rv-tr-line");
      break;
  }
  return g;
}

export function chevronGlyph(doc: Document): SVGGElement {
  const g = make(doc, "g", { class: "rv-tr-chevron" });
  path(doc, g, "M-2.2-3.9 2.3 0-2.2 3.9", "rv-tr-chev");
  return g;
}

export function expandSign(doc: Document): SVGGElement {
  const g = make(doc, "g", { class: "rv-tr-sign" });
  make(doc, "circle", { r: 8, class: "rv-chip" }, g);
  path(doc, g, "M-3.6 0H3.6M0-3.6V3.6", "rv-glyph-ink");
  return g;
}
