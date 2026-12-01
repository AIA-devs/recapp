import { motionCurve } from "../../core/curve.js";
import type { Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { Mark, Status } from "../../core/schema.js";
import type { Cover, FontSpec, Rect, ViewEnv } from "../../core/template.js";
import { BADGE, BadgeSlot, dimOpacity, GLYPH_HALF, pair, rectPath, RingSet, weight, type GlyphSlot } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import { Fading, markClass, markSlot, midInk, statusSlot } from "../chart/parts.js";
import { BM_TEXT, BOX, type BracketBox, type CellBox, type DotBox } from "./box.js";
import { lengthOf, type Point } from "./geometry.js";
import type { CounterFrame } from "./frame.js";
import { runText } from "./numbers.js";
import type { BmChip } from "./types.js";

export interface Layers {
  lines: SVGGElement;
  bodies: SVGGElement;
  texts: SVGGElement;
}

const CORNER = 5;

export function truncated(points: readonly Point[], share: number): Point[] {
  if (share >= 1) return [...points];
  const total = lengthOf(points);
  let left = Math.max(0, share) * total;
  const out: Point[] = points.slice(0, 1);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (left >= len) {
      out.push(b);
      left -= len;
      continue;
    }
    if (len > 0) out.push({ x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len });
    break;
  }
  return out;
}

export function pathOf(points: readonly Point[]): string {
  if (points.length < 2) return "";
  let d = `M${round((points[0] as Point).x)} ${round((points[0] as Point).y)}`;
  for (let i = 1; i < points.length; i++) {
    const here = points[i] as Point;
    const next = points[i + 1];
    const before = points[i - 1] as Point;
    if (!next) {
      d += `L${round(here.x)} ${round(here.y)}`;
      continue;
    }
    const inLen = Math.hypot(here.x - before.x, here.y - before.y);
    const outLen = Math.hypot(next.x - here.x, next.y - here.y);
    const r = Math.min(CORNER, inLen / 2, outLen / 2);
    if (r < 0.5) {
      d += `L${round(here.x)} ${round(here.y)}`;
      continue;
    }
    const enter = { x: here.x - ((here.x - before.x) / inLen) * r, y: here.y - ((here.y - before.y) / inLen) * r };
    const leave = { x: here.x + ((next.x - here.x) / outLen) * r, y: here.y + ((next.y - here.y) / outLen) * r };
    d += `L${round(enter.x)} ${round(enter.y)}Q${round(here.x)} ${round(here.y)} ${round(leave.x)} ${round(leave.y)}`;
  }
  return d;
}

export function grown(visible: number): number {
  return motionCurve(visible);
}

function shown(f: ObjectFrame | undefined): number {
  return f ? f.visible * dimOpacity(f) : 0;
}

function present(tw: Tween<string | null>, fallback: string | null): Tween<string | null> {
  return { from: tw.from ?? fallback, to: tw.to ?? fallback, p: tw.p };
}

function labelBlocks(doc: Document, parent: Element, cls: string, font: FontSpec, env: ViewEnv): TextBlock[] {
  return [0, 1].map(() => new TextBlock(doc, parent, cls, font, env.measure));
}

