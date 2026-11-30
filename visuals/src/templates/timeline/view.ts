import type { CameraRegion } from "../../core/frame.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Outline, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { BADGE, badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, setText } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { TimelineEngine } from "./engine.js";
import type { EventCopy, Fading, NowLine, ObjectFrame, SpanCopy, SpanFrame, TimelineFrame } from "./frame.js";
import { barRange, BOX, computeTimelineLayout, layoutAspect, placeText, spanTextWidth, TL_TEXT, xAt, type Block, type GroupBox, type LaneBox, type TextBox, type TimelineLayout } from "./layout.js";
import type { TimelineModel } from "./model.js";
import { durationText } from "./numbers.js";
import { timelineShapes } from "./select.js";

const EVENT_GLYPH = 0.75;
const BAR_GLYPH = 0.9;
const CAMERA_ROOM = 8;
const OBSTACLE = 3;
const INSET_MIN = 12;
function midInk(amount: number): string | null {
  return amount > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(amount * 100)}%, var(--rv-text))` : null;
}

function markClass(base: string, mark: Mark | null): string {
  return mark ? `${base} rv-m-${mark}` : base;
}

function statusSlot(doc: Document, parent: Element): GlyphSlot<Status> {
  return new GlyphSlot<Status>(doc, parent, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
}

function markSlot(doc: Document, parent: Element): GlyphSlot<Mark> {
  return new GlyphSlot<Mark>(doc, parent, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
}

function diamondPath(cx: number, cy: number, half: number): string {
  return `M${round(cx)} ${round(cy - half)}L${round(cx + half)} ${round(cy)}L${round(cx)} ${round(cy + half)}L${round(cx - half)} ${round(cy)}Z`;
}

function dominant<T>(tw: { from: T; to: T; p: number }): T {
  return tw.p >= 0.5 ? tw.to : tw.from;
}

type Shown = (block: Block) => number;

class Column {
  readonly root: SVGGElement;
  private readonly lines: { el: SVGLineElement; block: Block }[];

  constructor(doc: Document, parent: Element, cls: string, blocks: readonly Block[]) {
    this.root = make(doc, "g", {}, parent);
    this.lines = blocks.map((block) => ({ el: make(doc, "line", { class: cls, y1: block.top, y2: block.bottom }, this.root), block }));
  }

  draw(x: number, shown: Shown): void {
    for (const { el, block } of this.lines) {
      setAttr(el, "x1", x);
      setAttr(el, "x2", x);
      setOpacity(el, shown(block));
    }
  }
}

interface Outlined {
  el: SVGPathElement;
  mark: Mark | null | undefined;
}

function drawOutlines(outlines: readonly Outlined[], f: ObjectFrame, d: string, base: string): void {
  pair(f.mark).forEach(([mark, share], i) => {
    const outline = outlines[i];
    if (!outline) return;
    if (outline.mark !== mark) {
      outline.mark = mark;
      setAttr(outline.el, "class", markClass(base, mark));
    }
    setAttr(outline.el, "d", d);
    setOpacity(outline.el, share);
  });
}

class GroupView {
  readonly back: SVGGElement;
  readonly front: SVGGElement;
  private readonly fill: SVGPathElement;
  private readonly outlines: Outlined[];
  private readonly labels: TextBlock[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly rings: RingSet;
  private titleWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    back: Element,
    front: Element,
    readonly id: string,
    readonly box: GroupBox,
    env: ViewEnv,
  ) {
    const r = box.rect;
    const d = rectPath(r.x, r.y, r.width, r.height, BOX.frameRadius);
    this.back = make(doc, "g", { class: "rv-tl-group", "data-id": id }, back);
    this.fill = make(doc, "path", { class: "rv-group-frame rv-group-fill", d }, this.back);
    this.front = make(doc, "g", { class: "rv-tl-group-front" }, front);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.front));
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-group-frame rv-group-outline", d }, this.front), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.front, "rv-group-label rv-tl-title", TL_TEXT.group, env.measure));
    this.mark = markSlot(doc, this.front);
    this.badge = new BadgeSlot(doc, this.front, env);
  }

  titleRect(width = this.titleWidth): Rect {
    const r = this.box.rect;
    return { x: r.x + BOX.titleX, y: this.box.titleY - TL_TEXT.group.line / 2, width: Math.max(1, width), height: TL_TEXT.group.line };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.back, f ? f.visible : 0);
    setOpacity(this.front, opacity);
    if (!f || opacity <= 0) return;
    const r = this.box.rect;
    setOpacity(this.fill, dimOpacity(f));
    drawOutlines(this.outlines, f, rectPath(r.x, r.y, r.width, r.height, BOX.frameRadius), "rv-group-frame rv-group-outline");
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: r.x + BOX.titleX, y: this.box.titleY - TL_TEXT.group.line / 2, anchor: "start", width: 1e5, line: TL_TEXT.group.line });
      block.opacity(share);
      block.strike(removed);
      if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
    });
    this.mark.draw(f.mark, { x: r.x + BOX.titleX + this.titleWidth + BOX.glyphGap + BOX.glyph / 2, y: this.box.titleY, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width - 18, y: this.box.titleY, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, BOX.frameRadius + grow) }));
  }
}

class LaneView {
  readonly root: SVGGElement;
  private readonly rule: SVGLineElement | null;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  private readonly badge: BadgeSlot;
  private readonly rings: RingSet;
  private readonly measure: ViewEnv["measure"];
  private labelWidth = 0;
  private lineWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: LaneBox,
    private readonly layout: TimelineLayout,
    ruled: boolean,
    env: ViewEnv,
  ) {
    const row = box.row;
    this.rule = ruled ? make(doc, "line", { class: "rv-tl-rule", x1: row.x, x2: row.x + row.width, y1: box.top, y2: box.top }, parent) : null;
    this.root = make(doc, "g", { class: "rv-tl-lane", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const x = layout.markX;
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-tl-markbar", x1: x, x2: x, y1: box.top + 3, y2: box.top + box.height - 3 }, this.root), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tl-lane-label", TL_TEXT.lane, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tl-lane-sub", TL_TEXT.sub, env.measure));
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
    this.measure = env.measure;
  }

  labelRect(): Rect {
    const left = this.layout.labelX;
    const top = this.box.labelY - TL_TEXT.lane.line / 2;
    if (this.layout.portrait) return { x: left, y: top, width: Math.max(1, this.lineWidth), height: TL_TEXT.lane.line };
    return { x: left, y: top, width: Math.max(1, this.labelWidth), height: this.box.subY + TL_TEXT.sub.line / 2 - top };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (this.rule) setOpacity(this.rule, f ? f.visible : 0);
    if (!f || opacity <= 0) return;
    const left = this.layout.labelX;
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-tl-markbar", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : share);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: left, y: this.box.labelY - TL_TEXT.lane.line / 2, anchor: "start", width: 1e5, line: TL_TEXT.lane.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const badge = dominant(f.badge);
    const badgeRoom = badge === null ? 0 : BOX.badgeGap + badgeWidthFor(badge, this.measure);
    const subX = this.layout.portrait ? left + this.labelWidth + badgeRoom + BOX.subGap : left;
    let subWidth = 0;
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: subX, y: this.box.subY - TL_TEXT.sub.line / 2, anchor: "start", width: 1e5, line: TL_TEXT.sub.line });
      block.opacity(share);
      if (i === 1) subWidth = Math.max(0, ...block.lineWidths());
    });
    this.lineWidth = this.labelWidth + badgeRoom + (subWidth > 0 ? BOX.subGap + subWidth : 0);
    this.mark.draw(f.mark, { x: this.layout.markX, y: this.box.labelY, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: left + this.labelWidth + BOX.badgeGap + BADGE.overhang, y: this.box.labelY, scale: 1, align: "start" });
    const r = this.box.row;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

class BarCopy {
  readonly root: SVGGElement;
  private readonly clip: SVGPathElement;
  private readonly fill: SVGPathElement;
  private readonly pending: SVGRectElement[];
  private readonly hatch: SVGPathElement;
  private readonly outlines: Outlined[];
  readonly rings: RingSet;

  constructor(doc: Document, parent: Element, defs: Element, clipId: string, hatch: string) {
    this.root = make(doc, "g", { class: "rv-tl-bar" }, parent);
    const clip = make(doc, "clipPath", { id: clipId }, defs);
    this.clip = make(doc, "path", {}, clip);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-tl-light" }, this.root);
    this.pending = [0, 1].map(() => make(doc, "rect", { class: "rv-tl-faint", "clip-path": `url(#${clipId})` }, this.root));
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", fill: hatch }, this.root);
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-tl-outline" }, this.root), mark: undefined }));
  }

  draw(f: ObjectFrame, rect: Rect, time: Pick<SpanCopy, "start" | "end">, lines: readonly NowLine[], opacity: number): void {
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const d = rectPath(rect.x, rect.y, rect.width, rect.height, rect.height / 2);
    const off = weight(f.status, "off");
    setAttr(this.clip, "d", d);
    setAttr(this.fill, "d", d);
    setOpacity(this.fill, 1 - off);
    this.pending.forEach((el, i) => {
      const line = lines[i];
      const right = rect.x + rect.width;
      if (!line || time.end <= line.time || off >= 1) {
        setOpacity(el, 0);
        return;
      }
      const share = line.time <= time.start ? 0 : (line.time - time.start) / Math.max(1e-12, time.end - time.start);
      const left = rect.x + share * rect.width;
      setAttr(el, "x", left);
      setAttr(el, "y", rect.y - 1);
      setAttr(el, "width", right - left + 1);
      setAttr(el, "height", rect.height + 2);
      setOpacity(el, line.opacity * (1 - off));
    });
    setAttr(this.hatch, "d", d);
    setOpacity(this.hatch, weight(f.status, "error"));
    drawOutlines(this.outlines, f, d, "rv-tl-outline");
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(rect.x - grow, rect.y - grow, rect.width + 2 * grow, rect.height + 2 * grow, rect.height / 2 + grow) }));
  }
}

