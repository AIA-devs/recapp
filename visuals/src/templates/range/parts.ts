import type { Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { Mark, Status } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import { BadgeSlot, dimOpacity, GLYPH_HALF, pair, rectPath, RingSet, weight, type GlyphSlot } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { make, round, setAttr, setOpacity, translate } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { Polyline } from "../../layout/geometry.js";
import { markClass, markSlot, midInk, statusSlot } from "../chart/parts.js";
import type { ArrowFrame, BandFrame, CursorFrame, Fill, RowFrame } from "./frame.js";
import { BOX, RANGE_TEXT, baselineOf, barHeight, type BandBox, type PlotBox, type RowBox } from "./layout.js";
import type { RangeModel } from "./model.js";
import { withUnit } from "./numbers.js";

function rect(x: number, y: number, w: number, h: number): string {
  return `M${round(x)} ${round(y)}H${round(x + w)}V${round(y + h)}H${round(x)}Z`;
}

function look(fill: Fill): string {
  return `rv-chart-look-${fill}`;
}

export class BandView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fills: SVGPathElement[];
  private readonly fillLooks: (Fill | null)[] = [null, null];
  private readonly hatch: SVGPathElement;
  private readonly drained: SVGPathElement;
  private readonly halos: SVGPathElement[];
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly glyphs: SVGGElement;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private shown = 0;

  constructor(
    doc: Document,
    layers: { body: Element; labels: Element },
    readonly id: string,
    readonly box: BandBox,
    private readonly plot: PlotBox,
    private readonly value: number,
    env: ViewEnv,
    hatchFill: string,
  ) {
    this.root = make(doc, "g", { class: "rv-range-band", "data-id": id }, layers.body);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fills = [0, 1].map(() => make(doc, "path", {}, this.root));
    this.hatch = make(doc, "path", { fill: hatchFill }, this.root);
    this.drained = make(doc, "path", { class: "rv-range-drained" }, this.root);
    this.halos = [0, 1].map(() => make(doc, "path", { class: "rv-chart-halo" }, this.root));
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-chart-outline" }, this.root), mark: undefined }));
    this.glyphs = make(doc, "g", {}, layers.labels);
    this.mark = markSlot(doc, this.glyphs, true);
    this.status = statusSlot(doc, this.glyphs, true);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.glyphs, "rv-range-label", RANGE_TEXT.body, env.measure));
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  barRect(frame: BandFrame | undefined): Rect {
    const full = barHeight(this.plot, this.value) * (frame?.grow ?? 1);
    return { x: this.box.bar.x, y: baselineOf(this.plot) - full, width: this.box.bar.width, height: full };
  }

  draw(frame: BandFrame | undefined, f: ObjectFrame | undefined, motion: "full" | "reduced", busyPhase: number): void {
    const dim = f ? dimOpacity({ visible: 1, dim: f.dim }) : 1;
    const visible = f?.visible ?? 0;
    const entering = f?.entering !== null && f?.entering !== undefined;
    const bodyOpacity = visible > 0 ? (motion === "reduced" && entering ? visible : 1) * dim : 0;
    this.shown = visible > 0 ? dim : 0;
    setOpacity(this.root, bodyOpacity);
    setOpacity(this.glyphs, visible * dim);
    if (!f || !frame || visible <= 0) {
      this.rings.draw([], () => ({ d: "" }));
      return;
    }
    const bar = this.barRect(frame);
    const reduced = motion === "reduced";
    const fillHeight = reduced ? bar.height : bar.height * (1 - frame.sunk);
    const fillOpacity = reduced ? 1 - frame.sunk : 1;
    const d = fillHeight > 0.01 ? rect(bar.x, bar.y + (bar.height - fillHeight), bar.width, fillHeight) : null;
    const shares = pair(frame.fill);
    this.fills.forEach((el, i) => {
      const [value, share] = shares[i] ?? [frame.fill.to, 1];
      if (this.fillLooks[i] !== value) {
        this.fillLooks[i] = value;
        setAttr(el, "class", look(value));
      }
      setAttr(el, "d", d);
      setOpacity(el, d === null ? 0 : frame.fill.from === frame.fill.to ? (i === 1 ? fillOpacity : 0) : share * fillOpacity);
    });
    const full = bar.height > 0 ? rect(bar.x, bar.y, bar.width, bar.height) : null;
    setAttr(this.hatch, "d", full);
    setOpacity(this.hatch, full === null ? 0 : weight(f.status, "error") * (1 - frame.sunk / 2));
    setAttr(this.drained, "d", full);
    setOpacity(this.drained, reduced ? frame.sunk : frame.sunk > 0 ? 1 : 0);
    pair(f.mark).forEach(([mark, share], i) => {
      const outline = this.outlines[i];
      const halo = this.halos[i];
      if (!outline || !halo) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-chart-outline", mark));
      }
      const path = mark === null ? d : full;
      setAttr(outline.el, "d", path);
      setAttr(halo, "d", mark === null ? null : full);
      setOpacity(outline.el, path === null ? 0 : share * (mark === null ? fillOpacity : 1));
      setOpacity(halo, full === null || mark === null ? 0 : share);
    });
    this.drawLabel(f, busyPhase);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(bar.x - grow, bar.y - grow, bar.width + 2 * grow, bar.height + 2 * grow, 2 + grow) }));
  }

  private drawLabel(f: ObjectFrame, busyPhase: number): void {
    const extent = this.box.extent;
    if (!extent) return;
    const y = extent.y + (BOX.line - RANGE_TEXT.body.line) / 2;
    const cy = extent.y + BOX.line / 2;
    let x = extent.x + BOX.glyph / 2;
    if (this.box.status) {
      this.status.draw(f.status, { x, y: cy, scale: 1 }, busyPhase);
      x += BOX.glyph;
    }
    if (this.box.mark) this.mark.draw(f.mark, { x, y: cy, scale: 1 }, 0);
    const centre = extent.x + this.box.glyphs + this.box.labelWidth / 2;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: centre, y, anchor: "middle", width: 1e5, line: RANGE_TEXT.body.line });
      block.opacity(value === null ? 0 : share);
      block.strike(removed);
      block.fill(midInk(Math.max(off, removed)));
    });
  }
}