export class BranchView {
  readonly lines: SVGGElement;
  readonly root: SVGGElement;
  private readonly paths = new Map<string, SVGPathElement>();
  private readonly points = new Map<string, readonly Point[]>();
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly status: GlyphSlot<Status>;
  private readonly names: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly badge: BadgeSlot;
  private readonly counters: Fading;
  private readonly rings: RingSet;
  private nameWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    layers: Layers,
    readonly id: string,
    readonly box: CellBox,
    readonly counterBox: Rect | undefined,
    trunk: boolean,
    stretches: ReadonlyMap<string, readonly Point[]>,
    env: ViewEnv,
  ) {
    this.lines = make(doc, "g", { class: "rv-bm-lines", "data-id": id }, layers.lines);
    for (const [commit, points] of stretches) {
      this.paths.set(commit, make(doc, "path", { class: trunk ? "rv-bm-lane rv-bm-trunk" : "rv-bm-lane", d: pathOf(points) }, this.lines));
      this.points.set(commit, points);
    }
    this.root = make(doc, "g", { class: "rv-bm-cell", "data-id": id }, layers.texts);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const r = box.rect;
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-bm-markbar", x1: box.markX, x2: box.markX, y1: r.y + 3, y2: r.y + r.height - 3 }, this.root), mark: undefined }));
    this.names = labelBlocks(doc, this.root, "rv-bm-name", BM_TEXT.name, env);
    this.subs = labelBlocks(doc, this.root, "rv-bm-sub", BM_TEXT.sub, env);
    this.mark = markSlot(doc, this.root, true);
    this.status = statusSlot(doc, this.root, false);
    this.badge = new BadgeSlot(doc, this.root, env);
    this.counters = new Fading(doc, this.root, "rv-bm-counters", BM_TEXT.counters, env.measure);
  }

  nameRect(): Rect {
    return { ...this.box.name, width: Math.max(1, this.nameWidth || this.box.name.width) };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, growth: ReadonlyMap<string, number>, counters: CounterFrame | undefined, whole: boolean): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    const drawn = f !== undefined && f.visible > 0;
    setOpacity(this.lines, drawn ? dimOpacity(f) : 0);
    const dull = f ? weight(f.status, "off") : 0;
    for (const [commit, path] of this.paths) {
      const share = drawn ? (growth.get(commit) ?? 0) : 0;
      setOpacity(path, share <= 0 ? 0 : whole ? share : 1);
      if (share <= 0) continue;
      setAttr(path, "d", pathOf(truncated(this.points.get(commit) ?? [], whole ? 1 : share)));
      setAttr(path, "style", dull > 0 ? `stroke: color-mix(in srgb, var(--rv-mid) ${round(dull * 100)}%, var(--rv-ink))` : null);
    }
    if (!f || opacity <= 0) return;
    const { box } = this;
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-bm-markbar", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : share);
    });
    const removed = weight(f.mark, "removed");
    const faint = Math.min(1, dull + removed);
    pair(f.label).forEach(([value, share], i) => {
      const block = this.names[i];
      if (!block) return;
      block.set(value, { x: box.textX, y: box.name.y, anchor: "start", width: 1e5, line: BM_TEXT.name.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(faint));
      if (i === 1) this.nameWidth = Math.max(0, ...block.lineWidths());
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: box.textX, y: box.sub.y, anchor: "start", width: 1e5, line: BM_TEXT.sub.line });
      block.opacity(value === null ? 0 : share);
    });
    this.mark.draw(f.mark, { x: box.markX, y: box.markY, scale: 0.9 }, 0);
    this.status.draw(f.status, { x: box.statusX, y: box.nameY, scale: 0.85 }, 0);
    this.badge.draw(f.badge, { x: box.textX + BADGE.overhang, y: box.badgeY, scale: 1, align: "start" });
    if (this.counterBox) {
      const tween = counters ? { from: counters.from, to: counters.to, p: counters.p } : { from: null, to: null, p: 1 };
      this.counters.draw(tween, this.counterBox.x, this.counterBox.y + this.counterBox.height / 2, "start", 1);
    }
    const r = box.rect;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