class SpanTextCopy {
  readonly root: SVGGElement;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly durations: SVGTextElement[] = [];
  private readonly badge: BadgeSlot;

  constructor(
    private readonly doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", {}, parent);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tl-span-label rv-tl-halo", TL_TEXT.span, env.measure));
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
    this.status = statusSlot(doc, this.root);
  }

  covers(): Cover[] {
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame, bar: Rect, durations: readonly Fading[], text: TextBox, layout: TimelineLayout, busyPhase: number, opacity: number): Rect {
    setOpacity(this.root, opacity);
    const measure = this.env.measure;
    const label = dominant(f.label);
    const duration = durations.reduce((best, item) => (item.opacity > best.opacity ? item : best), durations[0] ?? { text: "", opacity: 0 }).text;
    const badge = dominant(f.badge);
    const marked = f.mark.to !== null || (f.mark.from !== null && f.mark.p < 1);
    const width = spanTextWidth({ label, duration, badge, marked }, measure);
    const left = placeText(bar.x + bar.width / 2, width, layout.textLeft, layout.textRight);
    const y = text.y;
    let x = left;
    if (marked) {
      this.mark.draw(f.mark, { x: x + BOX.glyph / 2, y, scale: BAR_GLYPH }, 0);
      x += BOX.glyph + BOX.glyphGap;
    } else this.mark.draw({ from: null, to: null, p: 1 }, { x, y, scale: BAR_GLYPH }, 0);
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x, y: y - TL_TEXT.span.line / 2, anchor: "start", width: 1e5, line: TL_TEXT.span.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(Math.max(off, removed)));
    });
    x += (label === null ? 0 : measure.width(label, TL_TEXT.span)) + BOX.sep;
    while (this.durations.length < durations.length) this.durations.push(make(this.doc, "text", { class: "rv-tl-duration rv-mono rv-tl-halo" }, this.root));
    this.durations.forEach((el, i) => {
      const item = durations[i];
      if (!item) {
        setOpacity(el, 0);
        return;
      }
      setText(el, item.text);
      setAttr(el, "x", x);
      setAttr(el, "y", y + baselineOffset(TL_TEXT.duration.size));
      setOpacity(el, item.opacity);
    });
    x += measure.width(duration, TL_TEXT.duration);
    this.badge.draw(f.badge, { x: x + BOX.badgeGap + BADGE.overhang, y, scale: 1, align: "start" });
    this.status.draw(f.status, { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2, scale: BAR_GLYPH }, busyPhase);
    return { x: left, y: y - TL_TEXT.span.line / 2, width, height: TL_TEXT.span.line };
  }
}

