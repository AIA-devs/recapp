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

const WIDTHS = new WeakMap<Document, WeakMap<object, Map<string, number>>>();

function forgetOnFontLoad(doc: Document): void {
  const fonts = (doc as { fonts?: { addEventListener?: (type: string, listener: () => void) => void } }).fonts;
  if (typeof fonts?.addEventListener !== "function") return;
  fonts.addEventListener("loadingdone", () => WIDTHS.set(doc, new WeakMap()));
}

export function widthStore(doc: Document, owner: object): Map<string, number> {
  let byOwner = WIDTHS.get(doc);
  if (!byOwner) {
    byOwner = new WeakMap();
    WIDTHS.set(doc, byOwner);
    forgetOnFontLoad(doc);
  }
  let store = byOwner.get(owner);
  if (!store) {
    store = new Map();
    byOwner.set(owner, store);
  }
  return store;
}

export function drawnMeasure(doc: Document, fallback: Measure, cache: Map<string, number> = new Map()): DrawnMeasure {
  const element = doc.createElementNS(SVG_NS, "svg");
  element.setAttribute("class", "rv-measure");
  element.setAttribute("aria-hidden", "true");
  element.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const pools = new Map<string, SVGTextElement[]>();
  const textAt = (f: string, index: number): SVGTextElement => {
    let pool = pools.get(f);
    if (!pool) {
      pool = [];
      pools.set(f, pool);
    }
    while (pool.length <= index) {
      const text = doc.createElementNS(SVG_NS, "text");
      text.setAttribute("style", `font: ${f}`);
      element.appendChild(text);
      pool.push(text);
    }
    return pool[index] as SVGTextElement;
  };
  const read = (text: SVGTextElement, key: string, value: string, font: FontSpec): number => {
    const drawn = text.getComputedTextLength();
    if (!(drawn > 0) && value.trim() !== "") return fallback.width(value, font);
    cache.set(key, drawn);
    return drawn;
  };
  return {
    element,
    width(value: string, font: FontSpec): number {
      const f = fontString(font);
      const key = `${f}\u0000${value}`;
      const known = cache.get(key);
      if (known !== undefined) return known;
      if (!element.isConnected) return fallback.width(value, font);
      const text = textAt(f, 0);
      if (typeof text.getComputedTextLength !== "function") return fallback.width(value, font);
      text.textContent = value;
      return read(text, key, value, font);
    },
    many(items: readonly (readonly [string, FontSpec])[]): number[] {
      const out: number[] = new Array<number>(items.length);
      const missing = new Map<string, { value: string; font: FontSpec; f: string; indices: number[] }>();
      items.forEach(([value, font], index) => {
        const f = fontString(font);
        const key = `${f}\u0000${value}`;
        const known = cache.get(key);
        if (known !== undefined) out[index] = known;
        else {
          const entry = missing.get(key);
          if (entry) entry.indices.push(index);
          else missing.set(key, { value, font, f, indices: [index] });
        }
      });
      if (missing.size === 0) return out;
      const first = missing.values().next().value as { f: string };
      const drawable = element.isConnected && typeof textAt(first.f, 0).getComputedTextLength === "function";
      if (!drawable) {
        for (const { value, font, indices } of missing.values()) for (const index of indices) out[index] = fallback.width(value, font);
        return out;
      }
      const used = new Map<string, number>();
      const batch = [...missing].map(([key, entry]) => {
        const n = used.get(entry.f) ?? 0;
        used.set(entry.f, n + 1);
        const text = textAt(entry.f, n);
        text.textContent = entry.value;
        return { key, entry, text };
      });
      for (const { key, entry, text } of batch) {
        const width = read(text, key, entry.value, entry.font);
        for (const index of entry.indices) out[index] = width;
      }
      return out;
    },
  };
}

function widthsOf(texts: readonly string[], font: FontSpec, measure: Measure): number[] {
  return measure.many ? measure.many(texts.map((text) => [text, font] as const)) : texts.map((text) => measure.width(text, font));
}

const WRAP_MARGIN = 1.5;

export function wrap(text: string, font: FontSpec, maxWidth: number, measure: Measure): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [""];
  const w: Wrapping = { words, font, maxWidth, start: 0, line: words[0] as string, end: 1, candidates: [], lines: [] };
  while (w.start < words.length) {
    if (w.end >= words.length) {
      w.lines.push(w.line);
      break;
    }
    w.candidates = wrapCandidates(w);
    wrapAdvance(w, widthsOf(w.candidates, font, measure));
  }
  return w.lines;
}

export function widest(lines: readonly string[], font: FontSpec, measure: Measure): number {
  let max = 0;
  for (const width of widthsOf(lines, font, measure)) max = Math.max(max, width);
  return max;
}

export function prefetch(measure: Measure, items: Iterable<readonly [string, FontSpec]>): void {
  if (!measure.many) return;
  const batch = [...items].filter(([text]) => text !== "");
  if (batch.length > 0) measure.many(batch);
}

interface Wrapping {
  words: string[];
  font: FontSpec;
  maxWidth: number;
  start: number;
  line: string;
  end: number;
  candidates: string[];
  lines: string[];
}

function wrapCandidates(w: Wrapping): string[] {
  const candidates: string[] = [];
  let next = w.line;
  for (let i = w.end; i < w.words.length; i++) {
    next = `${next} ${w.words[i] as string}`;
    candidates.push(next);
    if (estimateMeasure.width(next, w.font) > w.maxWidth * WRAP_MARGIN) break;
  }
  return candidates;
}

function wrapAdvance(w: Wrapping, widths: readonly number[]): boolean {
  let taken = 0;
  while (taken < w.candidates.length && (widths[taken] as number) <= w.maxWidth) taken++;
  if (taken > 0) w.line = w.candidates[taken - 1] as string;
  w.end += taken;
  if (taken === w.candidates.length && w.end < w.words.length) return false;
  w.lines.push(w.line);
  w.start = w.end;
  if (w.start < w.words.length) {
    w.line = w.words[w.start] as string;
    w.end = w.start + 1;
  }
  return w.start >= w.words.length;
}

export function prefetchWraps(measure: Measure, items: Iterable<readonly [string, FontSpec, number]>): void {
  if (!measure.many) return;
  const open: Wrapping[] = [];
  for (const [text, font, maxWidth] of items) {
    const words = text.split(/\s+/).filter((word) => word.length > 0);
    if (words.length > 0) open.push({ words, font, maxWidth, start: 0, line: words[0] as string, end: 1, candidates: [], lines: [] });
  }
  const done: Wrapping[] = [];
  let active = open;
  while (active.length > 0) {
    const batch: (readonly [string, FontSpec])[] = [];
    const still: Wrapping[] = [];
    for (const w of active) {
      while (w.start < w.words.length && w.end >= w.words.length) {
        w.lines.push(w.line);
        w.start = w.end;
      }
      if (w.start >= w.words.length) {
        done.push(w);
        continue;
      }
      w.candidates = wrapCandidates(w);
      for (const candidate of w.candidates) batch.push([candidate, w.font]);
      still.push(w);
    }
    if (batch.length === 0) break;
    const widths = measure.many(batch);
    let at = 0;
    active = [];
    for (const w of still) {
      const finished = wrapAdvance(w, widths.slice(at, at + w.candidates.length));
      at += w.candidates.length;
      if (finished) done.push(w);
      else active.push(w);
    }
  }
  prefetch(measure, done.flatMap((w) => w.lines.map((line) => [line, w.font] as const)));
}