interface CursorSlot {
  root: SVGGElement;
  line: SVGLineElement;
  pill: SVGRectElement;
  tab: SVGTextElement;
  words: SVGTextElement;
  number: SVGTextElement;
  tabRect: Rect | null;
  readoutRect: Rect | null;
}

export class CursorView {
  readonly root: SVGGElement;
  private readonly slots: CursorSlot[];

  constructor(
    doc: Document,
    lineLayer: Element,
    textLayer: Element,
    private readonly model: RangeModel,
    private readonly plot: PlotBox,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", {}, textLayer);
    this.slots = [0, 1].map(() => {
      const line = make(doc, "line", { class: "rv-range-cursor" }, lineLayer);
      const root = make(doc, "g", {}, this.root);
      const pill = make(doc, "rect", { class: "rv-range-tab", rx: 8 }, root);
      const tab = make(doc, "text", { class: "rv-range-tab-text" }, root);
      const words = make(doc, "text", { class: "rv-range-words" }, root);
      const number = make(doc, "text", { class: "rv-range-number rv-mono" }, root);
      return { root, line, pill, tab, words, number, tabRect: null, readoutRect: null };
    });
  }

  rects(frame: CursorFrame | null): Rect[] {
    if (!frame) return [];
    const out: Rect[] = [];
    for (const slot of this.slots) {
      if (slot.tabRect) out.push(slot.tabRect);
      if (slot.readoutRect) out.push(slot.readoutRect);
    }
    return out;
  }

  placeTab(at: number, position: string): Rect | null {
    const row = this.plot.tabRow;
    const cursor = this.model.plot.cursor;
    if (!row || !cursor) return null;
    const text = `${cursor.label} ${withUnit(position, this.model.plot.axis.unit ?? null)}`;
    const width = this.env.measure.width(text, RANGE_TEXT.tab) + 2 * BOX.tabPad;
    const x = this.centred(at, width);
    return { x, y: row.y + (BOX.tabRow - BOX.tabHeight) / 2, width, height: BOX.tabHeight };
  }

  placeReadout(at: number, value: string): Rect | null {
    const row = this.plot.readoutRow;
    const words = this.model.plot.active;
    if (!row || words === undefined) return null;
    const width = this.env.measure.width(`${words}:`, RANGE_TEXT.words) + BOX.readoutGap + this.env.measure.width(withUnit(value, this.model.plot.quantity.unit ?? null), RANGE_TEXT.number);
    return { x: this.centred(at, width), y: row.y, width, height: BOX.line };
  }