class SpanView {
  private readonly barRoot: SVGGElement;
  private readonly textRoot: SVGGElement;
  private readonly bars: BarCopy[] = [];
  private readonly texts: SpanTextCopy[] = [];
  private shown = 0;

  constructor(
    private readonly doc: Document,
    barLayer: Element,
    textLayer: Element,
    private readonly defs: Element,
    readonly id: string,
    private readonly text: TextBox,
    private readonly lane: LaneBox,
    private readonly layout: TimelineLayout,
    private readonly env: ViewEnv,
    private readonly hatch: string,
  ) {
    this.barRoot = make(doc, "g", { class: "rv-tl-span", "data-id": id }, barLayer);
    this.textRoot = make(doc, "g", { class: lane.group !== null ? "rv-tl-span-text rv-tl-in-group" : "rv-tl-span-text" }, textLayer);
  }

  barRect(copy: Pick<SpanCopy, "start" | "end">): Rect {
    const range = barRange(this.layout, copy.start, copy.end);
    return { x: range.left, y: this.lane.barY - BOX.bar / 2, width: range.right - range.left, height: BOX.bar };
  }

  textRect(copy: Pick<SpanCopy, "start" | "end">, width: number): Rect {
    const bar = this.barRect(copy);
    const left = placeText(bar.x + bar.width / 2, width, this.layout.textLeft, this.layout.textRight);
    return { x: left, y: this.text.y - TL_TEXT.span.line / 2, width, height: TL_TEXT.span.line };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return this.texts.flatMap((text) => text.covers());
  }

