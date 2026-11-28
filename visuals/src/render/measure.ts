import type { FontSpec, Measure } from "../core/template.js";
import { fontString } from "./fonts.js";
import { SVG_NS } from "./svg.js";

const NARROW = new Set("iljtf.,;:'|!()[]{} ");
const WIDE = new Set("mwMW@%");

function estimateChar(ch: string): number {
  if (ch === " ") return 0.3;
  if (NARROW.has(ch)) return 0.3;
  if (WIDE.has(ch)) return 0.86;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch >= "0" && ch <= "9") return 0.6;
  return 0.56;
}

export const estimateMeasure: Measure = {
  width(text: string, font: FontSpec): number {
    if (font.family === "mono") return text.length * font.size * 0.62;
    let sum = 0;
    for (const ch of text) sum += estimateChar(ch);
    return sum * font.size * (font.weight >= 600 ? 1.05 : 1);
  },
};

export function canvasMeasure(doc: Document | undefined): Measure {
  let context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  if (doc) {
    try {
      context = doc.createElement("canvas").getContext("2d");
    } catch {
      context = null;
    }
  }
  if (!context && typeof OffscreenCanvas !== "undefined") {
    try {
      context = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      context = null;
    }
  }
  if (!context) return estimateMeasure;
  const ctx = context;
  const cache = new Map<string, number>();
  return {
    width(text: string, font: FontSpec): number {
      const f = fontString(font);
      const key = `${f}\u0000${text}`;
      const known = cache.get(key);
      if (known !== undefined) return known;
      ctx.font = f;
      const value = ctx.measureText(text).width;
      cache.set(key, value);
      return value;
    },
  };
}

export interface DrawnMeasure extends Measure {
  readonly element: SVGSVGElement;
}

export function drawnMeasure(doc: Document, fallback: Measure): DrawnMeasure {
  const element = doc.createElementNS(SVG_NS, "svg");
  element.setAttribute("class", "rv-measure");
  element.setAttribute("aria-hidden", "true");
  element.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const text = doc.createElementNS(SVG_NS, "text");
  element.appendChild(text);
  const cache = new Map<string, number>();
  return {
    element,
    width(value: string, font: FontSpec): number {
      const f = fontString(font);
      const key = `${f}\u0000${value}`;
      const known = cache.get(key);
      if (known !== undefined) return known;
      if (!element.isConnected || typeof text.getComputedTextLength !== "function") return fallback.width(value, font);
      text.setAttribute("style", `font: ${f}`);
      text.textContent = value;
      const drawn = text.getComputedTextLength();
      if (!(drawn > 0) && value.trim() !== "") return fallback.width(value, font);
      cache.set(key, drawn);
      return drawn;
    },
  };
}

export function wrap(text: string, font: FontSpec, maxWidth: number, measure: Measure): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line === "" ? word : `${line} ${word}`;
    if (line === "" || measure.width(candidate, font) <= maxWidth) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
  }
  if (line !== "") lines.push(line);
  return lines;
}

export function widest(lines: readonly string[], font: FontSpec, measure: Measure): number {
  let max = 0;
  for (const line of lines) max = Math.max(max, measure.width(line, font));
  return max;
}