  private centred(at: number, width: number): number {
    const frame = this.plot.frame;
    const x = this.plotX(at) - width / 2;
    return Math.max(frame.x + BOX.edge, Math.min(x, frame.x + frame.width - BOX.edge - width));
  }

  private plotX(at: number): number {
    return this.plot.area.x + ((at - this.plot.from) / (this.plot.to - this.plot.from)) * this.plot.area.width;
  }

  draw(frame: CursorFrame | null): void {
    const cursor = this.model.plot.cursor;
    if (!frame || !cursor) {
      for (const slot of this.slots) {
        setOpacity(slot.root, 0);
        setOpacity(slot.line, 0);
        slot.tabRect = null;
        slot.readoutRect = null;
      }
      return;
    }
    const entries: { at: number; position: string; active: string | null; opacity: number }[] = [];
    if (frame.from !== null) entries.push({ at: frame.from, position: frame.position.from, active: frame.active?.from ?? null, opacity: 1 - frame.p });
    entries.push({ at: frame.at, position: frame.position.to, active: frame.active?.to ?? null, opacity: frame.from !== null ? frame.p : 1 });
    const unit = this.model.plot.axis.unit ?? null;
    this.slots.forEach((slot, i) => {
      const entry = entries[i];
      if (!entry || entry.opacity <= 0) {
        setOpacity(slot.root, 0);
        setOpacity(slot.line, 0);
        slot.tabRect = null;
        slot.readoutRect = null;
        return;
      }
      setOpacity(slot.root, entry.opacity);
      setOpacity(slot.line, entry.opacity);
      const x = this.plotX(entry.at);
      setAttr(slot.line, "x1", x);
      setAttr(slot.line, "x2", x);
      setAttr(slot.line, "y1", this.plot.area.y);
      setAttr(slot.line, "y2", baselineOf(this.plot));
      const tab = this.placeTab(entry.at, entry.position);
      slot.tabRect = tab;
      if (tab) {
        setAttr(slot.pill, "x", tab.x);
        setAttr(slot.pill, "y", tab.y);
        setAttr(slot.pill, "width", tab.width);
        setAttr(slot.pill, "height", tab.height);
        slot.tab.textContent = `${cursor.label} ${withUnit(entry.position, unit)}`;
        setAttr(slot.tab, "x", tab.x + tab.width / 2);
        setAttr(slot.tab, "y", tab.y + tab.height / 2 + baselineOffset(RANGE_TEXT.tab.size));
        setAttr(slot.tab, "text-anchor", "middle");
      }
      const readout = entry.active === null ? null : this.placeReadout(entry.at, entry.active);
      slot.readoutRect = readout;
      const words = this.model.plot.active;
      if (readout && words !== undefined && entry.active !== null) {
        const wordsWidth = this.env.measure.width(`${words}:`, RANGE_TEXT.words) + BOX.readoutGap;
        slot.words.textContent = `${words}:`;
        slot.number.textContent = withUnit(entry.active, this.model.plot.quantity.unit ?? null);
        const cy = readout.y + readout.height / 2 + baselineOffset(RANGE_TEXT.words.size);
        setAttr(slot.words, "x", readout.x);
        setAttr(slot.words, "y", cy);
        setAttr(slot.number, "x", readout.x + wordsWidth);
        setAttr(slot.number, "y", cy);
        setOpacity(slot.words, 1);
        setOpacity(slot.number, 1);
      } else {
        setOpacity(slot.words, 0);
        setOpacity(slot.number, 0);
      }
      setOpacity(slot.pill, tab ? 1 : 0);
      setOpacity(slot.tab, tab ? 1 : 0);
    });
  }
}

export class ArrowView {
  private readonly path: SVGPathElement;
  private readonly head: SVGPathElement;
  private route: { key: string; line: Polyline } | null = null;

  constructor(
    doc: Document,
    parent: Element,
    readonly side: string,
  ) {
    const root = make(doc, "g", { class: "rv-range-arrow", "data-side": side }, parent);
    this.path = make(doc, "path", { class: "rv-range-arrow-line" }, root);
    this.head = make(doc, "path", { class: "rv-range-arrow-head" }, root);
  }