  draw(f: ObjectFrame | undefined, frame: SpanFrame | undefined, lines: readonly NowLine[], busyPhase: number): void {
    const opacity = f && frame ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.barRoot, opacity);
    setOpacity(this.textRoot, opacity);
    if (!f || !frame || opacity <= 0) return;
    while (this.bars.length < frame.copies.length) this.bars.push(new BarCopy(this.doc, this.barRoot, this.defs, `${this.env.idPrefix}-tlclip-${this.id}-${String(this.bars.length)}`, this.hatch));
    while (this.texts.length < frame.copies.length) this.texts.push(new SpanTextCopy(this.doc, this.textRoot, this.env));
    this.bars.forEach((bar, i) => {
      const copy = frame.copies[i];
      if (!copy) {
        bar.draw(f, { x: 0, y: 0, width: 0, height: 0 }, { start: 0, end: 0 }, [], 0);
        return;
      }
      bar.draw(f, this.barRect(copy), copy, lines, copy.opacity);
    });
    this.texts.forEach((text, i) => {
      const copy = frame.copies[i];
      if (!copy) {
        setOpacity(text.root, 0);
        return;
      }
      text.draw(f, this.barRect(copy), frame.durations, this.text, this.layout, busyPhase, copy.opacity);
    });
  }
}

class EventView {
  private readonly guides: Column[] = [];
  private readonly guideRoot: SVGGElement;
  private readonly root: SVGGElement;
  private readonly textRoot: SVGGElement;
  private readonly copies: { root: SVGGElement; fill: SVGPathElement; pending: SVGPathElement[]; hatch: SVGPathElement; outlines: Outlined[]; status: GlyphSlot<Status>; mark: GlyphSlot<Mark>; rings: RingSet }[] = [];
  private readonly labels: { root: SVGGElement; blocks: TextBlock[] }[] = [];
  private shown = 0;

  constructor(
    private readonly doc: Document,
    guideLayer: Element,
    private readonly diamondLayer: Element,
    private readonly textLayer: Element,
    readonly id: string,
    private readonly text: TextBox,
    readonly lane: LaneBox | null,
    private readonly layout: TimelineLayout,
    private readonly env: ViewEnv,
    private readonly hatch: string,
  ) {
    this.guideRoot = make(doc, "g", { class: "rv-tl-event-guide" }, guideLayer);
    this.root = make(doc, "g", { class: "rv-tl-event", "data-id": id }, this.diamondLayer);
    this.textRoot = make(doc, "g", { class: lane?.group ? "rv-tl-event-text rv-tl-in-group" : "rv-tl-event-text" }, this.textLayer);
  }

  centreY(): number {
    return this.lane ? this.lane.barY : this.layout.axisY;
  }

  box(time: number): Rect {
    const half = BOX.diamond / 2;
    return { x: xAt(this.layout, time) - half, y: this.centreY() - half, width: BOX.diamond, height: BOX.diamond };
  }

  textRect(time: number, width: number): Rect {
    const left = placeText(xAt(this.layout, time), width, this.layout.textLeft, this.layout.textRight);
    return { x: left, y: this.text.y - TL_TEXT.span.line / 2, width, height: TL_TEXT.span.line };
  }

