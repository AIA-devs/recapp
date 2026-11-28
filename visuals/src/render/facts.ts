import type { Tween } from "../core/frame.js";
import type { PulseFrame } from "../core/object-frames.js";
import type { Cover, ViewEnv } from "../core/template.js";
import { baselineOffset, TEXT } from "./fonts.js";
import { make, round, setAttr, setOpacity, translate } from "./svg.js";

export const DIM_OPACITY = 0.72;

export const BADGE = { height: 19, pad: 16, overhang: 8 } as const;

export function badgeWidthFor(value: string, measure: { width(text: string, font: typeof TEXT.badge): number }): number {
  return Math.ceil(measure.width(value, TEXT.badge)) + BADGE.pad;
}

export interface Faded {
  visible: number;
  dim: number;
}

export function weight<T>(tw: Tween<T>, value: T): number {
  return (tw.from === value ? 1 - tw.p : 0) + (tw.to === value ? tw.p : 0);
}

export function dimOpacity(frame: Faded): number {
  return 1 - (1 - DIM_OPACITY) * frame.dim;
}

export function rectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return `M${round(x + rr)} ${round(y)}H${round(x + w - rr)}A${round(rr)} ${round(rr)} 0 0 1 ${round(x + w)} ${round(y + rr)}V${round(y + h - rr)}A${round(rr)} ${round(rr)} 0 0 1 ${round(x + w - rr)} ${round(y + h)}H${round(x + rr)}A${round(rr)} ${round(rr)} 0 0 1 ${round(x)} ${round(y + h - rr)}V${round(y + rr)}A${round(rr)} ${round(rr)} 0 0 1 ${round(x + rr)} ${round(y)}Z`;
}

export type GlyphHalf = { w: number; h: number };

export const GLYPH_HALF = {
  status: (key: string): GlyphHalf => (key === "busy" ? { w: 12, h: 7 } : key === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 }),
  mark: (): GlyphHalf => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 } as GlyphHalf,
} as const;

export function glyphCover(x: number, y: number, half: GlyphHalf, scale = 1): Cover {
  const w = half.w * scale;
  const h = half.h * scale;
  return { rect: { x: x - w, y: y - h, width: 2 * w, height: 2 * h }, radius: Math.min(w, h) };
}

export function pair<T>(tw: Tween<T>): [T, number][] {
  return tw.from === tw.to ? [[tw.from, 0], [tw.to, 1]] : [[tw.from, 1 - tw.p], [tw.to, tw.p]];
}

export const RING = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5,
} as const;

export interface RingShape {
  d: string;
  transform?: string | null;
}

export class RingSet {
  private readonly paths: SVGPathElement[] = [];

  constructor(
    private readonly doc: Document,
    private readonly parent: Element,
    private readonly cls = "rv-ring",
  ) {}