  draw(frame: ArrowFrame | undefined, key: string, build: () => Polyline | null): void {
    if (!frame || frame.opacity <= 0 || frame.growth <= 0) {
      setOpacity(this.path, 0);
      setOpacity(this.head, 0);
      return;
    }
    if (this.route?.key !== key) {
      const line = build();
      this.route = line ? { key, line } : null;
    }
    const line = this.route?.line;
    if (!line) {
      setOpacity(this.path, 0);
      setOpacity(this.head, 0);
      return;
    }
    const steps = Math.max(2, Math.ceil(48 * frame.growth));
    const points: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const at = line.at((frame.growth * i) / steps).point;
      points.push(`${i === 0 ? "M" : "L"}${round(at.x)} ${round(at.y)}`);
    }
    const tip = line.at(frame.growth);
    const back = Math.max(0, frame.growth - 6 / Math.max(1, line.length));
    const from = line.at(back).point;
    const angle = Math.atan2(tip.point.y - from.y, tip.point.x - from.x);
    const size = 9;
    const wing = (turn: number) => `${round(tip.point.x - size * Math.cos(angle + turn))} ${round(tip.point.y - size * Math.sin(angle + turn))}`;
    setAttr(this.path, "d", points.join(""));
    setAttr(this.head, "d", `M${round(tip.point.x)} ${round(tip.point.y)}L${wing(0.42)}L${wing(-0.42)}Z`);
    setOpacity(this.path, frame.opacity);
    setOpacity(this.head, frame.opacity);
  }
}

export class RowView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly rest: SVGTextElement;
  private readonly verdict: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private restText = "";
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: RowBox,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-range-row", "data-id": id, transform: translate(box.rect.x, box.rect.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-chart-bar-mark", x1: 1.5, x2: 1.5, y1: 0, y2: box.rect.height }, this.root), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-range-row-label", RANGE_TEXT.row, env.measure));
    this.rest = make(doc, "text", { class: "rv-range-row-rest" }, this.root);
    this.mark = markSlot(doc, this.root, false);
    this.verdict = statusSlot(doc, this.root, false);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    const { x, y } = this.box.rect;
    return [this.verdict.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key)), x, y), this.mark.cover(GLYPH_HALF.mark, x, y), this.badge.cover(x, y)].filter((cover): cover is Cover => cover !== null);
  }

  draw(frame: RowFrame | undefined, f: ObjectFrame | undefined, rest: string): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || !frame || opacity <= 0) return;
    const h = this.box.rect.height;
    const w = this.box.rect.width;
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-chart-bar-mark", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : share);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: BOX.pad / 2, y: (h - RANGE_TEXT.row.line) / 2, anchor: "start", width: 1e5, line: RANGE_TEXT.row.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
    });
    if (this.restText !== rest) {
      this.restText = rest;
      this.rest.textContent = rest;
    }
    setAttr(this.rest, "x", BOX.pad / 2 + Math.max(...pair(f.label).map(([value]) => this.env.measure.width(value ?? "", RANGE_TEXT.row))));
    setAttr(this.rest, "y", h / 2 + baselineOffset(RANGE_TEXT.rowRest.size));
    const glyphs = pair(frame.verdict).map(([holding, share]) => [holding === null ? "idle" : holding === "holds" ? "ok" : "error", share] as const);
    const from = glyphs[0];
    const to = glyphs[1];
    const tw: Tween<Status> = { from: (from?.[0] ?? "idle") as Status, to: (to?.[0] ?? "idle") as Status, p: frame.verdict.from === frame.verdict.to ? 1 : frame.verdict.p };
    this.verdict.draw(tw, { x: w - BOX.rowGlyph / 2 - 3, y: h / 2, scale: 1 }, 0);
    this.mark.draw(f.mark, { x: 0, y: h, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: w, y: 0, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, BOX.rowRadius + grow) }));
  }
}