  outline(time: number): Outline {
    const box = this.box(time);
    const half = BOX.diamond / 2;
    return { d: diamondPath(half, half, half), x: box.x, y: box.y, box };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return this.copies.flatMap((copy) => [copy.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), copy.mark.cover(GLYPH_HALF.mark)]).filter((cover): cover is Cover => cover !== null);
  }

  private copy(i: number) {
    let entry = this.copies[i];
    if (!entry) {
      const root = make(this.doc, "g", {}, this.root);
      const rings = new RingSet(this.doc, make(this.doc, "g", {}, root));
      const fill = make(this.doc, "path", { class: "rv-tl-light" }, root);
      const pending = [0, 1].map(() => make(this.doc, "path", { class: "rv-tl-faint" }, root));
      const hatch = make(this.doc, "path", { class: "rv-hatch-fill", fill: this.hatch }, root);
      const outlines = [0, 1].map(() => ({ el: make(this.doc, "path", { class: "rv-tl-outline" }, root), mark: undefined }));
      entry = { root, fill, pending, hatch, outlines, status: statusSlot(this.doc, root), mark: markSlot(this.doc, root), rings };
      this.copies[i] = entry;
    }
    return entry;
  }

  private label(i: number) {
    let entry = this.labels[i];
    if (!entry) {
      const root = make(this.doc, "g", {}, this.textRoot);
      entry = { root, blocks: [0, 1].map(() => new TextBlock(this.doc, root, "rv-tl-span-label rv-tl-halo", TL_TEXT.span, this.env.measure)) };
      this.labels[i] = entry;
    }
    return entry;
  }

  private drawGuides(copies: readonly EventCopy[], shown: Shown): void {
    if (this.lane !== null) return;
    while (this.guides.length < copies.length) this.guides.push(new Column(this.doc, this.guideRoot, "rv-tl-guide-line", this.layout.blocks));
    this.guides.forEach((guide, i) => {
      const copy = copies[i];
      setOpacity(guide.root, copy?.opacity ?? 0);
      if (copy && copy.opacity > 0) guide.draw(xAt(this.layout, copy.time), shown);
    });
  }

  draw(f: ObjectFrame | undefined, copies: readonly EventCopy[], lines: readonly NowLine[], busyPhase: number, shown: Shown): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    for (const root of [this.guideRoot, this.root, this.textRoot]) setOpacity(root, opacity);
    if (!f || opacity <= 0) return;
    const cy = this.centreY();
    const half = BOX.diamond / 2;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    const width = Math.max(...[f.label.from, f.label.to].map((value) => (value === null ? 0 : this.env.measure.width(value, TL_TEXT.span))));
    const count = Math.max(copies.length, this.copies.length, this.labels.length);
    for (let i = 0; i < count; i++) {
      const copy = copies[i];
      const entry = this.copy(i);
      const label = this.label(i);
      setOpacity(entry.root, copy?.opacity ?? 0);
      setOpacity(label.root, copy?.opacity ?? 0);
      if (!copy || copy.opacity <= 0) continue;
      const cx = xAt(this.layout, copy.time);
      const d = diamondPath(cx, cy, half);
      setAttr(entry.fill, "d", d);
      setOpacity(entry.fill, 1 - off);
      entry.pending.forEach((el, k) => {
        const line = lines[k];
        const pending = line !== undefined && copy.time > line.time;
        setAttr(el, "d", d);
        setOpacity(el, pending && line ? line.opacity * (1 - off) : 0);
      });
      setAttr(entry.hatch, "d", d);
      setOpacity(entry.hatch, weight(f.status, "error"));
      drawOutlines(entry.outlines, f, d, "rv-tl-outline");
      entry.status.draw(f.status, { x: cx - half, y: cy - half, scale: EVENT_GLYPH }, busyPhase);
      entry.mark.draw(f.mark, { x: cx - half, y: cy + half, scale: EVENT_GLYPH }, 0);
      entry.rings.draw(f.pulses, (grow) => ({ d: diamondPath(cx, cy, half + grow * Math.SQRT2) }));
      const left = placeText(cx, width, this.layout.textLeft, this.layout.textRight);
      pair(f.label).forEach(([value, share], k) => {
        const block = label.blocks[k];
        if (!block) return;
        block.set(value, { x: left + width / 2, y: this.text.y - TL_TEXT.span.line / 2, anchor: "middle", width: 1e5, line: TL_TEXT.span.line });
        block.opacity(share);
        block.strike(removed);
        block.fill(midInk(Math.max(off, removed)));
      });
    }
    this.drawGuides(copies, shown);
  }
}

class NowView {
  private readonly items: { root: SVGGElement; column: Column; tab: SVGRectElement; text: SVGTextElement }[] = [];
  private shownTabs: Rect[] = [];