export class CommitView {
  readonly bodies: SVGGElement;
  readonly texts: SVGGElement;
  private readonly merge: SVGPathElement | null;
  private readonly states: { key: Status; root: SVGGElement }[] = [];
  private readonly ringPaths: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly rings: RingSet;
  private readonly markGlyph: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly fallback: string | null;
  private labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    layers: Layers,
    readonly id: string,
    readonly box: DotBox,
    count: number | undefined,
    private readonly mergePoints: readonly Point[] | undefined,
    sha: string | null,
    env: ViewEnv,
  ) {
    this.merge = mergePoints ? make(doc, "path", { class: "rv-bm-lane", d: pathOf(mergePoints) }, layers.lines) : null;
    this.bodies = make(doc, "g", { class: "rv-bm-commit", "data-id": id }, layers.bodies);
    this.texts = make(doc, "g", { class: "rv-bm-commit-text", "data-id": id }, layers.texts);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.bodies));
    this.ringPaths = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-bm-ring", d: this.shape(2) }, this.bodies), mark: undefined }));
    const place = make(doc, "g", { transform: `translate(${round(box.x)} ${round(box.y)})` }, this.bodies);
    for (const key of ["idle", "active", "ok", "error", "off"] as const) this.states.push({ key, root: this.body(doc, key, place) });
    this.markGlyph = markSlot(doc, this.bodies, true);
    this.fallback = count === undefined ? null : runText(count);
    this.labels = labelBlocks(doc, this.texts, "rv-bm-label", BM_TEXT.label, env);
    if (sha !== null && box.sha) {
      const text = make(doc, "text", { class: "rv-bm-sha rv-mono", x: box.x, y: box.sha.y + box.sha.height / 2 + baselineOffset(BM_TEXT.sha.size), "text-anchor": "middle" }, this.texts);
      text.textContent = sha;
    }
  }

  private shape(grow: number): string {
    const { x, y, half } = this.box;
    return rectPath(x - half - grow, y - BOX.dot - grow, 2 * (half + grow), 2 * (BOX.dot + grow), BOX.dot + grow);
  }

  private body(doc: Document, key: Status, parent: Element): SVGGElement {
    const group = make(doc, "g", {}, parent);
    const r = BOX.dot;
    const half = this.box.half;
    const cls = key === "active" ? "rv-bm-dot-accent" : key === "ok" ? "rv-bm-dot-paper" : key === "off" ? "rv-bm-dot-off" : "rv-bm-dot-ink";
    make(doc, "rect", { class: cls, x: -half, y: -r, width: 2 * half, height: 2 * r, rx: r }, group);
    if (this.box.run && (key === "idle" || key === "active" || key === "error")) for (const dx of [-7, 0, 7]) make(doc, "circle", { class: "rv-bm-pip", cx: dx, cy: 0, r: 2 }, group);
    if (key === "ok") make(doc, "path", { class: "rv-bm-glyph-ink", d: "M-3.6 0.2-1 2.8 3.8-2.4" }, group);
    if (key === "error" && !this.box.run) make(doc, "path", { class: "rv-bm-glyph-paper", d: "M-3 -3 3 3M3 -3-3 3" }, group);
    if (key === "off") make(doc, "path", { class: "rv-bm-glyph-mid", d: "M-3.4 3.4 3.4-3.4" }, group);
    return group;
  }

  labelRect(): Rect {
    const w = Math.max(1, this.labelWidth);
    return { x: this.box.x - w / 2, y: this.box.label.y, width: w, height: this.box.label.height };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.markGlyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, merge: number, whole: boolean): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.bodies, opacity);
    setOpacity(this.texts, opacity);
    if (this.merge && this.mergePoints) {
      setOpacity(this.merge, f && merge > 0 ? dimOpacity(f) * (whole ? merge : 1) : 0);
      if (merge > 0) setAttr(this.merge, "d", pathOf(truncated(this.mergePoints, whole ? 1 : merge)));
    }
    if (!f || opacity <= 0) return;
    for (const state of this.states) setOpacity(state.root, weight(f.status, state.key));
    pair(f.mark).forEach(([mark, share], i) => {
      const ring = this.ringPaths[i];
      if (!ring) return;
      if (ring.mark !== mark) {
        ring.mark = mark;
        setAttr(ring.el, "class", markClass("rv-bm-ring", mark));
      }
      setOpacity(ring.el, mark === null ? 0 : share);
    });
    const removed = weight(f.mark, "removed");
    pair(present(f.label, this.fallback)).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.box.x, y: this.box.label.y, anchor: "middle", width: 1e5, line: BM_TEXT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const { x, y, half, run } = this.box;
    this.markGlyph.draw(f.mark, run ? { x: x - half + 1, y: y + 6, scale: 0.6 } : { x: x - 9, y: y + 5.5, scale: 0.6 }, 0);
    this.rings.draw(f.pulses, (grow) => ({ d: this.shape(grow) }));
  }
}