export class GhostView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly word: TextBlock;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: Rect,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-range-ghost", "data-id": id, transform: translate(box.x, box.y) }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    make(doc, "path", { class: "rv-range-ghost-box", d: rectPath(0, 0, box.width, box.height, BOX.ghostRadius) }, this.root);
    this.word = new TextBlock(doc, this.root, "rv-range-ghost-word", RANGE_TEXT.ghostWord, env.measure);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-range-ghost-label", RANGE_TEXT.ghost, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-range-ghost-label", RANGE_TEXT.ghost, env.measure));
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const w = this.box.width;
    const h = this.box.height;
    const top = BOX.pad / 2;
    const mid = w / 2;
    this.word.set("otherwise", { x: mid, y: top + (BOX.ghostLine - RANGE_TEXT.ghostWord.line) / 2, anchor: "middle", width: 1e5, line: RANGE_TEXT.ghostWord.line });
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: mid, y: top + BOX.ghostLine + (BOX.ghostLine - RANGE_TEXT.ghost.line) / 2, anchor: "middle", width: 1e5, line: RANGE_TEXT.ghost.line });
      block.opacity(value === null ? 0 : share);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: mid, y: top + 2 * BOX.ghostLine + (BOX.ghostLine - RANGE_TEXT.ghost.line) / 2, anchor: "middle", width: 1e5, line: RANGE_TEXT.ghost.line });
      block.opacity(value === null ? 0 : share);
    });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(-grow, -grow, w + 2 * grow, h + 2 * grow, BOX.ghostRadius + grow) }));
  }
}

export function drawAxes(doc: Document, parent: Element, model: RangeModel, plot: PlotBox): void {
  const group = make(doc, "g", { class: "rv-range-axes" }, parent);
  const area = plot.area;
  const base = baselineOf(plot);
  make(doc, "line", { class: "rv-chart-axis", x1: area.x, x2: area.x, y1: area.y, y2: base }, group);
  make(doc, "line", { class: "rv-chart-baseline", x1: area.x, x2: area.x + area.width, y1: base, y2: base }, group);
  const text = (cls: string, x: number, centre: number, value: string, anchor: "start" | "middle" | "end", size: number) => {
    const element = make(doc, "text", { class: cls, x, y: centre + baselineOffset(size), "text-anchor": anchor }, group);
    element.textContent = value;
  };
  const tickSize = RANGE_TEXT.tick.size;
  for (const entry of plot.valueTicks) {
    make(doc, "line", { class: "rv-chart-axis", x1: area.x - 4, x2: area.x, y1: entry.y, y2: entry.y }, group);
    text("rv-range-tick rv-mono", area.x - BOX.tickGap, entry.y, entry.text, "end", tickSize);
  }
  for (const entry of plot.xTicks) {
    make(doc, "line", { class: "rv-chart-axis", x1: entry.x, x2: entry.x, y1: base, y2: base + BOX.tickMark }, group);
    text("rv-range-tick rv-mono", entry.anchor, base + BOX.line / 2 + BOX.tickMark / 2, entry.text, "start", tickSize);
  }
  text("rv-range-label", plot.axisLabel.x, plot.axisLabel.y + BOX.line / 2, model.plot.axis.label, "start", RANGE_TEXT.body.size);
  text("rv-range-label", plot.quantity.x, plot.quantity.y + BOX.line / 2, model.plot.quantity.label, "start", RANGE_TEXT.body.size);
  const sides = plot.sides;
  const words = model.plot.sides;
  if (!sides || !words) return;
  const centre = sides.below.y + BOX.line / 2;
  const swatch = (x: number, fill: Fill) => make(doc, "rect", { class: look(fill), x, y: centre - BOX.swatch / 2, width: BOX.swatch, height: BOX.swatch, rx: 2 }, group);
  const triangle = (x: number, left: boolean) => {
    const d = left ? `M${round(x + 8)} ${round(centre - 5)}L${round(x)} ${round(centre)}L${round(x + 8)} ${round(centre + 5)}Z` : `M${round(x)} ${round(centre - 5)}L${round(x + 8)} ${round(centre)}L${round(x)} ${round(centre + 5)}Z`;
    make(doc, "path", { class: "rv-range-side-arrow", d }, group);
  };
  const lead = BOX.swatch + 5 + 8 + 5;
  swatch(sides.below.x, "dark");
  triangle(sides.below.x + BOX.swatch + 5, true);
  text("rv-range-words", sides.below.x + lead, centre, words.below, "start", RANGE_TEXT.words.size);
  const right = sides.above.x + sides.above.width;
  swatch(right - BOX.swatch, "light");
  triangle(right - BOX.swatch - 5 - 8, false);
  text("rv-range-words", right - lead, centre, words.above, "end", RANGE_TEXT.words.size);
}