  constructor(
    private readonly doc: Document,
    private readonly parent: Element,
    private readonly layout: TimelineLayout,
    private readonly env: ViewEnv,
  ) {}

  tabRect(time: number, text: string): Rect {
    const layout = this.layout;
    const width = this.env.measure.width(text, TL_TEXT.tab) + 2 * BOX.tabPadX;
    const top = layout.tabBottom - BOX.tabHeight;
    const x = Math.max(layout.frameLeft, Math.min(layout.bounds.width - layout.frameLeft - width, xAt(layout, time) - width / 2));
    return { x, y: top, width, height: BOX.tabHeight };
  }

  tabs(): readonly Rect[] {
    return this.shownTabs;
  }

  draw(lines: readonly NowLine[], shown: Shown): void {
    while (this.items.length < lines.length) {
      const root = make(this.doc, "g", { class: "rv-tl-now" }, this.parent);
      const column = new Column(this.doc, root, "rv-tl-now-line", [{ top: this.layout.tabBottom, bottom: this.layout.axisY, group: null }, ...this.layout.blocks]);
      const tab = make(this.doc, "rect", { class: "rv-tl-tab", rx: 4 }, root);
      const text = make(this.doc, "text", { class: "rv-tl-tab-text rv-mono", "text-anchor": "middle" }, root);
      this.items.push({ root, column, tab, text });
    }
    this.shownTabs = [];
    this.items.forEach((item, i) => {
      const now = lines[i];
      setOpacity(item.root, now?.opacity ?? 0);
      if (!now || now.opacity <= 0) return;
      const x = xAt(this.layout, now.time);
      const rect = this.tabRect(now.time, now.tab);
      this.shownTabs.push(rect);
      item.column.draw(x, shown);
      setAttr(item.tab, "x", rect.x);
      setAttr(item.tab, "y", rect.y);
      setAttr(item.tab, "width", rect.width);
      setAttr(item.tab, "height", rect.height);
      setText(item.text, now.tab);
      setAttr(item.text, "x", rect.x + rect.width / 2);
      setAttr(item.text, "y", rect.y + rect.height / 2 + baselineOffset(TL_TEXT.tab.size));
    });
  }
}