  draw(pulses: readonly PulseFrame[], shape: (grow: number) => RingShape): void {
    while (this.paths.length < pulses.length) this.paths.push(make(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((ring, i) => {
      const pulse = pulses[i];
      if (!pulse) {
        setOpacity(ring, 0);
        return;
      }
      const grow = pulse.still ? RING.still : RING.start + RING.grow * pulse.phase;
      const geometry = shape(grow);
      setAttr(ring, "d", geometry.d);
      setAttr(ring, "transform", geometry.transform ?? null);
      setOpacity(ring, (pulse.still ? RING.alphaStill : RING.alpha * (1 - pulse.phase)) * pulse.opacity);
    });
  }
}

export class GlyphSlot<K extends string> {
  readonly group: SVGGElement;
  private readonly cache = new Map<K, { element: SVGGElement; dots: SVGCircleElement[] }>();
  private shown: { x: number; y: number; scale: number; keys: K[] } | null = null;

  constructor(
    private readonly doc: Document,
    parent: Element,
    private readonly order: readonly K[],
    private readonly build: (doc: Document, key: K) => { element: SVGGElement; dots: SVGCircleElement[] } | null,
  ) {
    this.group = make(doc, "g", {}, parent);
  }

  private get(key: K) {
    let entry = this.cache.get(key);
    if (!entry) {
      const built = this.build(this.doc, key);
      if (!built) return null;
      entry = built;
      const rank = this.order.indexOf(key);
      let before: SVGGElement | null = null;
      let beforeRank = Infinity;
      for (const [other, known] of this.cache) {
        const otherRank = this.order.indexOf(other);
        if (otherRank > rank && otherRank < beforeRank) {
          before = known.element;
          beforeRank = otherRank;
        }
      }
      this.group.insertBefore(entry.element, before);
      this.cache.set(key, entry);
    }
    return entry;
  }

  draw(tw: Tween<K | null>, place: { x: number; y: number; scale: number; rotate?: number }, phase: number): void {
    setAttr(this.group, "transform", `${translate(place.x, place.y, place.scale)}${place.rotate ? ` rotate(${round(place.rotate)})` : ""}`);
    const active = new Map<K, number>();
    if (tw.from !== null && tw.p < 1) active.set(tw.from, (active.get(tw.from) ?? 0) + (1 - tw.p));
    if (tw.to !== null && tw.p > 0) active.set(tw.to, (active.get(tw.to) ?? 0) + tw.p);
    for (const [key, entry] of this.cache) if (!active.has(key)) setOpacity(entry.element, 0);
    this.shown = { x: place.x, y: place.y, scale: place.scale, keys: [...active.keys()] };
    for (const [key, amount] of active) {
      const entry = this.get(key);
      if (!entry) continue;
      setOpacity(entry.element, amount);
      entry.dots.forEach((dot, i) => {
        const wave = Math.sin(2 * Math.PI * (phase - i * 0.16));
        setAttr(dot, "cy", phase === 0 ? 0 : -1.6 * Math.max(0, wave));
        setOpacity(dot, phase === 0 ? 1 : 0.45 + 0.55 * Math.max(0, wave));
      });
    }
  }

  cover(half: (key: K) => GlyphHalf | null, dx = 0, dy = 0, visible = 1): Cover | null {
    const shown = this.shown;
    if (!shown || visible <= 0) return null;
    let w = 0;
    let h = 0;
    for (const key of shown.keys) {
      if (!this.get(key)) continue;
      const size = half(key);
      if (!size) continue;
      w = Math.max(w, size.w);
      h = Math.max(h, size.h);
    }
    return w > 0 && h > 0 ? glyphCover(shown.x + dx, shown.y + dy, { w, h }, shown.scale) : null;
  }
}

export class BadgeSlot {
  readonly group: SVGGElement;
  private readonly pills: { root: SVGGElement; box: SVGRectElement; text: SVGTextElement; value: string | null; width: number }[] = [];
  private shown: { place: { x: number; y: number; scale: number }; spans: [number, number][] } | null = null;

  constructor(
    doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.group = make(doc, "g", {}, parent);
    for (let i = 0; i < 2; i++) {
      const root = make(doc, "g", {}, this.group);
      const box = make(doc, "rect", { class: "rv-badge-box", height: BADGE.height, y: -BADGE.height / 2, rx: BADGE.height / 2 }, root);
      const text = make(doc, "text", { class: "rv-badge-text", "text-anchor": "middle", y: baselineOffset(TEXT.badge.size) }, root);
      this.pills.push({ root, box, text, value: null, width: 0 });
    }
  }

  draw(tw: Tween<string | null>, place: { x: number; y: number; scale: number; align: "end" | "start" }): void {
    setAttr(this.group, "transform", translate(place.x, place.y, place.scale));
    const values: [string | null, number][] = [
      [tw.from, tw.from === tw.to ? 0 : 1 - tw.p],
      [tw.to, tw.from === tw.to ? 1 : tw.p],
    ];
    const spans: [number, number][] = [];
    this.shown = { place, spans };
    values.forEach(([value, amount], i) => {
      const pill = this.pills[i];
      if (!pill) return;
      if (value === null || amount <= 0) {
        setOpacity(pill.root, 0);
        return;
      }
      if (pill.value !== value) {
        pill.value = value;
        pill.text.textContent = value;
        pill.width = badgeWidthFor(value, this.env.measure);
      }
      const x = place.align === "end" ? BADGE.overhang - pill.width : -BADGE.overhang;
      setAttr(pill.box, "x", x);
      setAttr(pill.box, "width", pill.width);
      setAttr(pill.text, "x", x + pill.width / 2);
      setOpacity(pill.root, amount);
      spans.push([x, x + pill.width]);
    });
  }

  cover(dx = 0, dy = 0, visible = 1): Cover | null {
    const shown = this.shown;
    if (!shown || shown.spans.length === 0 || visible <= 0) return null;
    const { x, y, scale } = shown.place;
    const x0 = Math.min(...shown.spans.map((s) => s[0]));
    const x1 = Math.max(...shown.spans.map((s) => s[1]));
    const h = BADGE.height * scale;
    return { rect: { x: x + dx + x0 * scale, y: y + dy - h / 2, width: (x1 - x0) * scale, height: h }, radius: h / 2 };
  }
}