export class ChipView {
  readonly body: SVGGElement;
  readonly text: SVGGElement;
  private readonly boxes: { el: SVGRectElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly markGlyph: GlyphSlot<Mark>;
  private readonly rings: RingSet;
  private readonly textX: number;
  private readonly cls: string;
  private shown = 0;

  constructor(
    doc: Document,
    layers: Layers,
    readonly id: string,
    readonly rect: Rect,
    chip: BmChip,
    env: ViewEnv,
  ) {
    const tone = chip.tone === "strong" ? " rv-bm-strong" : "";
    this.cls = `rv-bm-chip${tone}`;
    this.body = make(doc, "g", { class: "rv-bm-chip-body", "data-id": id }, layers.bodies);
    this.text = make(doc, "g", { class: "rv-bm-chip-text-group", "data-id": id }, layers.texts);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.body));
    this.boxes = [0, 1].map(() => ({ el: make(doc, "rect", { class: this.cls, x: rect.x, y: rect.y, width: rect.width, height: rect.height, rx: rect.height / 2 }, this.body), mark: undefined }));
    if (chip.tone === "unsure") make(doc, "path", { class: "rv-bm-chip-q", d: questionPath(rect.x + BOX.chipPad * 0.8 + 3.5, rect.y + rect.height / 2) }, this.text);
    this.labels = labelBlocks(doc, this.text, `rv-bm-chip-text${tone}`, BM_TEXT.chip, env);
    this.textX = rect.x + BOX.chipPad + (chip.tone === "unsure" ? BOX.chipGlyph : 0);
    this.markGlyph = markSlot(doc, this.text, true);
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.markGlyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.body, opacity);
    setOpacity(this.text, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const box = this.boxes[i];
      if (!box) return;
      if (box.mark !== mark) {
        box.mark = mark;
        setAttr(box.el, "class", markClass(this.cls, mark));
      }
      setOpacity(box.el, share);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.textX, y: this.rect.y + this.rect.height / 2 - BM_TEXT.chip.line / 2, anchor: "start", width: 1e5, line: BM_TEXT.chip.line });
      block.opacity(share);
      block.strike(removed);
    });
    this.markGlyph.draw(f.mark, { x: this.rect.x + 4, y: this.rect.y + this.rect.height, scale: 0.6 }, 0);
    const r = this.rect;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, r.height / 2 + grow) }));
  }
}

function questionPath(cx: number, cy: number): string {
  return `M${round(cx - 2.6)} ${round(cy - 2.6)}C${round(cx - 2.6)} ${round(cy - 6)} ${round(cx + 2.8)} ${round(cy - 6)} ${round(cx + 2.8)} ${round(cy - 2.4)}C${round(cx + 2.8)} ${round(cy)} ${round(cx)} ${round(cy)} ${round(cx)} ${round(cy + 2.4)}M${round(cx)} ${round(cy + 5)}v0.2`;
}

export class BracketView {
  readonly line: SVGGElement;
  readonly text: SVGGElement;
  private readonly paths: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly markGlyph: GlyphSlot<Mark>;
  private readonly rings: RingSet;
  private labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    layers: Layers,
    readonly id: string,
    readonly box: BracketBox,
    env: ViewEnv,
  ) {
    this.line = make(doc, "g", { class: "rv-bm-bracket-line", "data-id": id }, layers.lines);
    this.text = make(doc, "g", { class: "rv-bm-bracket-text", "data-id": id }, layers.texts);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.text));
    const d = `M${round(box.x1)} ${round(box.tickTop)}V${round(box.lineY)}H${round(box.x2)}V${round(box.tickTop)}`;
    this.paths = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-bm-bracket", d }, this.line), mark: undefined }));
    this.labels = labelBlocks(doc, this.text, "rv-bm-bracket-label", BM_TEXT.bracket, env);
    this.markGlyph = markSlot(doc, this.text, true);
  }

  labelRect(): Rect {
    const l = this.box.label;
    const w = Math.max(1, this.labelWidth || l.width);
    return { x: l.x + (l.width - w) / 2, y: l.y, width: w, height: l.height };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.markGlyph.cover(GLYPH_HALF.mark)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.line, opacity);
    setOpacity(this.text, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const path = this.paths[i];
      if (!path) return;
      if (path.mark !== mark) {
        path.mark = mark;
        setAttr(path.el, "class", markClass("rv-bm-bracket", mark));
      }
      setOpacity(path.el, share);
    });
    const removed = weight(f.mark, "removed");
    const { label } = this.box;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: label.x + label.width / 2, y: label.y, anchor: "middle", width: 1e5, line: BM_TEXT.bracket.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const at = this.labelRect();
    this.markGlyph.draw(f.mark, { x: at.x - 9, y: at.y + at.height / 2, scale: 0.8 }, 0);
    const r = { x: this.box.x1, y: this.box.tickTop, width: this.box.x2 - this.box.x1, height: this.box.label.y + this.box.label.height - this.box.tickTop };
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