export class TimelineView implements SceneView<TimelineFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: TimelineLayout;
  private readonly model: TimelineModel;
  private readonly aspect: number;
  private readonly groups = new Map<string, GroupView>();
  private readonly lanes = new Map<string, LaneView>();
  private readonly spans = new Map<string, SpanView>();
  private readonly events = new Map<string, EventView>();
  private readonly now: NowView;
  private readonly tickGuides: Column[];
  private readonly portrait: boolean;
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly placeCache = new Map<string, Rect | undefined>();
  private zoom = NaN;

  constructor(
    readonly engine: TimelineEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.aspect = layoutAspect(env.aspect);
    this.portrait = env.aspect < 1;
    this.layout = computeTimelineLayout(engine.model, env.measure, this.aspect, this.portrait);
    const layout = this.layout;
    this.element = make(doc, "g", { class: "rv-scene rv-timeline" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    const hatch = `url(#${hatchId})`;
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layer = () => make(doc, "g", {}, this.content);
    const groupBack = layer();
    const laneLayer = layer();
    const guideLayer = layer();
    const eventGuides = layer();
    const groupFront = layer();
    const barLayer = layer();
    const nowLayer = layer();
    const diamondLayer = layer();
    const textLayer = layer();
    const topLayer = layer();
    this.tickGuides = layout.ticks.map(() => new Column(doc, guideLayer, "rv-tl-tick-guide", layout.blocks));
    make(doc, "line", { class: "rv-tl-axis", x1: layout.x0, x2: layout.x0 + layout.length, y1: layout.axisY, y2: layout.axisY }, guideLayer);
    for (const tick of layout.ticks) {
      make(doc, "line", { class: "rv-tl-axis", x1: tick.x, x2: tick.x, y1: layout.axisY - 4, y2: layout.axisY }, guideLayer);
      const text = make(doc, "text", { class: "rv-tl-tick rv-mono", x: tick.labelX, y: layout.tickY + baselineOffset(TL_TEXT.tick.size), "text-anchor": tick.anchor }, topLayer);
      text.textContent = tick.label;
    }
    for (const id of this.model.groups) {
      const box = layout.groups.get(id);
      if (box) this.groups.set(id, new GroupView(doc, groupBack, groupFront, id, box, env));
    }
    let previous: LaneBox | null = null;
    for (const id of this.model.lanes) {
      const box = layout.lanes.get(id);
      if (!box) continue;
      const ruled = previous !== null && Math.abs(previous.top + previous.height - box.top) < 0.5;
      this.lanes.set(id, new LaneView(doc, laneLayer, id, box, layout, ruled, env));
      previous = box;
    }
    for (const id of this.model.spans) {
      const text = layout.texts.get(id);
      const lane = layout.lanes.get(this.model.laneOf(id) ?? "");
      if (text && lane) this.spans.set(id, new SpanView(doc, barLayer, textLayer, defs, id, text, lane, layout, env, hatch));
    }
    for (const id of this.model.events) {
      const text = layout.texts.get(id);
      const laneId = this.model.laneOf(id);
      const lane = laneId === null ? null : (layout.lanes.get(laneId) ?? null);
      if (text) this.events.set(id, new EventView(doc, eventGuides, diamondLayer, textLayer, id, text, lane, layout, env, hatch));
    }
    this.now = new NowView(doc, nowLayer, layout, env);
  }

  fits(aspect: number): boolean {
    return layoutAspect(aspect) === this.aspect && aspect < 1 === this.portrait;
  }

  private stepOf(step: number): number {
    return Math.min(this.engine.stepCount - 1, Math.max(-1, step));
  }

  spanRect(id: string, step: number): Rect | undefined {
    const view = this.spans.get(id);
    const time = this.model.lasting(this.stepOf(step)).spans.get(id);
    return view && time ? view.barRect(time) : undefined;
  }

  eventRect(id: string, step: number): Rect | undefined {
    const view = this.events.get(id);
    const time = this.model.lasting(this.stepOf(step)).events.get(id);
    return view && time !== undefined ? view.box(time) : undefined;
  }

  private spanTextRect(id: string, step: number): Rect | undefined {
    const view = this.spans.get(id);
    const state = this.engine.state(this.stepOf(step));
    const time = this.model.lasting(this.stepOf(step)).spans.get(id);
    if (!view || !time) return undefined;
    const object = state.objects.get(id);
    const width = spanTextWidth({ label: object?.label ?? null, duration: durationText(time.start, time.end, this.model.unit), badge: object?.badge ?? null, marked: (object?.mark ?? null) !== null }, this.env.measure);
    return view.textRect(time, width);
  }

  private eventTextRect(id: string, step: number): Rect | undefined {
    const view = this.events.get(id);
    const time = this.model.lasting(this.stepOf(step)).events.get(id);
    const label = this.engine.state(this.stepOf(step)).objects.get(id)?.label ?? null;
    if (!view || time === undefined || label === null) return undefined;
    return view.textRect(time, this.env.measure.width(label, TL_TEXT.span));
  }

  private placeOf(id: string): Rect | undefined {
    if (this.placeCache.has(id)) return this.placeCache.get(id);
    const type = this.model.typeOf(id);
    let rect: Rect | undefined;
    if (type === "group") rect = this.layout.groups.get(id)?.rect;
    else if (type === "lane") rect = this.layout.lanes.get(id)?.row;
    else if (type === "span" || type === "event") {
      const rects: Rect[] = [];
      for (let step = -1; step < this.engine.stepCount; step++) {
        const own = type === "span" ? this.spanRect(id, step) : this.eventRect(id, step);
        const text = type === "span" ? this.spanTextRect(id, step) : this.eventTextRect(id, step);
        if (own) rects.push(own);
        if (text) rects.push(text);
      }
      rect = rects.length > 0 ? union(rects) : undefined;
    }
    this.placeCache.set(id, rect);
    return rect;
  }

  bounds(region: CameraRegion, at: ViewAt<TimelineFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const rects = region.ids.map((id) => this.placeOf(id)).filter((rect): rect is Rect => rect !== undefined);
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: inflate(union(rects), CAMERA_ROOM), scale: 1 };
  }

  anchor(id: string, at: ViewAt<TimelineFrame>): Rect | undefined {
    const type = this.model.typeOf(id);
    if (type === "group") return this.groups.get(id)?.titleRect();
    if (type === "lane") return this.lanes.get(id)?.labelRect();
    if (type === "span") return this.spanTextRect(id, at.step) ?? this.spanRect(id, at.step);
    if (type === "event") return this.eventRect(id, at.step);
    return undefined;
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.engine.state(this.stepOf(step));
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    const layout = this.layout;
    rects.push({ x: layout.x0 - 30, y: layout.tickY - TL_TEXT.tick.line / 2, width: layout.length + 60, height: TL_TEXT.tick.line });
    lines.push([{ x: layout.x0, y: layout.axisY }, { x: layout.x0 + layout.length, y: layout.axisY }]);
    for (const [id, view] of this.groups) if (state.drawn.has(id)) rects.push(inflate(view.titleRect(this.env.measure.width(state.objects.get(id)?.label ?? "", TL_TEXT.group)), OBSTACLE));
    for (const [id, view] of this.lanes) {
      if (!state.drawn.has(id)) continue;
      const own = state.objects.get(id);
      const label = Math.max(this.env.measure.width(own?.label ?? "", TL_TEXT.lane), own?.sublabel ? this.env.measure.width(own.sublabel, TL_TEXT.sub) : 0);
      const rect = view.labelRect();
      rects.push(inflate({ ...rect, width: label + (own?.badge ? BOX.badgeGap + badgeWidthFor(own.badge, this.env.measure) : 0) }, OBSTACLE));
    }
    for (const id of this.spans.keys()) {
      if (!state.drawn.has(id)) continue;
      const bar = this.spanRect(id, step);
      const text = this.spanTextRect(id, step);
      if (bar) rects.push(inflate(bar, OBSTACLE));
      if (text) rects.push(inflate(text, OBSTACLE));
    }
    for (const id of this.events.keys()) {
      if (!state.drawn.has(id)) continue;
      const box = this.eventRect(id, step);
      const text = this.eventTextRect(id, step);
      if (box) rects.push(inflate(box, OBSTACLE + 4));
      if (text) rects.push(inflate(text, OBSTACLE));
    }
    const now = this.model.lasting(this.stepOf(step)).now;
    if (now !== null) {
      const x = xAt(layout, now);
      rects.push({ x: x - 30, y: layout.tabY, width: 60, height: layout.axisY - layout.tabY });
      lines.push([{ x, y: layout.axisY }, { x, y: layout.bottom }]);
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: TimelineFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.groups) view.draw(frame.objects.get(id));
    for (const [id, view] of this.lanes) view.draw(frame.objects.get(id));
    for (const [id, view] of this.spans) view.draw(frame.objects.get(id), frame.spans.get(id), frame.now, frame.busyPhase);
    const shown: Shown = (block) => (block.group === null ? 1 : (frame.objects.get(block.group)?.visible ?? 0));
    this.tickGuides.forEach((column, i) => column.draw(this.layout.ticks[i]?.x ?? 0, shown));
    for (const [id, view] of this.events) view.draw(frame.objects.get(id), frame.events.get(id)?.copies ?? [], frame.now, frame.busyPhase, shown);
    this.now.draw(frame.now, shown);
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.groups.values()) out.push(...view.covers());
    for (const view of this.lanes.values()) out.push(...view.covers());
    for (const view of this.spans.values()) out.push(...view.covers());
    for (const view of this.events.values()) out.push(...view.covers());
    for (const rect of this.now.tabs()) out.push({ rect, radius: 4 });
    return out;
  }

  shapes(at: ViewAt<TimelineFrame>): Shape[] {
    return timelineShapes(this, at);
  }

  shapeOfSpan(id: string, at: ViewAt<TimelineFrame>): Shape | null {
    const view = this.spans.get(id);
    if (!view) return null;
    const copies = at.frame?.spans.get(id)?.copies;
    const copy = copies && copies.length > 0 ? copies.reduce((best, item) => (item.opacity >= best.opacity ? item : best)) : this.model.lasting(this.stepOf(at.step)).spans.get(id);
    if (!copy) return null;
    const rect = view.barRect(copy);
    return rect.width >= INSET_MIN ? { id, form: "inset", rect } : { id, form: "body", rect, radius: rect.height / 2 };
  }

  shapeOfEvent(id: string, at: ViewAt<TimelineFrame>): Shape | null {
    const view = this.events.get(id);
    if (!view) return null;
    const copies = at.frame?.events.get(id)?.copies;
    const time = copies && copies.length > 0 ? copies.reduce((best, item) => (item.opacity >= best.opacity ? item : best)).time : this.model.lasting(this.stepOf(at.step)).events.get(id);
    if (time === undefined) return null;
    return { id, form: "body", rect: view.box(time), radius: 0, outline: view.outline(time) };
  }

  destroy(): void {
    this.element.remove();
  }
}
