import { mix, type Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { Cover, Measure, Rect, ViewEnv } from "../../core/template.js";
import { BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight, type GlyphHalf } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { PillLook, Struck, TileFrame } from "./frame.js";
import { BOX, CHART_TEXT, pillWidth, type CategoryBox, type LegendBox, type ThresholdBox } from "./layout.js";
import type { Look } from "./model.js";

export function midInk(amount: number): string | null {
  return amount > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(amount * 100)}%, var(--rv-text))` : null;
}

export function markClass(base: string, mark: Mark | null): string {
  return mark ? `${base} rv-m-${mark}` : base;
}

function haloed(doc: Document, element: SVGGElement, half: GlyphHalf): SVGGElement {
  const group = make(doc, "g", {});
  make(doc, "rect", { x: -half.w - 1.5, y: -half.h - 1.5, width: 2 * half.w + 3, height: 2 * half.h + 3, rx: Math.min(half.w, half.h) + 1.5, class: "rv-chart-glyph-halo" }, group);
  group.appendChild(element);
  return group;
}

export function statusSlot(doc: Document, parent: Element, halo: boolean): GlyphSlot<Status> {
  return new GlyphSlot<Status>(doc, parent, STATUSES, (d, key) => {
    if (key === "idle") return null;
    const glyph = statusGlyph(d, key);
    return { element: halo ? haloed(d, glyph.element, GLYPH_HALF.status(key)) : glyph.element, dots: glyph.dots };
  });
}

export function markSlot(doc: Document, parent: Element, halo: boolean): GlyphSlot<Mark> {
  return new GlyphSlot<Mark>(doc, parent, MARKS, (d, key) => ({ element: halo ? haloed(d, markGlyph(d, key), GLYPH_HALF.mark()) : markGlyph(d, key), dots: [] }));
}

export class Fading {
  private readonly texts: SVGTextElement[];
  private readonly values: (string | null)[] = [null, null];
  readonly widths: number[] = [0, 0];

  constructor(
    doc: Document,
    parent: Element,
    cls: string,
    private readonly font: { size: number; weight: number; family: "sans" | "mono" },
    private readonly measure: Measure,
  ) {
    this.texts = [0, 1].map(() => make(doc, "text", { class: cls }, parent));
  }

  draw(tw: Tween<string | null>, x: number | readonly [number, number], y: number, anchor: "start" | "middle" | "end", opacity: number, fill: string | null = null): number {
    const pieces = pair(tw);
    pieces.forEach(([value, amount], i) => {
      const text = this.texts[i];
      if (!text) return;
      if (this.values[i] !== value) {
        this.values[i] = value;
        text.textContent = value ?? "";
        this.widths[i] = value === null ? 0 : this.measure.width(value, this.font);
      }
      setAttr(text, "x", typeof x === "number" ? x : (x[i] ?? 0));
      setAttr(text, "y", y + baselineOffset(this.font.size));
      setAttr(text, "text-anchor", anchor);
      setAttr(text, "style", fill === null ? null : `fill: ${fill}`);
      setOpacity(text, value === null ? 0 : amount * opacity);
    });
    return tweenWidth(tw, (value) => (value === null ? 0 : this.measure.width(value, this.font)));
  }
}

export function tweenWidth(tw: Tween<string | null>, width: (value: string | null) => number): number {
  if (tw.from === tw.to || tw.from === null) return width(tw.to);
  if (tw.to === null) return width(tw.from);
  return mix(width(tw.from), width(tw.to), tw.p);
}

export class StruckRow {
  private readonly items: { root: SVGGElement; text: SVGTextElement; line: SVGLineElement; value: string | null; width: number }[] = [];

  constructor(
    private readonly doc: Document,
    private readonly parent: Element,
    private readonly cls: string,
    private readonly font: { size: number; weight: number; family: "sans" | "mono" },
    private readonly measure: Measure,
  ) {}

  width(pieces: readonly Struck[], gap: number): number {
    let out = 0;
    for (const piece of pieces) out = Math.max(out, (this.measure.width(piece.text, this.font) + gap) * piece.opacity);
    return out;
  }

  draw(pieces: readonly Struck[], x: number, y: number, anchor: "start" | "end"): void {
    while (this.items.length < pieces.length) {
      const root = make(this.doc, "g", {}, this.parent);
      const text = make(this.doc, "text", { class: this.cls }, root);
      const line = make(this.doc, "line", { class: "rv-strike" }, root);
      this.items.push({ root, text, line, value: null, width: 0 });
    }
    this.items.forEach((item, i) => {
      const piece = pieces[i];
      if (!piece || piece.opacity <= 0) {
        setOpacity(item.root, 0);
        return;
      }
      if (item.value !== piece.text) {
        item.value = piece.text;
        item.text.textContent = piece.text;
        item.width = this.measure.width(piece.text, this.font);
      }
      setAttr(item.text, "x", x);
      setAttr(item.text, "y", y + baselineOffset(this.font.size));
      setAttr(item.text, "text-anchor", anchor);
      const x0 = anchor === "start" ? x : x - item.width;
      setAttr(item.line, "x1", x0 - 1);
      setAttr(item.line, "x2", x0 + item.width + 1);
      setAttr(item.line, "y1", y + 0.5);
      setAttr(item.line, "y2", y + 0.5);
      setOpacity(item.root, piece.opacity);
    });
  }
}

class PillShape {
  readonly root: SVGGElement;
  private readonly box: SVGRectElement;
  private readonly arrow: SVGPathElement;
  private readonly text: SVGTextElement;
  private look: PillLook | null = null;
  width = 0;

  constructor(
    doc: Document,
    parent: Element,
    private readonly measure: Measure,
    private readonly tone: boolean,
  ) {
    this.root = make(doc, "g", {}, parent);
    this.box = make(doc, "rect", { class: "rv-chart-pill", height: BOX.pillHeight, y: -BOX.pillHeight / 2, rx: BOX.pillHeight / 2 }, this.root);
    this.arrow = make(doc, "path", { class: "rv-chart-pill-arrow" }, this.root);
    this.text = make(doc, "text", { class: "rv-chart-pill-text rv-mono", y: baselineOffset(CHART_TEXT.pill.size) }, this.root);
  }

  set(look: PillLook | null): void {
    if (look === this.look || (look && this.look && look.text === this.look.text && look.verdict === this.look.verdict && look.sign === this.look.sign)) return;
    this.look = look;
    if (!look) {
      this.width = 0;
      return;
    }
    this.width = pillWidth(look, this.measure);
    const tone = this.tone ? (look.verdict === "improvement" ? " rv-chart-good" : look.verdict === "regression" ? " rv-chart-bad" : "") : "";
    setAttr(this.box, "class", `rv-chart-pill${tone}`);
    setAttr(this.text, "class", `rv-chart-pill-text rv-mono${tone}`);
    setAttr(this.arrow, "class", `rv-chart-pill-arrow${tone}`);
    setAttr(this.box, "width", this.width);
    const arrowRoom = look.sign === 0 ? 0 : BOX.arrow + 2;
    const ax = BOX.pillPad + BOX.arrow / 2 - 1;
    setAttr(this.arrow, "d", look.sign === 0 ? null : look.sign > 0 ? `M${round(ax)} 4V-4M${round(ax - 3.2)} -0.8L${round(ax)} -4L${round(ax + 3.2)} -0.8` : `M${round(ax)} -4V4M${round(ax - 3.2)} 0.8L${round(ax)} 4L${round(ax + 3.2)} 0.8`);
    setAttr(this.text, "x", BOX.pillPad + arrowRoom);
    this.text.textContent = look.text;
  }

  place(x: number, y: number, opacity: number): void {
    setAttr(this.root, "transform", translate(x, y));
    setOpacity(this.root, this.look ? opacity : 0);
  }
}

export class Pill {
  private readonly shapes: [PillShape, PillShape];

  constructor(doc: Document, parent: Element, measure: Measure, tone: boolean) {
    this.shapes = [new PillShape(doc, parent, measure, tone), new PillShape(doc, parent, measure, tone)];
  }

  width(look: Tween<PillLook | null>, measure: Measure): number {
    const w = (value: PillLook | null) => (value ? pillWidth(value, measure) : 0);
    return look.from === look.to ? w(look.to) : mix(w(look.from), w(look.to), look.p);
  }

  draw(look: Tween<PillLook | null>, x: number, y: number, anchor: "start" | "end", opacity: number): void {
    pair(look).forEach(([value, amount], i) => {
      const shape = this.shapes[i];
      if (!shape) return;
      shape.set(value);
      shape.place(anchor === "start" ? x : x - shape.width, y, amount * opacity);
    });
  }
}

export class TileView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly hatch: SVGPathElement;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly number: Fading;
  private readonly struck: StruckRow;
  private readonly unit: SVGTextElement | null;
  private readonly from: SVGTextElement | null;
  private readonly pill: Pill;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly fromWidth: number;
  private readonly space: number;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly rect: Rect,
    private readonly rows: { sub: boolean; before: boolean },
    tile: { unit?: string; before?: number },
    fromText: string | null,
    env: ViewEnv,
    hatchFill: string,
  ) {
    const w = rect.width;
    const h = rect.height;
    const body = rectPath(0, 0, w, h, BOX.tileRadius);
    this.root = make(doc, "g", { class: "rv-chart-tile", "data-id": id, transform: translate(rect.x, rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d: body }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d: body, fill: hatchFill }, this.root);
    for (let i = 0; i < 2; i++) this.outlines.push({ el: make(doc, "path", { class: "rv-outline", d: body }, this.root), mark: undefined });
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-label", CHART_TEXT.tileLabel, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-sublabel", CHART_TEXT.tileSub, env.measure));
    const big = make(doc, "g", {}, this.root);
    this.struck = new StruckRow(doc, big, "rv-chart-big rv-chart-struck rv-mono", CHART_TEXT.big, env.measure);
    this.number = new Fading(doc, big, "rv-chart-big rv-mono", CHART_TEXT.big, env.measure);
    this.unit = tile.unit ? make(doc, "text", { class: "rv-chart-unit rv-mono" }, big) : null;
    if (this.unit) this.unit.textContent = tile.unit ?? "";
    this.space = env.measure.width("0 0", CHART_TEXT.unit) - env.measure.width("00", CHART_TEXT.unit);
    this.from = fromText !== null ? make(doc, "text", { class: "rv-chart-from" }, this.root) : null;
    if (this.from) this.from.textContent = fromText;
    this.fromWidth = fromText !== null ? env.measure.width(fromText, CHART_TEXT.from) : 0;
    this.pill = new Pill(doc, this.root, env.measure, true);
    this.mark = markSlot(doc, this.root, false);
    this.status = statusSlot(doc, this.root, false);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  private get bigY(): number {
    return BOX.pad + CHART_TEXT.tileLabel.line + (this.rows.sub ? CHART_TEXT.tileSub.line : 0) + 4;
  }

  textRects(): Rect[] {
    const { x, y, width } = this.rect;
    return [{ x: x + BOX.pad - 2, y: y + BOX.pad - 2, width: width - 2 * BOX.pad + 4, height: this.rect.height - 2 * BOX.pad + 4 }];
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.rect;
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y), this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, tile: TileFrame | undefined, busyPhase: number, quiet = 0): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || !tile || opacity <= 0) return;
    const w = this.rect.width;
    const h = this.rect.height;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, weight(f.status, "error"));
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-outline", mark));
      }
      setOpacity(outline.el, share);
    });
    const ink = midInk(off);
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: BOX.pad, y: BOX.pad, anchor: "start", width: 1e5, line: CHART_TEXT.tileLabel.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(ink);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: BOX.pad, y: BOX.pad + CHART_TEXT.tileLabel.line, anchor: "start", width: 1e5, line: CHART_TEXT.tileSub.line });
      block.opacity(share);
    });
    const bigMid = this.bigY + CHART_TEXT.big.line / 2;
    const offset = this.struck.width(tile.struck, BOX.bigGap);
    this.struck.draw(tile.struck, BOX.pad, bigMid, "start");
    const numberInk = quiet > 0 ? midInk(Math.max(off, quiet)) : ink;
    const width = this.number.draw(tile.number, BOX.pad + offset, bigMid, "start", 1, numberInk);
    if (this.unit) {
      setAttr(this.unit, "x", BOX.pad + offset + width + this.space);
      setAttr(this.unit, "y", bigMid + baselineOffset(CHART_TEXT.unit.size));
      setAttr(this.unit, "style", numberInk === null ? null : `fill: ${numberInk}`);
    }
    const fromMid = this.bigY + CHART_TEXT.big.line + 4 + BOX.pillHeight / 2;
    if (this.from) {
      setAttr(this.from, "x", BOX.pad);
      setAttr(this.from, "y", fromMid + baselineOffset(CHART_TEXT.from.size));
    }
    this.pill.draw(tile.pill, BOX.pad + this.fromWidth + BOX.fromGap, fromMid, "start", 1);
    this.status.draw(f.status, { x: 0, y: 0, scale: 1 }, busyPhase);
    this.mark.draw(f.mark, { x: 0, y: h, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: w, y: 0, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, BOX.tileRadius + grow) }));
  }
}

export class PlotFrameView {
  readonly back: SVGGElement;
  readonly front: SVGGElement;
  private readonly rings: RingSet;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  titleWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    backParent: Element,
    frontParent: Element,
    readonly id: string,
    readonly rect: Rect,
    env: ViewEnv,
  ) {
    const { x, y, width, height } = rect;
    const r = BOX.radius;
    const t = BOX.titleBar;
    this.back = make(doc, "g", { class: "rv-chart-frame", "data-id": id }, backParent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.back));
    make(doc, "path", { class: "rv-chart-fill", d: rectPath(x, y, width, height, r) }, this.back);
    make(doc, "path", { class: "rv-chart-titlebar", d: `M${round(x + r)} ${round(y)}H${round(x + width - r)}A${r} ${r} 0 0 1 ${round(x + width)} ${round(y + r)}V${round(y + t)}H${round(x)}V${round(y + r)}A${r} ${r} 0 0 1 ${round(x + r)} ${round(y)}Z` }, this.back);
    make(doc, "line", { class: "rv-chart-rule", x1: x, x2: x + width, y1: y + t, y2: y + t }, this.back);
    this.front = make(doc, "g", { class: "rv-chart-frame-top" }, frontParent);
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-outline", d: rectPath(x, y, width, height, r) }, this.front), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.front, "rv-chart-title", CHART_TEXT.title, env.measure));
    this.glyph = markSlot(doc, this.front, false);
    this.badge = new BadgeSlot(doc, this.front, env);
  }

  titleRect(): Rect {
    return { x: this.rect.x + BOX.titlePadX, y: this.rect.y, width: Math.max(1, this.titleWidth), height: BOX.titleBar };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.back, opacity);
    setOpacity(this.front, opacity);
    if (!f || opacity <= 0) return;
    const { x, y, width, height } = this.rect;
    const t = BOX.titleBar;
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-outline", mark));
      }
      setOpacity(outline.el, share);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: x + BOX.titlePadX, y: y + (t - CHART_TEXT.title.line) / 2, anchor: "start", width: 1e5, line: CHART_TEXT.title.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
    });
    this.glyph.draw(f.mark, { x: x + BOX.titlePadX + this.titleWidth + BOX.markGap + BOX.markSize / 2, y: y + t / 2, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: x + width - BOX.badgeInset, y: y + t / 2, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(x - grow, y - grow, width + 2 * grow, height + 2 * grow, BOX.radius + grow) }));
  }
}

function markBars(doc: Document, parent: Element): { el: SVGLineElement; mark: Mark | null | undefined }[] {
  return [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-chart-bar-mark" }, parent), mark: undefined }));
}

function drawMarkBars(bars: { el: SVGLineElement; mark: Mark | null | undefined }[], tw: Tween<Mark | null>, x1: number, y1: number, x2: number, y2: number): void {
  pair(tw).forEach(([mark, share], i) => {
    const bar = bars[i];
    if (!bar) return;
    if (bar.mark !== mark) {
      bar.mark = mark;
      setAttr(bar.el, "class", markClass("rv-chart-bar-mark", mark));
    }
    setAttr(bar.el, "x1", x1);
    setAttr(bar.el, "x2", x2);
    setAttr(bar.el, "y1", y1);
    setAttr(bar.el, "y2", y2);
    setOpacity(bar.el, mark === null ? 0 : share);
  });
}

export class LegendView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly labels: TextBlock[];
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly glyph: GlyphSlot<Mark>;
  labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: LegendBox,
    look: Look,
    line: boolean,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-chart-legend-entry", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const y = box.y;
    if (line) {
      make(doc, "line", { class: `rv-chart-segment rv-chart-stroke-${look}`, x1: box.swatchX, x2: box.swatchX + BOX.swatch, y1: y, y2: y }, this.root);
      const point = pointPath(look, box.swatchX + BOX.swatch / 2, y, BOX.pointSize);
      make(doc, "path", { class: `rv-chart-look-${look}`, d: point }, this.root);
      make(doc, "path", { class: "rv-chart-outline", d: point }, this.root);
    } else {
      make(doc, "rect", { class: `rv-chart-look-${look}`, x: box.swatchX, y: y - 5, width: BOX.swatch, height: 10, rx: 1.5 }, this.root);
      make(doc, "rect", { class: "rv-chart-outline", x: box.swatchX, y: y - 5, width: BOX.swatch, height: 10, rx: 1.5 }, this.root);
    }
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-chart-legend", CHART_TEXT.legend, env.measure));
    this.bars = markBars(doc, this.root);
    this.glyph = markSlot(doc, this.root, true);
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const box = this.box;
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: box.labelX, y: box.y - CHART_TEXT.legend.line / 2, anchor: "start", width: 1e5, line: CHART_TEXT.legend.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const top = box.cell.y + 1;
    drawMarkBars(this.bars, f.mark, box.cell.x + 4, top, box.labelX + this.labelWidth + 2, top);
    if (box.markX !== null) this.glyph.draw(f.mark, { x: box.markX, y: box.y, scale: 0.8 }, 0);
    const c = box.cell;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(c.x - grow, c.y - grow, c.width + 2 * grow, c.height + 2 * grow, 4 + grow) }));
  }
}

export function pointPath(look: Look, x: number, y: number, size: number): string {
  const r = size / 2;
  if (look === "dark") return `M${round(x - r)} ${round(y - r)}H${round(x + r)}V${round(y + r)}H${round(x - r)}Z`;
  if (look === "accent") {
    const d = r * 1.3;
    return `M${round(x)} ${round(y - d)}L${round(x + d)} ${round(y)}L${round(x)} ${round(y + d)}L${round(x - d)} ${round(y)}Z`;
  }
  return `M${round(x - r)} ${round(y)}A${round(r)} ${round(r)} 0 1 0 ${round(x + r)} ${round(y)}A${round(r)} ${round(r)} 0 1 0 ${round(x - r)} ${round(y)}Z`;
}

export class CategoryView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly labels: TextBlock[];
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly glyph: GlyphSlot<Mark>;
  labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: CategoryBox,
    private readonly horizontal: boolean,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-chart-category-entry", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-chart-category", CHART_TEXT.category, env.measure));
    this.bars = markBars(doc, this.root);
    this.glyph = markSlot(doc, this.root, true);
  }

  labelRect(): Rect {
    const c = this.box.cell;
    const w = Math.max(1, this.labelWidth);
    if (this.horizontal) return { x: c.x + c.width - 4 - w, y: this.box.centre - CHART_TEXT.category.line / 2, width: w, height: CHART_TEXT.category.line };
    return { x: this.box.centre - w / 2, y: c.y + 4, width: w, height: CHART_TEXT.category.line };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const c = this.box.cell;
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      if (this.horizontal) block.set(value, { x: c.x + c.width - 4, y: this.box.centre - CHART_TEXT.category.line / 2, anchor: "end", width: 1e5, line: CHART_TEXT.category.line });
      else block.set(value, { x: this.box.centre, y: c.y + 4, anchor: "middle", width: 1e5, line: CHART_TEXT.category.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const label = this.labelRect();
    if (this.horizontal) {
      const x = c.x + 1.5;
      drawMarkBars(this.bars, f.mark, x, this.box.band.y + 4, x, this.box.band.y + this.box.band.height - 4);
      this.glyph.draw(f.mark, { x: c.x + BOX.glyph / 2 + 1, y: this.box.centre, scale: 0.8 }, 0);
    } else {
      const y = c.y + c.height - 2;
      drawMarkBars(this.bars, f.mark, label.x - 4, y, label.x + label.width + 4, y);
      this.glyph.draw(f.mark, { x: label.x - 10, y, scale: 0.8 }, 0);
    }
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(c.x + 2 - grow, c.y + 1 - grow, c.width - 4 + 2 * grow, c.height - 2 + 2 * grow, 4 + grow) }));
  }
}

export class ThresholdView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly lines: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly labelRoot: SVGGElement;
  labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    lineParent: Element,
    labelParent: Element,
    readonly id: string,
    readonly box: ThresholdBox,
    readonly ends: { x1: number; y1: number; x2: number; y2: number },
    private readonly marked: boolean,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-chart-threshold-entry", "data-id": id }, lineParent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.lines = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-chart-threshold", ...ends }, this.root), mark: undefined }));
    this.labelRoot = make(doc, "g", { "data-id": id }, labelParent);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.labelRoot, "rv-chart-threshold-label", CHART_TEXT.threshold, env.measure));
    this.glyph = markSlot(doc, this.labelRoot, true);
  }

  textX(): number {
    const { label } = this.box;
    const room = this.marked ? BOX.glyph : 0;
    return label.anchor === "start" ? label.x + room : label.x;
  }

  labelRect(): Rect {
    const w = Math.max(1, this.labelWidth);
    const x = this.box.label.anchor === "start" ? this.textX() : this.textX() - w;
    return { x, y: this.box.label.y - CHART_TEXT.threshold.line / 2, width: w, height: CHART_TEXT.threshold.line };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.labelRoot, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const line = this.lines[i];
      if (!line) return;
      if (line.mark !== mark) {
        line.mark = mark;
        setAttr(line.el, "class", markClass("rv-chart-threshold", mark));
      }
      setOpacity(line.el, share);
    });
    const removed = weight(f.mark, "removed");
    const { label } = this.box;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.textX(), y: label.y - CHART_TEXT.threshold.line / 2, anchor: label.anchor, width: 1e5, line: CHART_TEXT.threshold.line });
      block.opacity(share);
      block.strike(removed);
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const rect = this.labelRect();
    this.glyph.draw(f.mark, { x: label.anchor === "start" ? rect.x - BOX.glyph / 2 : rect.x - BOX.glyph / 2, y: label.y, scale: 0.8 }, 0);
    const { x1, y1, x2, y2 } = this.ends;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(Math.min(x1, x2) - grow, Math.min(y1, y2) - grow, Math.abs(x2 - x1) + 2 * grow, Math.abs(y2 - y1) + 2 * grow, grow) }));
  }
}
