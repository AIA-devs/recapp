import type { Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { Mark, Status } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import type { GlyphSlot} from "../../render/facts.js";
import { dimOpacity, GLYPH_HALF, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import type { Geometry, Ghost, PillLook, Struck, SumFrame, ValueFrame } from "./frame.js";
import { BOX, CHART_TEXT, valuePos, type Places, type PlotBox } from "./layout.js";
import type { Look } from "./model.js";
import type { Axis } from "./numbers.js";
import { Fading, markClass, markSlot, midInk, Pill, pointPath, statusSlot, StruckRow, tweenWidth } from "./parts.js";

export type ValueMode = "bar" | "segment" | "point";

export interface Placement {
  plot: PlotBox;
  axis: Axis;
  centre: number;
  thick: number;
}

export function geometryRect(place: Placement, geometry: Geometry, mode: ValueMode): Rect {
  const a = valuePos(place.plot, place.axis, geometry.start);
  const b = valuePos(place.plot, place.axis, geometry.end);
  if (mode === "point") {
    const half = BOX.pointSize / 2 + 1;
    return { x: place.centre - half, y: b - half, width: 2 * half, height: 2 * half };
  }
  if (place.plot.horizontal) return { x: Math.min(a, b), y: place.centre - place.thick / 2, width: Math.abs(b - a), height: place.thick };
  return { x: place.centre - place.thick / 2, y: Math.min(a, b), width: place.thick, height: Math.abs(b - a) };
}

export function pointAt(place: Placement, at: number): { x: number; y: number } {
  return { x: place.centre, y: valuePos(place.plot, place.axis, at) };
}

interface Shape {
  fill: SVGPathElement;
  hatch: SVGPathElement | null;
  halos: SVGPathElement[];
  outlines: { el: SVGPathElement; mark: Mark | null | undefined }[];
}

function shape(doc: Document, parent: Element, look: Look, hatch: string | null): Shape {
  const fill = make(doc, "path", { class: `rv-chart-look-${look}` }, parent);
  const hatchPath = hatch === null ? null : make(doc, "path", { fill: hatch }, parent);
  const halos = [0, 1].map(() => make(doc, "path", { class: "rv-chart-halo" }, parent));
  const outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-chart-outline" }, parent), mark: undefined as Mark | null | undefined }));
  return { fill, hatch: hatchPath, halos, outlines };
}

function drawShape(target: Shape, d: string | null, opacity: number, mark: Tween<Mark | null>, error: number): void {
  setAttr(target.fill, "d", d);
  setOpacity(target.fill, d === null ? 0 : opacity);
  if (target.hatch) {
    setAttr(target.hatch, "d", d);
    setOpacity(target.hatch, d === null ? 0 : opacity * error);
  }
  pair(mark).forEach(([value, share], i) => {
    const outline = target.outlines[i];
    const halo = target.halos[i];
    if (!outline || !halo) return;
    if (outline.mark !== value) {
      outline.mark = value;
      setAttr(outline.el, "class", markClass("rv-chart-outline", value));
    }
    setAttr(outline.el, "d", d);
    setAttr(halo, "d", value === null ? null : d);
    setOpacity(outline.el, d === null ? 0 : share * opacity);
    setOpacity(halo, d === null || value === null ? 0 : share * opacity);
  });
}

function larger(old: number, end: number): boolean {
  return Math.abs(old) > Math.abs(end) && Math.sign(old) * Math.sign(end) >= 0;
}

export function heldEnd(end: number, ghosts: readonly Ghost[]): number {
  let held = end;
  for (const ghost of ghosts) {
    if (!larger(ghost.at, end)) continue;
    const to = end + (ghost.at - end) * (ghost.leaving ? ghost.opacity : 1);
    if (Math.abs(to) > Math.abs(held)) held = to;
  }
  return held;
}

class GhostView {
  private readonly fill: SVGPathElement;
  private readonly halo: SVGLineElement;
  private readonly line: SVGLineElement;
  private readonly point: SVGPathElement;
  private readonly segments: SVGLineElement[];

  constructor(doc: Document, under: Element, over: Element) {
    this.fill = make(doc, "path", { class: "rv-chart-ghost-fill" }, under);
    this.segments = [0, 1].map(() => make(doc, "line", { class: "rv-chart-ghost-segment" }, under));
    this.point = make(doc, "path", { class: "rv-chart-ghost-point" }, under);
    this.halo = make(doc, "line", { class: "rv-chart-ghost-halo" }, over);
    this.line = make(doc, "line", { class: "rv-chart-ghost" }, over);
  }

  hide(): void {
    for (const el of [this.fill, this.halo, this.line, this.point, ...this.segments]) setOpacity(el, 0);
  }

  bar(place: Placement, ghost: Ghost, end: number | null): void {
    const at = valuePos(place.plot, place.axis, ghost.at);
    const half = place.thick / 2 + 3;
    const across = place.plot.horizontal ? { x1: at, x2: at, y1: place.centre - half, y2: place.centre + half } : { x1: place.centre - half, x2: place.centre + half, y1: at, y2: at };
    for (const el of [this.halo, this.line]) {
      setAttr(el, "x1", across.x1);
      setAttr(el, "x2", across.x2);
      setAttr(el, "y1", across.y1);
      setAttr(el, "y2", across.y2);
      setOpacity(el, ghost.opacity);
    }
    const current = end ?? 0;
    const grown = larger(ghost.at, current);
    if (grown) setAttr(this.fill, "d", rectPathOf(geometryRect(place, { start: current, end: ghost.at }, "bar")));
    setOpacity(this.fill, grown ? ghost.opacity : 0);
    setOpacity(this.point, 0);
    for (const segment of this.segments) setOpacity(segment, 0);
  }

  pointGhost(place: Placement, ghost: Ghost, look: Look, neighbour: (category: string) => Placement | undefined): void {
    const p = pointAt(place, ghost.at);
    setAttr(this.point, "d", pointPath(look, p.x, p.y, BOX.pointSize));
    setOpacity(this.point, ghost.opacity);
    this.segments.forEach((segment, i) => {
      const other = ghost.neighbours[i];
      const at = other ? neighbour(other.category) : undefined;
      if (!other || !at) {
        setOpacity(segment, 0);
        return;
      }
      const q = pointAt(at, other.at);
      setAttr(segment, "x1", p.x);
      setAttr(segment, "y1", p.y);
      setAttr(segment, "x2", q.x);
      setAttr(segment, "y2", q.y);
      setOpacity(segment, ghost.opacity);
    });
    for (const el of [this.fill, this.halo, this.line]) setOpacity(el, 0);
  }
}

function rectPathOf(rect: Rect): string {
  return `M${round(rect.x)} ${round(rect.y)}H${round(rect.x + rect.width)}V${round(rect.y + rect.height)}H${round(rect.x)}Z`;
}

export interface ValueDraw {
  frame: ValueFrame | undefined;
  object: ObjectFrame | undefined;
  pill: { look: Tween<PillLook | null>; opacity: number } | null;
  neighbour: (category: string) => Placement | undefined;
  busyPhase: number;
}

export class ValueView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly ghosts: GhostView[] = [];
  private readonly main: Shape;
  private readonly then: Shape;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly label: SVGGElement;
  private readonly struck: StruckRow;
  private readonly text: Fading;
  private readonly thenText: Fading;
  private readonly pill: Pill | null;
  private shown = 0;
  rowRect: Rect | null = null;

  constructor(
    private readonly doc: Document,
    layers: { under: Element; body: Element; over: Element; labels: Element },
    readonly id: string,
    readonly mode: ValueMode,
    readonly place: Placement,
    readonly look: Look,
    readonly places: Places,
    hasPill: boolean,
    private readonly env: ViewEnv,
    hatch: string,
  ) {
    this.root = make(doc, "g", { class: "rv-chart-value-entry", "data-id": id }, layers.body);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.under = make(doc, "g", {}, layers.under);
    this.over = make(doc, "g", {}, layers.over);
    this.then = shape(doc, this.root, look, mode === "point" ? null : hatch);
    this.main = shape(doc, this.root, look, mode === "point" ? null : hatch);
    this.glyphs = make(doc, "g", {}, layers.labels);
    this.mark = markSlot(doc, this.glyphs, true);
    this.status = statusSlot(doc, this.glyphs, true);
    this.label = make(doc, "g", {}, layers.labels);
    this.struck = new StruckRow(doc, this.label, "rv-chart-value rv-chart-struck rv-mono", CHART_TEXT.value, env.measure);
    this.text = new Fading(doc, this.label, "rv-chart-value rv-mono", CHART_TEXT.value, env.measure);
    this.thenText = new Fading(doc, this.label, "rv-chart-value rv-mono", CHART_TEXT.value, env.measure);
    this.pill = hasPill ? new Pill(doc, this.label, env.measure, false) : null;
  }

  private readonly under: SVGGElement;
  private readonly over: SVGGElement;
  private readonly glyphs: SVGGElement;

  private ghost(i: number): GhostView {
    while (this.ghosts.length <= i) this.ghosts.push(new GhostView(this.doc, this.under, this.over));
    return this.ghosts[i] as GhostView;
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  private pathOf(geometry: Geometry | null): string | null {
    if (geometry === null) return null;
    if (this.mode === "point") {
      const p = pointAt(this.place, geometry.end);
      return pointPath(this.look, p.x, p.y, BOX.pointSize);
    }
    const rect = geometryRect(this.place, geometry, "bar");
    if (rect.width <= 0.01 && rect.height <= 0.01) return null;
    return rectPathOf(rect);
  }

  draw(input: ValueDraw): void {
    const f = input.object;
    const v = input.frame;
    const dim = f ? dimOpacity({ visible: 1, dim: f.dim }) : 1;
    const any = v !== undefined && (v.now !== null || v.then !== null || v.ghosts.length > 0 || v.struck.length > 0);
    this.shown = f && v && v.now !== null ? dim : 0;
    for (const el of [this.root, this.under, this.over, this.label, this.glyphs]) setOpacity(el, any ? dim : 0);
    if (!f || !v || !any) {
      this.rowRect = null;
      return;
    }
    const error = weight(f.status, "error");
    drawShape(this.main, this.pathOf(v.now), v.nowOpacity, v.mark, error);
    drawShape(this.then, this.pathOf(v.then), v.thenOpacity, v.mark, error);
    v.ghosts.forEach((ghost, i) => {
      if (this.mode === "point") this.ghost(i).pointGhost(this.place, ghost, this.look, input.neighbour);
      else this.ghost(i).bar(this.place, ghost, v.now?.end ?? null);
    });
    for (let i = v.ghosts.length; i < this.ghosts.length; i++) this.ghost(i).hide();
    const geometry = v.now ?? v.then;
    setOpacity(this.glyphs, geometry ? dim * (this.mode === "point" ? (v.now ? v.nowOpacity : v.thenOpacity) : f.visible) : 0);
    if (!geometry) {
      setOpacity(this.label, 0);
      this.rowRect = null;
      return;
    }
    if (this.mode === "segment") this.drawSegmentGlyphs(v, f, input.busyPhase);
    else if (this.mode === "point") this.drawPointRow(v, f, input.busyPhase);
    else this.drawBarRow(v, f, input);
    const now = v.now;
    if (now) {
      const rect = geometryRect(this.place, now, this.mode === "point" ? "point" : "bar");
      this.rings.draw(f.pulses, (grow) => ({ d: rectPath(rect.x - grow, rect.y - grow, rect.width + 2 * grow, rect.height + 2 * grow, (this.mode === "point" ? rect.width / 2 : 2) + grow) }));
    } else this.rings.draw([], () => ({ d: "" }));
  }

  private drawSegmentGlyphs(v: ValueFrame, f: ObjectFrame, busyPhase: number): void {
    setOpacity(this.label, 0);
    this.rowRect = null;
    const now = v.now;
    if (!now) return;
    const rect = geometryRect(this.place, now, "bar");
    const count = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const horizontal = this.place.plot.horizontal;
    let at = -((count - 1) * BOX.glyph) / 2;
    const spot = () => {
      const offset = at;
      at += BOX.glyph;
      return horizontal ? { x: cx + offset, y: cy } : { x: cx + offset, y: cy };
    };
    if (this.places.status) this.status.draw(f.status, { ...spot(), scale: 1 }, busyPhase);
    if (this.places.mark) this.mark.draw(v.mark, { ...spot(), scale: 1 }, 0);
  }

  private drawPointRow(v: ValueFrame, f: ObjectFrame, busyPhase: number): void {
    const now = v.now ?? v.then;
    if (!now) return;
    const p = pointAt(this.place, now.end);
    let top = p.y - BOX.pointSize / 2 - 3;
    const count = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0);
    if (count > 0) {
      const y = top - BOX.glyph / 2;
      let x = p.x - ((count - 1) * BOX.glyph) / 2;
      if (this.places.status) {
        this.status.draw(f.status, { x, y, scale: 1 }, busyPhase);
        x += BOX.glyph;
      }
      if (this.places.mark) this.mark.draw(v.mark, { x, y, scale: 1 }, 0);
      top -= BOX.glyph;
    }
    const y = top - CHART_TEXT.value.line / 2;
    const off = weight(f.status, "off");
    const offset = this.struck.width(v.struck, BOX.gap);
    const textWidth = this.measureTween(v.text);
    const total = offset + textWidth;
    const x0 = p.x - total / 2;
    this.struck.draw(v.struck, x0, y, "start");
    this.text.draw(v.text, x0 + offset, y, "start", v.textOpacity, midInk(off));
    this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
    this.rowRect = { x: x0, y: y - CHART_TEXT.value.line / 2, width: total, height: CHART_TEXT.value.line };
  }

  private measureTween(tw: Tween<string | null>): number {
    return tweenWidth(tw, (text) => (text === null ? 0 : this.env.measure.width(text, CHART_TEXT.value)));
  }

  private rowOf(geometry: Geometry, text: Tween<string | null>, struck: readonly Struck[], pill: ValueDraw["pill"]): Row {
    const horizontal = this.place.plot.horizontal;
    const end = valuePos(this.place.plot, this.place.axis, geometry.end);
    const negative = geometry.end < geometry.start;
    const statusWidth = this.places.status ? BOX.glyph : 0;
    const glyphWidth = statusWidth + (this.places.mark ? BOX.glyph : 0);
    const offset = this.struck.width(struck, BOX.gap);
    const textWidth = this.measureTween(text);
    const pillWidth = pill && this.pill ? this.pill.width(pill.look, this.env.measure) : 0;
    const total = glyphWidth + offset + textWidth + (pillWidth > 0 ? BOX.gap + pillWidth : 0);
    const y = horizontal ? this.place.centre : end + (negative ? 1 : -1) * (4 + BOX.rowHeight / 2);
    const height = Math.max(CHART_TEXT.value.line, glyphWidth > 0 ? BOX.glyph : 0, pillWidth > 0 ? BOX.pillHeight : 0);
    if (horizontal && negative) {
      const right = end - BOX.gap;
      const textX = right - glyphWidth - textWidth;
      return { statusX: right - BOX.glyph / 2, markX: right - statusWidth - BOX.glyph / 2, struckX: textX - offset, textX, pillX: textX - offset - (pillWidth > 0 ? BOX.gap + pillWidth : 0), y, rect: { x: right - total, y: y - height / 2, width: total, height } };
    }
    const start = horizontal ? end + BOX.gap : this.place.centre - total / 2;
    const textX = start + glyphWidth + offset;
    return { statusX: start + BOX.glyph / 2, markX: start + statusWidth + BOX.glyph / 2, struckX: start + glyphWidth, textX, pillX: textX + textWidth + BOX.gap, y, rect: { x: start, y: y - height / 2, width: total, height } };
  }

  private held(geometry: Geometry, v: ValueFrame): Geometry {
    return this.mode === "bar" ? { ...geometry, end: heldEnd(geometry.end, v.ghosts) } : geometry;
  }

  labelRect(v: ValueFrame, pill: ValueDraw["pill"]): Rect | null {
    const now = v.now;
    if (!now) return null;
    if (this.mode === "segment") return null;
    if (this.mode === "point") {
      const p = pointAt(this.place, now.end);
      const glyphs = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0);
      const above = (glyphs > 0 ? BOX.glyph : 0) + (v.textOpacity > 0 ? CHART_TEXT.value.line : 0);
      if (above <= 0) return null;
      const width = Math.max(glyphs * BOX.glyph, v.textOpacity > 0 ? this.struck.width(v.struck, BOX.gap) + this.measureTween(v.text) : 0);
      return { x: p.x - width / 2, y: p.y - BOX.pointSize / 2 - 3 - above, width, height: above };
    }
    return this.rowOf(this.held(now, v), v.text, v.struck, pill).rect;
  }

  private drawBarRow(v: ValueFrame, f: ObjectFrame, input: ValueDraw): void {
    const ink = midInk(weight(f.status, "off"));
    const now = v.now ? this.held(v.now, v) : null;
    if (now) {
      const row = this.rowOf(now, v.text, v.struck, input.pill);
      if (this.places.status) this.status.draw(f.status, { x: row.statusX, y: row.y, scale: 1 }, input.busyPhase);
      if (this.places.mark) this.mark.draw(v.mark, { x: row.markX, y: row.y, scale: 1 }, 0);
      this.struck.draw(v.struck, row.struckX, row.y, "start");
      const own = (text: string | null) => this.rowOf(now, { from: text, to: text, p: 1 }, v.struck, input.pill).textX;
      const xs: [number, number] = this.place.plot.horizontal ? [row.textX, row.textX] : [own(v.text.from), own(v.text.to)];
      this.text.draw(v.text, xs, row.y, "start", v.then ? v.nowOpacity : v.textOpacity, ink);
      if (this.pill && input.pill) this.pill.draw(input.pill.look, row.pillX, row.y, "start", input.pill.opacity);
      this.rowRect = row.rect;
    } else {
      this.struck.draw([], 0, 0, "start");
      this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
      if (this.pill) this.pill.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
      this.rowRect = null;
    }
    const then = v.then;
    if (then) {
      const old = { from: v.text.from, to: v.text.from, p: 1 };
      const row = this.rowOf(then, old, [], null);
      this.thenText.draw(old, row.textX, row.y, "start", v.thenOpacity, ink);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}

interface Row {
  statusX: number;
  markX: number;
  struckX: number;
  textX: number;
  pillX: number;
  y: number;
  rect: Rect;
}

export class SumView {
  readonly root: SVGGElement;
  private readonly struck: StruckRow;
  private readonly text: Fading;
  private readonly thenText: Fading;
  private readonly ghosts: GhostView[] = [];
  private readonly under: SVGGElement;
  private readonly over: SVGGElement;
  rowRect: Rect | null = null;

  constructor(
    private readonly doc: Document,
    layers: { under: Element; over: Element; labels: Element },
    readonly category: string,
    readonly place: Placement,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-chart-sum" }, layers.labels);
    this.under = make(doc, "g", {}, layers.under);
    this.over = make(doc, "g", {}, layers.over);
    this.struck = new StruckRow(doc, this.root, "rv-chart-value rv-chart-struck rv-mono", CHART_TEXT.value, env.measure);
    this.text = new Fading(doc, this.root, "rv-chart-value rv-mono", CHART_TEXT.value, env.measure);
    this.thenText = new Fading(doc, this.root, "rv-chart-value rv-mono", CHART_TEXT.value, env.measure);
  }

  private width(tw: Tween<string | null>): number {
    return tweenWidth(tw, (text) => (text === null ? 0 : this.env.measure.width(text, CHART_TEXT.value)));
  }

  private spot(end: number, total: number): { x: number; y: number } {
    const at = valuePos(this.place.plot, this.place.axis, end);
    if (this.place.plot.horizontal) return { x: at + BOX.gap, y: this.place.centre };
    return { x: this.place.centre - total / 2, y: at - 4 - BOX.rowHeight / 2 };
  }

  draw(sum: SumFrame | undefined): void {
    const dim = sum ? dimOpacity({ visible: 1, dim: sum.dim }) : 1;
    for (const el of [this.root, this.under, this.over]) setOpacity(el, sum ? dim : 0);
    if (!sum) return;
    sum.ghosts.forEach((ghost, i) => {
      while (this.ghosts.length <= i) this.ghosts.push(new GhostView(this.doc, this.under, this.over));
      (this.ghosts[i] as GhostView).bar(this.place, ghost, sum.end);
    });
    for (let i = sum.ghosts.length; i < this.ghosts.length; i++) (this.ghosts[i] as GhostView).hide();
    if (sum.end === null) {
      this.struck.draw([], 0, 0, "start");
      this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
      this.rowRect = null;
    } else {
      const offset = this.struck.width(sum.struck, BOX.gap);
      const width = this.width(sum.text);
      const end = heldEnd(sum.end, sum.ghosts);
      const at = this.spot(end, offset + width);
      const own = (text: string | null) => this.spot(end, offset + this.width({ from: text, to: text, p: 1 })).x + offset;
      this.struck.draw(sum.struck, at.x, at.y, "start");
      this.text.draw(sum.text, [own(sum.text.from), own(sum.text.to)], at.y, "start", sum.opacity);
      this.rowRect = { x: at.x, y: at.y - CHART_TEXT.value.line / 2, width: offset + width, height: CHART_TEXT.value.line };
    }
    const then = sum.then;
    if (then) {
      const tw = { from: then.text, to: then.text, p: 1 };
      const at = this.spot(then.end, this.width(tw));
      this.thenText.draw(tw, at.x, at.y, "start", then.opacity);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}

export class SeriesLineView {
  readonly root: SVGGElement;
  private readonly now: SVGLineElement[];
  private readonly then: SVGLineElement[];

  constructor(
    doc: Document,
    parent: Element,
    readonly series: string,
    readonly look: Look,
    readonly categories: readonly string[],
  ) {
    this.root = make(doc, "g", { class: "rv-chart-series-line" }, parent);
    const count = Math.max(0, categories.length - 1);
    this.then = Array.from({ length: count }, () => make(doc, "line", { class: `rv-chart-segment rv-chart-stroke-${look}` }, this.root));
    this.now = Array.from({ length: count }, () => make(doc, "line", { class: `rv-chart-segment rv-chart-stroke-${look}` }, this.root));
  }

  draw(frames: readonly (ValueFrame | undefined)[], places: readonly (Placement | undefined)[], dims: readonly number[]): void {
    const put = (line: SVGLineElement, p: { x: number; y: number }, q: { x: number; y: number }, opacity: number) => {
      setAttr(line, "x1", p.x);
      setAttr(line, "y1", p.y);
      setAttr(line, "x2", q.x);
      setAttr(line, "y2", q.y);
      setOpacity(line, opacity);
    };
    for (let i = 0; i < this.now.length; i++) {
      const a = frames[i];
      const b = frames[i + 1];
      const pa = places[i];
      const pb = places[i + 1];
      const now = this.now[i] as SVGLineElement;
      const then = this.then[i] as SVGLineElement;
      const dim = dimOpacity({ visible: 1, dim: Math.max(dims[i] ?? 0, dims[i + 1] ?? 0) });
      if (!a || !b || !pa || !pb) {
        setOpacity(now, 0);
        setOpacity(then, 0);
        continue;
      }
      if (a.now && b.now) put(now, pointAt(pa, a.now.end), pointAt(pb, b.now.end), Math.min(a.nowOpacity, b.nowOpacity) * dim);
      else setOpacity(now, 0);
      if (a.then || b.then) {
        const ga = a.then ?? a.now;
        const gb = b.then ?? b.now;
        if (ga && gb) put(then, pointAt(pa, ga.end), pointAt(pb, gb.end), Math.min(a.then ? a.thenOpacity : a.nowOpacity, b.then ? b.thenOpacity : b.nowOpacity) * dim);
        else setOpacity(then, 0);
      } else setOpacity(then, 0);
    }
  }
}
