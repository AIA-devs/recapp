import type { Cover, Measure, Outline, Rect, Shape, Spot } from "../core/template.js";
import { TEXT } from "./fonts.js";
import { HUD } from "./hud-layout.js";
import { rectPath } from "./facts.js";
import { make, round, setAttr, setOpacity, translate } from "./svg.js";
import { TextBlock } from "./text.js";

export const SIGN = {
  select: 4,
  focus: 8,
  point: 14,
  pointWidth: 6,
  bracket: 10,
  inset: { select: 4, focus: 0.75, point: 1.5, bracket: 6 },
  lineBracket: 7,
  pointerGap: 5,
  back: { radius: 11, gap: 6 },
  hit: { line: 6, body: 2, back: 13 },
  width: { select: 1.8, hover: 1.6, focus: 2.2, point: 6 },
  dot: { length: 2.2, gap: 2.4 },
  coverGap: 1.5,
} as const;

const REACH = 1e5;

export const SIGN_CSS = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(SIGN.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-inset.rv-sign-select, .rv-root .rv-sign-inset.rv-sign-hover { stroke-width: 1.4; }
.rv-root .rv-sign-inset.rv-sign-bracket { stroke-width: 2.2; }
.rv-root .rv-sign-inset.rv-sign-focus { stroke-width: 1.8; stroke-dasharray: 0.01 3.6; }
.rv-root .rv-sign-halo.rv-sign-inset { stroke: var(--rv-paper); stroke-opacity: 1; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-select, .rv-root .rv-sign-halo.rv-sign-inset.rv-sign-hover { stroke-width: 4.4; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-bracket { stroke-width: 5.2; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-focus { stroke-width: 4.8; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-point { stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-select { stroke-opacity: 0.45; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-hover { stroke-opacity: 0.5; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-focus { stroke-opacity: 0.2; stroke-width: 16; stroke-dasharray: none; }
.rv-root .rv-sign-line.rv-sign-point { stroke-opacity: 0.22; stroke-width: 26; }
.rv-root .rv-band { stroke-linejoin: round; }
.rv-root .rv-sign .rv-band-cut { fill: black; stroke: black; stroke-linejoin: round; }
.rv-root .rv-sign-ends { stroke: var(--rv-accent-line); stroke-width: 2.2; stroke-linecap: round; }
.rv-root .rv-sign-pointer { fill: var(--rv-accent-line) !important; stroke: var(--rv-bg); stroke-width: 1.4; stroke-linejoin: round; }
.rv-root .rv-back-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-back.rv-hot .rv-back-box { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-back-glyph { fill: none; stroke: var(--rv-text); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-marquee { fill: var(--rv-halo); stroke: var(--rv-accent-line); stroke-width: 1.2; stroke-dasharray: 4 3; }
.rv-root .rv-tip-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1; }
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(TEXT.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(TEXT.callout.size)}px; font-weight: ${String(TEXT.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(TEXT.callout.size)}px; font-weight: ${String(TEXT.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`;

const POINTER = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";

export interface SignEntry {
  shapes: readonly Shape[];
  selected: boolean;
  hovered: boolean;
  focused: boolean;
  pointed: boolean;
  opacity: number;
}

export type ToScreen = (p: Spot) => Spot;

export function screenRect(rect: Rect, toScreen: ToScreen): Rect {
  const a = toScreen({ x: rect.x, y: rect.y });
  const b = toScreen({ x: rect.x + rect.width, y: rect.y + rect.height });
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

export function shapeBox(shape: Shape, toScreen: ToScreen): Rect {
  if (shape.form !== "line") return screenRect(shape.rect, toScreen);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (p: Spot) => {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  };
  for (const p of shape.points) add(toScreen(p));
  for (const area of shape.areas) {
    const r = screenRect(area, toScreen);
    add(r);
    add({ x: r.x + r.width, y: r.y + r.height });
  }
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

function grow(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, width: Math.max(0, rect.width + 2 * by), height: Math.max(0, rect.height + 2 * by) };
}

function polyline(points: readonly Spot[]): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${round(p.x)} ${round(p.y)}`).join("");
}

function brackets(r: Rect, arm: number): string {
  const a = Math.min(arm, r.width / 3, r.height / 3);
  const x0 = r.x;
  const y0 = r.y;
  const x1 = r.x + r.width;
  const y1 = r.y + r.height;
  return [
    `M${round(x0)} ${round(y0 + a)}V${round(y0)}H${round(x0 + a)}`,
    `M${round(x1 - a)} ${round(y0)}H${round(x1)}V${round(y0 + a)}`,
    `M${round(x1)} ${round(y1 - a)}V${round(y1)}H${round(x1 - a)}`,
    `M${round(x0 + a)} ${round(y1)}H${round(x0)}V${round(y1 - a)}`,
  ].join("");
}

function endBar(at: Spot, toward: Spot, half: number): string {
  const dx = toward.x - at.x;
  const dy = toward.y - at.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  return `M${round(at.x + nx * half)} ${round(at.y + ny * half)}L${round(at.x - nx * half)} ${round(at.y - ny * half)}`;
}

function midpoint(points: readonly Spot[]): { at: Spot; normal: Spot } {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot((points[i] as Spot).x - (points[i - 1] as Spot).x, (points[i] as Spot).y - (points[i - 1] as Spot).y);
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Spot;
    const b = points[i] as Spot;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (walked + len >= total / 2 && len > 0) {
      const k = (total / 2 - walked) / len;
      return { at: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, normal: { x: -(b.y - a.y) / len, y: (b.x - a.x) / len } };
    }
    walked += len;
  }
  return { at: points[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}

type BandKind = "point" | "focus" | "hover" | "select";

const BANDS: Record<BandKind, { offset: number; width: number; dotted: boolean }> = {
  point: { offset: SIGN.point, width: SIGN.width.point, dotted: false },
  focus: { offset: SIGN.focus, width: SIGN.width.focus, dotted: true },
  hover: { offset: SIGN.select, width: SIGN.width.hover, dotted: false },
  select: { offset: SIGN.select, width: SIGN.width.select, dotted: false },
};

export function bandStrokes(offset: number, width: number, scale: number): { outer: number; inner: number } {
  const s = Math.max(1e-6, scale);
  return { outer: (2 * offset + width) / s, inner: Math.max(0, 2 * offset - width) / s };
}

class Band {
  readonly root: SVGGElement;
  private readonly line: SVGPathElement;
  private readonly cut: SVGPathElement;

  constructor(doc: Document, parent: Element, defs: Element, id: string, kind: BandKind) {
    const mask = make(doc, "mask", { id, maskUnits: "userSpaceOnUse", x: -REACH, y: -REACH, width: 2 * REACH, height: 2 * REACH }, defs);
    make(doc, "rect", { x: -REACH, y: -REACH, width: 2 * REACH, height: 2 * REACH, fill: "white" }, mask);
    this.cut = make(doc, "path", { class: "rv-band-cut" }, mask);
    this.root = make(doc, "g", { mask: `url(#${id})` }, parent);
    this.line = make(doc, "path", { class: `rv-band rv-sign-${kind}` }, this.root);
    setOpacity(this.root, 0);
  }

  draw(on: boolean, kind: BandKind, d: string, scale: number): void {
    setOpacity(this.root, on ? 1 : 0);
    if (!on) return;
    const band = BANDS[kind];
    const widths = bandStrokes(band.offset, band.width, scale);
    setAttr(this.line, "d", d);
    setAttr(this.cut, "d", d);
    const dash = band.dotted ? `${round(SIGN.dot.length / scale)} ${round(SIGN.dot.gap / scale)}` : "none";
    setAttr(this.line, "style", `stroke-width: ${round(widths.outer)}px; stroke-dasharray: ${dash}; stroke-linecap: butt`);
    setAttr(this.cut, "style", `stroke-width: ${round(widths.inner)}px`);
  }
}

interface ShapeView {
  root: SVGGElement;
  point: SVGPathElement;
  focus: SVGPathElement;
  hover: SVGPathElement;
  select: SVGPathElement;
  bracket: SVGPathElement;
  pointer: SVGPathElement;
  halos: Record<"point" | "focus" | "hover" | "select" | "bracket", SVGPathElement>;
  outline: SVGGElement;
  bands: Record<BandKind, Band>;
}

export function outlineScreen(outline: Outline, toScreen: ToScreen): { transform: string; scale: number; box: Rect } {
  const origin = toScreen({ x: outline.x, y: outline.y });
  const unit = toScreen({ x: outline.x + 1, y: outline.y });
  const scale = Math.hypot(unit.x - origin.x, unit.y - origin.y);
  return { transform: `${translate(origin.x, origin.y)} scale(${round(scale)})`, scale, box: screenRect(outline.box, toScreen) };
}

export function coverRect(cover: Cover, toScreen: ToScreen): { rect: Rect; radius: number } {
  const r = screenRect(cover.rect, toScreen);
  const scale = r.width / Math.max(1e-6, cover.rect.width);
  return { rect: grow(r, SIGN.coverGap), radius: cover.radius * scale + SIGN.coverGap };
}

export class SignLayer {
  readonly root: SVGGElement;
  readonly shapesRoot: SVGGElement;
  private readonly views: ShapeView[] = [];
  private readonly backRoot: SVGGElement;
  private readonly id: string;
  private readonly coverMask: SVGMaskElement;
  private readonly coverPaths: SVGPathElement[] = [];

  private readonly defs: SVGDefsElement;

  constructor(
    private readonly doc: Document,
    parent: Element,
    id: string,
  ) {
    this.id = id;
    this.root = make(doc, "g", { class: "rv-signs" }, parent);
    this.defs = make(doc, "defs", {}, this.root);
    this.coverMask = make(doc, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -REACH, y: -REACH, width: 2 * REACH, height: 2 * REACH }, this.defs);
    make(doc, "rect", { x: -REACH, y: -REACH, width: 2 * REACH, height: 2 * REACH, fill: "white" }, this.coverMask);
    this.shapesRoot = make(doc, "g", { class: "rv-sign-shapes" }, this.root);
    this.backRoot = make(doc, "g", { class: "rv-back" }, this.root);
    make(this.doc, "circle", { class: "rv-back-box", r: SIGN.back.radius }, this.backRoot);
    make(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot);
    setOpacity(this.backRoot, 0);
  }

  private view(i: number): ShapeView {
    let view = this.views[i];
    if (!view) {
      const root = make(this.doc, "g", { class: "rv-sign" }, this.shapesRoot);
      const outline = make(this.doc, "g", { class: "rv-sign-outline" }, root);
      const band = (kind: BandKind) => new Band(this.doc, outline, this.defs, `${this.id}-${String(i)}-${kind}`, kind);
      const halos = { point: make(this.doc, "path", {}, root), focus: make(this.doc, "path", {}, root), hover: make(this.doc, "path", {}, root), select: make(this.doc, "path", {}, root), bracket: make(this.doc, "path", {}, root) };
      view = {
        root,
        outline,
        halos,
        bands: { point: band("point"), focus: band("focus"), hover: band("hover"), select: band("select") },
        point: make(this.doc, "path", {}, root),
        focus: make(this.doc, "path", {}, root),
        hover: make(this.doc, "path", {}, root),
        select: make(this.doc, "path", {}, root),
        bracket: make(this.doc, "path", {}, root),
        pointer: make(this.doc, "path", { class: "rv-sign-pointer", d: POINTER }, root),
      };
      this.views[i] = view;
    }
    return view;
  }

  private drawCovers(covers: readonly Cover[], toScreen: ToScreen): void {
    let used = 0;
    for (const cover of covers) {
      if (cover.rect.width <= 0 || cover.rect.height <= 0) continue;
      const { rect, radius } = coverRect(cover, toScreen);
      let path = this.coverPaths[used];
      if (!path) {
        path = make(this.doc, "path", { fill: "black" }, this.coverMask);
        this.coverPaths[used] = path;
      }
      setAttr(path, "d", rectPath(rect.x, rect.y, rect.width, rect.height, radius));
      setAttr(path, "visibility", null);
      used++;
    }
    for (let i = used; i < this.coverPaths.length; i++) setAttr(this.coverPaths[i] as SVGPathElement, "visibility", "hidden");
    setAttr(this.shapesRoot, "mask", used > 0 ? `url(#${this.id}-covers)` : null);
  }

  draw(entries: readonly SignEntry[], toScreen: ToScreen, covers: readonly Cover[] = []): void {
    this.drawCovers(entries.some((entry) => entry.opacity > 0 && (entry.selected || entry.hovered || entry.focused || entry.pointed)) ? covers : [], toScreen);
    let used = 0;
    for (const entry of entries) {
      if (entry.opacity <= 0 || !(entry.selected || entry.hovered || entry.focused || entry.pointed)) continue;
      entry.shapes.forEach((shape, part) => {
        const view = this.view(used++);
        setOpacity(view.root, entry.opacity);
        this.drawShape(view, shape, entry, toScreen, part === 0);
      });
    }
    for (let i = used; i < this.views.length; i++) {
      const view = this.views[i];
      if (view) setOpacity(view.root, 0);
    }
  }

  private drawShape(view: ShapeView, shape: Shape, entry: SignEntry, toScreen: ToScreen, first: boolean): void {
    const show = (el: SVGPathElement, on: boolean, cls: string, d: string) => {
      setOpacity(el, on ? 1 : 0);
      if (!on) return;
      setAttr(el, "class", cls);
      setAttr(el, "d", d);
    };
    const hovered = entry.hovered && !entry.selected;
    for (const halo of Object.values(view.halos)) setOpacity(halo, 0);
    if (shape.form === "line") {
      for (const band of Object.values(view.bands)) band.draw(false, "select", "", 1);
      const points = shape.points.map(toScreen);
      const d = polyline(points);
      show(view.point, entry.pointed, "rv-sign-line rv-sign-point", d);
      show(view.focus, entry.focused, "rv-sign-line rv-sign-focus", d);
      show(view.hover, hovered, "rv-sign-line rv-sign-hover", d);
      show(view.select, entry.selected, "rv-sign-line rv-sign-select", d);
      const a = points[0];
      const b = points[points.length - 1];
      const ends = a && b && points.length > 1 ? `${endBar(a, points[1] as Spot, SIGN.lineBracket)}${endBar(b, points[points.length - 2] as Spot, SIGN.lineBracket)}` : "";
      show(view.bracket, entry.selected && ends !== "", "rv-sign-ends", ends);
      const mid = midpoint(points);
      const tip = { x: mid.at.x + mid.normal.x * 4, y: mid.at.y + mid.normal.y * 4 };
      const angle = (Math.atan2(mid.normal.y, mid.normal.x) * 180) / Math.PI - 45;
      this.pointer(view, entry.pointed && first, tip, angle);
      return;
    }
    const inset = shape.form === "inset";
    const outline = shape.form === "body" && shape.outline ? outlineScreen(shape.outline, toScreen) : null;
    setAttr(view.outline, "transform", outline?.transform ?? null);
    for (const kind of ["point", "focus", "hover", "select"] as const) {
      const on = outline !== null && (kind === "point" ? entry.pointed : kind === "focus" ? entry.focused : kind === "hover" ? hovered : entry.selected);
      view.bands[kind].draw(on, kind, on && shape.form === "body" && shape.outline ? shape.outline.d : "", outline?.scale ?? 1);
    }
    if (outline) {
      for (const el of [view.point, view.focus, view.hover, view.select]) setOpacity(el, 0);
      const box = outline.box;
      show(view.bracket, entry.selected, "rv-sign-bracket", brackets(grow(screenRect(shape.rect, toScreen), SIGN.select), SIGN.bracket));
      const out = SIGN.point + SIGN.pointWidth / 2 + 1;
      this.pointer(view, entry.pointed && first, { x: box.x - out * 0.72, y: box.y - out * 0.72 }, 180);
      return;
    }
    const r = screenRect(shape.rect, toScreen);
    const scale = r.width / Math.max(1e-6, shape.rect.width);
    const radius = shape.form === "body" ? shape.radius * scale : 2;
    const ring = (by: number) => {
      const g = grow(r, by);
      return rectPath(g.x, g.y, g.width, g.height, Math.max(0, radius + by));
    };
    const at = inset ? SIGN.inset : { select: SIGN.select, focus: SIGN.focus, point: SIGN.point };
    const sign = inset ? -scale : 1;
    const kind = inset ? "rv-sign-inset " : "";
    const halo = shape.form === "inset" && shape.halo === true;
    const draw = (name: keyof ShapeView["halos"], on: boolean, cls: string, d: string) => {
      show(view[name], on, `${kind}rv-sign-${cls}`, d);
      show(view.halos[name], on && halo, `rv-sign-halo ${kind}rv-sign-${cls}`, d);
    };
    draw("point", entry.pointed, "point", ring(sign * at.point));
    draw("focus", entry.focused, "focus", ring(sign * at.focus));
    draw("hover", hovered, "hover", ring(sign * at.select));
    draw("select", entry.selected, "select", ring(sign * at.select));
    draw("bracket", entry.selected, "bracket", brackets(grow(r, sign * at.select), inset ? SIGN.inset.bracket : SIGN.bracket));
    const out = inset ? SIGN.pointerGap : SIGN.point + SIGN.pointWidth / 2 + 1;
    const corner = { x: r.x - out * 0.72, y: r.y - out * 0.72 };
    this.pointer(view, entry.pointed && first, corner, 180);
  }

  private pointer(view: ShapeView, on: boolean, tip: Spot, angle: number): void {
    setOpacity(view.pointer, on ? 1 : 0);
    if (on) setAttr(view.pointer, "transform", `${translate(tip.x, tip.y)} rotate(${round(angle)})`);
  }

  drawBack(at: Spot | null, hot: boolean): void {
    setOpacity(this.backRoot, at ? 1 : 0);
    if (!at) return;
    setAttr(this.backRoot, "transform", translate(at.x, at.y));
    setAttr(this.backRoot, "class", hot ? "rv-back rv-hot" : "rv-back");
  }

  static backCentre(anchor: Spot): Spot {
    return { x: anchor.x - SIGN.back.radius - SIGN.back.gap, y: anchor.y };
  }
}

export class Marquee {
  private readonly rect: SVGRectElement;

  constructor(doc: Document, parent: Element) {
    this.rect = make(doc, "rect", { class: "rv-marquee" }, parent);
    setOpacity(this.rect, 0);
  }

  draw(rect: Rect | null): void {
    setOpacity(this.rect, rect ? 1 : 0);
    if (!rect) return;
    setAttr(this.rect, "x", rect.x);
    setAttr(this.rect, "y", rect.y);
    setAttr(this.rect, "width", rect.width);
    setAttr(this.rect, "height", rect.height);
  }
}

export class Tip {
  private readonly root: SVGGElement;
  private readonly leader: SVGLineElement;
  private readonly box: SVGRectElement;
  private readonly title: TextBlock | null;
  private readonly body: TextBlock;
  private key = "";
  private size = { width: 0, height: 0 };

  constructor(doc: Document, parent: Element, measure: Measure, kind: "note" | "point") {
    this.root = make(doc, "g", { class: kind === "note" ? "rv-tip" : "rv-point-tip" }, parent);
    this.leader = make(doc, "line", { class: "rv-point-leader" }, this.root);
    this.box = make(doc, "rect", { class: kind === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root);
    this.title = kind === "note" ? new TextBlock(doc, this.root, "rv-tip-title", { ...TEXT.callout, weight: 600 }, measure) : null;
    this.body = new TextBlock(doc, this.root, kind === "note" ? "rv-tip-text" : "rv-point-text", TEXT.callout, measure);
    setOpacity(this.root, 0);
  }

  private layout(x: number, y: number) {
    return { x: x + HUD.notePadX, y: y + HUD.notePadY, anchor: "start" as const, width: HUD.noteMax + 1, line: TEXT.callout.line };
  }

  measureText(title: string | null, text: string): { width: number; height: number } {
    const key = `${title ?? ""}\u0000${text}`;
    if (key === this.key) return this.size;
    this.title?.set(title, this.layout(0, 0));
    this.body.set(text, this.layout(0, 0));
    const widths = [...(this.title?.lineWidths() ?? []), ...this.body.lineWidths()];
    const lines = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    this.key = key;
    this.size = { width: Math.ceil(Math.max(0, ...widths)) + 2 * HUD.notePadX, height: lines * TEXT.callout.line + 2 * HUD.notePadY };
    return this.size;
  }

  draw(title: string | null, text: string | null, at: Spot | null, leader: readonly [number, number, number, number] | null = null): void {
    setOpacity(this.root, text !== null && at ? 1 : 0);
    if (text === null || !at) return;
    const size = this.measureText(title, text);
    setAttr(this.box, "x", at.x);
    setAttr(this.box, "y", at.y);
    setAttr(this.box, "width", size.width);
    setAttr(this.box, "height", size.height);
    setOpacity(this.leader, leader ? 1 : 0);
    if (leader) {
      setAttr(this.leader, "x1", leader[0]);
      setAttr(this.leader, "y1", leader[1]);
      setAttr(this.leader, "x2", leader[2]);
      setAttr(this.leader, "y2", leader[3]);
    }
    const titleLines = this.title?.lineCount() ?? 0;
    this.title?.set(title, this.layout(at.x, at.y));
    this.body.set(text, { ...this.layout(at.x, at.y), y: at.y + HUD.notePadY + titleLines * TEXT.callout.line });
  }
}
