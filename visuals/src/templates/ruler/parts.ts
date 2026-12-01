import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import { GlyphSlot, pair } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, setText } from "../../render/svg.js";
import type { ObjectFrame, Fading } from "./frame.js";
import { RT } from "./layout.js";

export function midInk(amount: number): string | null {
  return amount > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(amount * 100)}%, var(--rv-text))` : null;
}

export function markClass(base: string, mark: Mark | null): string {
  return mark ? `${base} rv-m-${mark}` : base;
}

export function statusSlot(doc: Document, parent: Element): GlyphSlot<Status> {
  return new GlyphSlot<Status>(doc, parent, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
}

export function markSlot(doc: Document, parent: Element): GlyphSlot<Mark> {
  return new GlyphSlot<Mark>(doc, parent, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
}

export interface Outlined {
  el: SVGPathElement;
  mark: Mark | null | undefined;
}

export function outlines(doc: Document, parent: Element, cls: string): Outlined[] {
  return [0, 1].map(() => ({ el: make(doc, "path", { class: cls }, parent), mark: undefined }));
}

export function drawOutlines(list: readonly Outlined[], f: ObjectFrame, d: string, base: string): void {
  pair(f.mark).forEach(([mark, share], i) => {
    const outline = list[i];
    if (!outline) return;
    if (outline.mark !== mark) {
      outline.mark = mark;
      setAttr(outline.el, "class", markClass(base, mark));
    }
    setAttr(outline.el, "d", d);
    setOpacity(outline.el, share);
  });
}

export function dominantOf<T>(tw: { from: T; to: T; p: number }): T {
  return tw.p >= 0.5 ? tw.to : tw.from;
}

export class Texts {
  private readonly els: SVGTextElement[] = [];

  constructor(
    private readonly doc: Document,
    private readonly parent: Element,
    private readonly cls: string,
    private readonly size: number = RT.measure.size,
  ) {}

  draw(entries: readonly Fading[], x: number, y: number, anchor: "start" | "middle" | "end", opacity: number): void {
    while (this.els.length < entries.length) this.els.push(make(this.doc, "text", { class: this.cls }, this.parent));
    this.els.forEach((el, i) => {
      const entry = entries[i];
      if (!entry || opacity <= 0) {
        setOpacity(el, 0);
        return;
      }
      setText(el, entry.text);
      setAttr(el, "x", x);
      setAttr(el, "y", y + baselineOffset(this.size));
      setAttr(el, "text-anchor", anchor);
      setOpacity(el, entry.opacity * opacity);
    });
  }
}

export function chevronPath(x: number, y: number, direction: 1 | -1): string {
  return `M${round(x - direction * 3.5)} ${round(y - 4)}L${round(x)} ${round(y)}L${round(x - direction * 3.5)} ${round(y + 4)}`;
}

export function flagPath(x: number, y: number, width: number, height: number): string {
  const notch = Math.min(5, width / 3);
  return `M${round(x)} ${round(y)}H${round(x + width)}L${round(x + width - notch)} ${round(y + height / 2)}L${round(x + width)} ${round(y + height)}H${round(x)}Z`;
}
