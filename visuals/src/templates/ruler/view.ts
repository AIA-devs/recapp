import type { CameraRegion } from "../../core/frame.js";
import { LINE_STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Outline, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { BADGE, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { HUD, titleInset } from "../../render/hud-layout.js";
import { chevron, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import { CAMERA } from "../../runtime/camera.js";
import { PICTURE } from "../../core/picture.js";
import { TextBlock } from "../../render/text.js";
import type { RulerEngine } from "./engine.js";
import { axisTicks, keyGap, keyOwn, keyProjected, keyReadout } from "./facts.js";
import { settledSample, type ObjectFrame, type RulerFrame, type Sample } from "./frame.js";
import { BOX, computeRulerLayout, RT, startText, type RulerLayout } from "./layout.js";
import type { RulerModel } from "./model.js";
import { chevronPath, dominantOf, drawOutlines, flagPath, markSlot, midInk, outlines, statusSlot, Texts, type Outlined } from "./parts.js";
import { bandBox, bandRect, dominant, gapTextRect, headRect, objectRects, other, ownLeft, ownWidth, pinBox, pinLabelWidth, sideOf, stemSpan, textsOf, xOf, type Placing } from "./places.js";

const CAMERA_ROOM = 8;
const NOTE_ROOM = HUD.noteDot + 2;
const OBSTACLE = 3;
const INSET_MIN = 12;
const BAND_GLYPH = 0.55;
const HEAD_GLYPH = 0.5;

interface Layers {
  guides: Element;
  bands: Element;
  stems: Element;
  gaps: Element;
  texts: Element;
}

class CellView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly unit: SVGTextElement;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    private readonly cell: Rect,
    private readonly layout: RulerLayout,
    private readonly axisY: number,
    unit: string,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-rl-cell", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-rl-markbar", x1: layout.markX, x2: layout.markX, y1: cell.y + 3, y2: cell.y + cell.height - 3 }, this.root), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-rl-scale-label", RT.scale, env.measure));
    this.unit = make(doc, "text", { class: "rv-rl-unit", x: layout.labelX, y: axisY + BOX.line / 2 + baselineOffset(RT.unit.size) }, this.root);
    this.unit.textContent = unit;
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  labelRect(): Rect {
    const top = this.axisY - BOX.line;
    return { x: this.layout.labelX, y: top, width: Math.max(1, this.labelWidth, this.env.measure.width(this.unit.textContent ?? "", RT.unit)), height: 2 * BOX.line };
  }

  covers(): Cover[] {
    return this.shown <= 0 ? [] : [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((c): c is Cover => c !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", mark ? `rv-rl-markbar rv-m-${mark}` : "rv-rl-markbar");
      }
      setOpacity(bar.el, mark === null ? 0 : share);
    });
    const removed = weight(f.mark, "removed");
    const y = this.axisY - BOX.line / 2 - RT.scale.line / 2;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.layout.labelX, y, anchor: "start", width: 1e5, line: RT.scale.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    this.mark.draw(f.mark, { x: this.layout.markX, y: this.axisY - BOX.line / 2, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: this.layout.labelX + this.labelWidth + BOX.badgeGap + BADGE.overhang, y: this.axisY - BOX.line / 2, scale: 1, align: "start" });
    const r = this.cell;
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

class PillView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly body: SVGPathElement;
  private readonly outlines: Outlined[];
  private readonly labels: TextBlock[];
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;
  private width: number;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    private readonly rect: Rect,
    private readonly env: ViewEnv,
    longest: string,
  ) {
    this.root = make(doc, "g", { class: "rv-rl-rate", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.width = Math.ceil(env.measure.width(longest, RT.pill)) + BOX.pillPad;
    this.body = make(doc, "path", { class: "rv-rl-pill" }, this.root);
    this.outlines = outlines(doc, this.root, "rv-rl-outline");
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-rl-pill-label", RT.pill, env.measure));
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  box(label: string | null = null): Rect {
    const width = label === null ? this.width : Math.ceil(this.env.measure.width(label, RT.pill)) + BOX.pillPad;
    return { ...this.rect, width };
  }

  covers(): Cover[] {
    return this.shown <= 0 ? [] : [this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((c): c is Cover => c !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const label = dominantOf(f.label);
    const r = this.box(label);
    this.width = r.width;
    const d = rectPath(r.x, r.y, r.width, r.height, r.height / 2);
    setAttr(this.body, "d", d);
    drawOutlines(this.outlines, f, d, "rv-rl-outline");
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: r.x + r.width / 2, y: r.y + r.height / 2 - RT.pill.line / 2, anchor: "middle", width: 1e5, line: RT.pill.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
    });
    this.mark.draw(f.mark, { x: r.x + 4, y: r.y + r.height, scale: 0.8 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width - 6 + BADGE.overhang, y: r.y + 1, scale: 1, align: "start" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, r.height / 2 + grow) }));
  }
}

class DerivedTicks {
  private readonly items: { tick: SVGLineElement; texts: Texts }[] = [];

  constructor(
    private readonly doc: Document,
    private readonly parent: Element,
    private readonly labelLayer: Element,
    private readonly p: Placing,
  ) {}

  draw(sample: Sample, opacity: number): void {
    const layout = this.p.layout;
    const box = layout.bottom;
    while (this.items.length < sample.ticks.length) {
      this.items.push({ tick: make(this.doc, "line", { class: "rv-rl-tick", y1: box.axisY - BOX.tick, y2: box.axisY + BOX.tick }, this.parent), texts: new Texts(this.doc, this.labelLayer, "rv-rl-tick-label rv-mono rv-rl-halo") });
    }
    this.items.forEach((item, i) => {
      const tick = sample.ticks[i];
      if (!tick || opacity <= 0) {
        setOpacity(item.tick, 0);
        item.texts.draw([], 0, 0, "middle", 0);
        return;
      }
      const x = xOf(this.p, sample, this.p.model.derived.id, tick.value);
      const inside = x >= layout.x0 - 0.5 && x <= layout.right + 0.5;
      setAttr(item.tick, "x1", x);
      setAttr(item.tick, "x2", x);
      setOpacity(item.tick, inside ? tick.opacity * opacity : 0);
      const width = Math.max(0, ...tick.labels.map((label) => this.p.measure.width(label.text, RT.tick)));
      const centre = Math.min(Math.max(x, layout.x0 + width / 2), layout.right - width / 2);
      item.texts.draw(inside ? tick.labels : [], centre, box.tickY, "middle", opacity);
    });
  }
}

interface CopyBase {
  root: SVGGElement;
}

class WindowView {
  private readonly copies: WindowCopy[] = [];
  private shown = 0;

  constructor(
    private readonly doc: Document,
    private readonly layers: Layers,
    readonly id: string,
    private readonly p: Placing,
    private readonly env: ViewEnv,
    private readonly hatch: string,
  ) {}

  covers(): Cover[] {
    return this.shown <= 0 ? [] : this.copies.flatMap((copy) => copy.covers());
  }

  draw(f: ObjectFrame | undefined, samples: readonly Sample[], busyPhase: number): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    while (this.copies.length < samples.length) this.copies.push(new WindowCopy(this.doc, this.layers, this.id, this.p, this.env, this.hatch));
    this.copies.forEach((copy, i) => {
      const sample = samples[i];
      if (!f || !sample || opacity <= 0) copy.hide();
      else copy.draw(f, sample, opacity * sample.opacity, busyPhase);
    });
  }
}

class WindowCopy implements CopyBase {
  readonly root: SVGGElement;
  private readonly guideRoot: SVGGElement;
  private readonly textRoot: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly far: SVGPathElement;
  private readonly hatchPath: SVGPathElement;
  private readonly outlines: Outlined[];
  private readonly guides: SVGLineElement[];
  private readonly chevrons: SVGPathElement[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly measures: Texts;
  private readonly projected: Texts;
  private readonly badge: BadgeSlot;

  constructor(
    doc: Document,
    layers: Layers,
    private readonly id: string,
    private readonly p: Placing,
    env: ViewEnv,
    hatch: string,
  ) {
    this.root = make(doc, "g", { class: "rv-rl-window", "data-id": id }, layers.bands);
    this.guideRoot = make(doc, "g", {}, layers.guides);
    this.textRoot = make(doc, "g", {}, layers.texts);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.far = make(doc, "path", { class: "rv-rl-faint" }, this.root);
    this.fill = make(doc, "path", { class: "rv-rl-light" }, this.root);
    this.hatchPath = make(doc, "path", { class: "rv-hatch-fill", fill: hatch }, this.root);
    this.outlines = outlines(doc, this.root, "rv-rl-outline");
    this.guides = [0, 1].map(() => make(doc, "line", { class: "rv-rl-guide" }, this.guideRoot));
    this.chevrons = [0, 1].map(() => make(doc, "path", { class: "rv-rl-chevron" }, this.textRoot));
    this.status = statusSlot(doc, this.textRoot);
    this.mark = markSlot(doc, this.textRoot);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.textRoot, "rv-rl-label rv-rl-halo", RT.label, env.measure));
    this.measures = new Texts(doc, this.textRoot, "rv-rl-measure rv-mono rv-rl-halo");
    this.projected = new Texts(doc, this.textRoot, "rv-rl-measure rv-mono rv-rl-halo");
    this.badge = new BadgeSlot(doc, this.textRoot, env);
  }

  covers(): Cover[] {
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((c): c is Cover => c !== null);
  }

  hide(): void {
    for (const el of [this.root, this.guideRoot, this.textRoot]) setOpacity(el, 0);
  }

  draw(f: ObjectFrame, s: Sample, opacity: number, busyPhase: number): void {
    const p = this.p;
    const def = p.model.windowDef(this.id);
    const band = bandBox(p, s, this.id);
    if (!def || !band) return this.hide();
    setOpacity(this.root, opacity);
    setOpacity(this.guideRoot, opacity);
    setOpacity(this.textRoot, opacity);
    const own = sideOf(p, def.scale);
    const near = bandRect(p, band, own, this.id);
    const far = bandRect(p, band, other(own), this.id);
    const nearD = rectPath(near.x, near.y, near.width, near.height, 0);
    const off = weight(f.status, "off");
    setAttr(this.far, "d", rectPath(far.x, far.y, far.width, far.height, 0));
    setAttr(this.fill, "d", nearD);
    setOpacity(this.fill, 1 - off);
    setAttr(this.hatchPath, "d", nearD);
    setOpacity(this.hatchPath, weight(f.status, "error"));
    drawOutlines(this.outlines, f, nearD, "rv-rl-outline");
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(near.x - grow, near.y - grow, near.width + 2 * grow, near.height + 2 * grow, grow) }));
    const y1 = near.y + near.height / 2;
    const y2 = far.y + far.height / 2;
    [band.x1, band.x2].forEach((x, i) => {
      const guide = this.guides[i];
      if (!guide) return;
      setAttr(guide, "x1", x);
      setAttr(guide, "x2", x);
      setAttr(guide, "y1", y1);
      setAttr(guide, "y2", y2);
    });
    const left = this.chevrons[0];
    const right = this.chevrons[1];
    if (left) {
      setAttr(left, "d", chevronPath(p.layout.x0 - 4, y1, -1));
      setOpacity(left, band.left ? 1 : 0);
    }
    if (right) {
      setAttr(right, "d", chevronPath(p.layout.right + 4, y1, 1));
      setOpacity(right, band.right ? 1 : 0);
    }
    this.status.draw(f.status, { x: (band.x1 + band.x2) / 2, y: y1, scale: BAND_GLYPH }, busyPhase);
    const label = dominantOf(f.label);
    const badge = dominantOf(f.badge);
    const marked = f.mark.to !== null || (f.mark.from !== null && f.mark.p < 1);
    const entries = textsOf(s, keyOwn(this.id));
    const measureText = dominant(entries);
    const width = ownWidth(p, { label, badge, mark: null }, marked, measureText);
    const x0 = ownLeft(p, band, width);
    const box = p.layout.texts.get(keyOwn(this.id));
    const y = box?.y ?? 0;
    let x = x0;
    if (marked) {
      this.mark.draw(f.mark, { x: x + BOX.glyph / 2, y, scale: 0.9 }, 0);
      x += BOX.glyph + BOX.glyphGap;
    } else this.mark.draw({ from: null, to: null, p: 1 }, { x, y, scale: 0.9 }, 0);
    const offAmount = Math.max(off, weight(f.mark, "removed"));
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x, y: y - RT.label.line / 2, anchor: "start", width: 1e5, line: RT.label.line });
      block.opacity(share);
      block.strike(weight(f.mark, "removed"));
      block.fill(midInk(offAmount));
    });
    const labelWidth = label === null ? 0 : p.measure.width(label, RT.label);
    this.measures.draw(entries, x + labelWidth + p.layout.sep, y, "start", 1);
    this.badge.draw(f.badge, { x: x + labelWidth + p.layout.sep + p.measure.width(measureText, RT.measure) + BOX.badgeGap + BADGE.overhang, y, scale: 1, align: "start" });
    const projectedEntries = textsOf(s, keyProjected(this.id));
    const projectedWidth = p.measure.width(dominant(projectedEntries), RT.measure);
    this.projected.draw(projectedEntries, ownLeft(p, band, projectedWidth), p.layout.texts.get(keyProjected(this.id))?.y ?? 0, "start", 1);
  }
}

class PinView {
  private readonly copies: PinCopy[] = [];
  private shown = 0;

  constructor(
    private readonly doc: Document,
    private readonly layers: Layers,
    readonly id: string,
    private readonly p: Placing,
    private readonly env: ViewEnv,
    private readonly hatch: string,
  ) {}

  covers(): Cover[] {
    return this.shown <= 0 ? [] : this.copies.flatMap((copy) => copy.covers());
  }

  draw(f: ObjectFrame | undefined, samples: readonly Sample[]): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    while (this.copies.length < samples.length) this.copies.push(new PinCopy(this.doc, this.layers, this.id, this.p, this.env, this.hatch));
    this.copies.forEach((copy, i) => {
      const sample = samples[i];
      if (!f || !sample || opacity <= 0) copy.hide();
      else copy.draw(f, sample, opacity * sample.opacity);
    });
  }
}

class PinCopy {
  private readonly root: SVGGElement;
  private readonly guideRoot: SVGGElement;
  private readonly textRoot: SVGGElement;
  private readonly rings: RingSet;
  private readonly stem: SVGLineElement;
  private readonly guide: SVGLineElement;
  private readonly head: SVGPathElement;
  private readonly hatchPath: SVGPathElement;
  private readonly outlines: Outlined[];
  private readonly chevron: SVGPathElement;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly badge: BadgeSlot;
  private readonly readout: Texts;

  constructor(
    doc: Document,
    layers: Layers,
    private readonly id: string,
    private readonly p: Placing,
    env: ViewEnv,
    hatch: string,
  ) {
    this.root = make(doc, "g", { class: "rv-rl-pin", "data-id": id }, layers.stems);
    this.guideRoot = make(doc, "g", {}, layers.guides);
    this.textRoot = make(doc, "g", {}, layers.texts);
    this.guide = make(doc, "line", { class: "rv-rl-guide" }, this.guideRoot);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.stem = make(doc, "line", { class: "rv-rl-stem" }, this.root);
    this.head = make(doc, "path", { class: "rv-rl-head" }, this.root);
    this.hatchPath = make(doc, "path", { class: "rv-hatch-fill", fill: hatch }, this.root);
    this.outlines = outlines(doc, this.root, "rv-rl-outline");
    this.chevron = make(doc, "path", { class: "rv-rl-chevron" }, this.textRoot);
    this.status = statusSlot(doc, this.textRoot);
    this.mark = markSlot(doc, this.textRoot);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.textRoot, "rv-rl-label rv-rl-halo", RT.label, env.measure));
    this.badge = new BadgeSlot(doc, this.textRoot, env);
    this.readout = new Texts(doc, this.textRoot, "rv-rl-measure rv-mono rv-rl-halo");
  }

  covers(): Cover[] {
    return [this.status.cover((key) => (key === "idle" ? null : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark), this.badge.cover()].filter((c): c is Cover => c !== null);
  }

  hide(): void {
    for (const el of [this.root, this.guideRoot, this.textRoot]) setOpacity(el, 0);
  }

  draw(f: ObjectFrame, s: Sample, opacity: number): void {
    const p = this.p;
    const def = p.model.pinDef(this.id);
    const at = pinBox(p, s, this.id);
    if (!def || !at) return this.hide();
    for (const el of [this.root, this.guideRoot, this.textRoot]) setOpacity(el, opacity);
    const side = sideOf(p, def.scale);
    const own = side === "top" ? p.layout.top : p.layout.bottom;
    const far = side === "top" ? p.layout.bottom : p.layout.top;
    const span = stemSpan(p, side);
    setAttr(this.stem, "x1", at.x);
    setAttr(this.stem, "x2", at.x);
    setAttr(this.stem, "y1", span.y1);
    setAttr(this.stem, "y2", span.y2);
    setAttr(this.guide, "x1", at.x);
    setAttr(this.guide, "x2", at.x);
    setAttr(this.guide, "y1", own.axisY);
    setAttr(this.guide, "y2", far.axisY);
    const head = headRect(p, at.x, this.id);
    const d = flagPath(head.x, head.y, head.width, head.height);
    setAttr(this.head, "d", d);
    setOpacity(this.head, 1 - weight(f.status, "off"));
    setAttr(this.hatchPath, "d", d);
    setOpacity(this.hatchPath, weight(f.status, "error"));
    drawOutlines(this.outlines, f, d, "rv-rl-outline");
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(head.x - grow, head.y - grow, head.width + 2 * grow, head.height + 2 * grow, 3 + grow) }));
    const direction = at.beyond === "left" ? -1 : 1;
    setAttr(this.chevron, "d", chevronPath(at.beyond === "left" ? at.x - 5 : at.x + head.width + 6, head.y + head.height / 2, direction));
    setOpacity(this.chevron, at.beyond === null ? 0 : 1);
    this.status.draw(f.status, { x: head.x + 3, y: head.y + 1, scale: HEAD_GLYPH }, 0);
    this.mark.draw(f.mark, { x: head.x + 3, y: head.y + head.height - 1, scale: HEAD_GLYPH }, 0);
    const label = dominantOf(f.label);
    const width = pinLabelWidth(p, { label, badge: dominantOf(f.badge) });
    const left = startText(p.layout, at.x, width);
    const y = p.layout.texts.get(`p:${this.id}`)?.y ?? 0;
    const offAmount = Math.max(weight(f.status, "off"), weight(f.mark, "removed"));
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: left, y: y - RT.label.line / 2, anchor: "start", width: 1e5, line: RT.label.line });
      block.opacity(share);
      block.strike(weight(f.mark, "removed"));
      block.fill(midInk(offAmount));
    });
    const labelWidth = label === null ? 0 : p.measure.width(label, RT.label);
    this.badge.draw(f.badge, { x: left + labelWidth + BOX.badgeGap + BADGE.overhang, y, scale: 1, align: "start" });
    const entries = textsOf(s, keyReadout(this.id));
    const readoutWidth = p.measure.width(dominant(entries), RT.measure);
    this.readout.draw(entries, startText(p.layout, at.x, readoutWidth), p.layout.texts.get(keyReadout(this.id))?.y ?? 0, "start", 1);
  }
}

class GapView {
  private readonly copies: GapCopy[] = [];
  private shown = 0;

  constructor(
    private readonly doc: Document,
    private readonly layers: Layers,
    readonly id: string,
    private readonly p: Placing,
    private readonly env: ViewEnv,
  ) {}

  covers(): Cover[] {
    return this.shown <= 0 ? [] : this.copies.flatMap((copy) => copy.covers());
  }

  draw(f: ObjectFrame | undefined, samples: readonly Sample[]): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    while (this.copies.length < samples.length) this.copies.push(new GapCopy(this.doc, this.layers, this.id, this.p, this.env));
    this.copies.forEach((copy, i) => {
      const sample = samples[i];
      if (!f || !sample || opacity <= 0) copy.hide();
      else copy.draw(f, sample, opacity * sample.opacity);
    });
  }
}

class GapCopy {
  private readonly root: SVGGElement;
  private readonly guideRoot: SVGGElement;
  private readonly textRoot: SVGGElement;
  private readonly lines: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly ends: SVGLineElement[];
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly measures: Texts;

  constructor(
    doc: Document,
    layers: Layers,
    private readonly id: string,
    private readonly p: Placing,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-rl-gap-view", "data-id": id }, layers.gaps);
    this.guideRoot = make(doc, "g", {}, layers.guides);
    this.textRoot = make(doc, "g", {}, layers.texts);
    this.lines = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-rl-gap" }, this.root), mark: undefined }));
    this.ends = [0, 1].map(() => make(doc, "line", { class: "rv-rl-guide" }, this.guideRoot));
    this.status = new GlyphSlot<Status>(doc, this.textRoot, LINE_STATUSES, (d, key) => {
      if (key === "active") return { element: chevron(d), dots: [] };
      if (key === "error" || key === "off") return statusGlyph(d, key);
      return null;
    });
    this.mark = markSlot(doc, this.textRoot);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.textRoot, "rv-rl-label rv-rl-halo", RT.label, env.measure));
    this.measures = new Texts(doc, this.textRoot, "rv-rl-measure rv-mono rv-rl-halo");
  }

  covers(): Cover[] {
    return [this.status.cover((key) => (key === "idle" ? null : key === "active" ? { w: 7.5, h: 7.5 } : GLYPH_HALF.status(key))), this.mark.cover(GLYPH_HALF.mark)].filter((c): c is Cover => c !== null);
  }

  hide(): void {
    for (const el of [this.root, this.guideRoot, this.textRoot]) setOpacity(el, 0);
  }

  draw(f: ObjectFrame, s: Sample, opacity: number): void {
    const p = this.p;
    const def = p.model.gapDef(this.id);
    const a = def ? pinBox(p, s, def.from) : null;
    const b = def ? pinBox(p, s, def.to) : null;
    const box = p.layout.gaps.get(this.id);
    if (!a || !b || !box) return this.hide();
    for (const el of [this.root, this.guideRoot, this.textRoot]) setOpacity(el, opacity);
    const x1 = Math.min(a.x, b.x);
    const x2 = Math.max(a.x, b.x);
    pair(f.mark).forEach(([mark, share], i) => {
      const line = this.lines[i];
      if (!line) return;
      if (line.mark !== mark) {
        line.mark = mark;
        setAttr(line.el, "class", mark ? `rv-rl-gap rv-m-${mark}` : "rv-rl-gap");
      }
      setAttr(line.el, "x1", x1);
      setAttr(line.el, "x2", x2);
      setAttr(line.el, "y1", box.lineY);
      setAttr(line.el, "y2", box.lineY);
      setAttr(line.el, "style", weight(f.status, "active") > 0 ? `stroke-width: ${round(1.5 + 1.2 * weight(f.status, "active"))}px` : null);
      setOpacity(line.el, share);
    });
    [x1, x2].forEach((x, i) => {
      const end = this.ends[i];
      if (!end) return;
      setAttr(end, "x1", x);
      setAttr(end, "x2", x);
      setAttr(end, "y1", box.lineY - BOX.tick - 1);
      setAttr(end, "y2", box.lineY + BOX.tick + 1);
    });
    const mid = (x1 + x2) / 2;
    this.status.draw(f.status, { x: mid, y: box.lineY, scale: 0.8 }, 0);
    const label = dominantOf(f.label);
    const entries = textsOf(s, keyGap(this.id));
    const marked = f.mark.to !== null || (f.mark.from !== null && f.mark.p < 1);
    const labelWidth = label === null ? 0 : p.measure.width(label, RT.label);
    const measureWidth = p.measure.width(dominant(entries), RT.measure);
    const width = (marked ? BOX.glyph + BOX.glyphGap : 0) + labelWidth + (label === null ? 0 : p.layout.sep) + measureWidth;
    const left = Math.max(p.layout.x0, Math.min(p.layout.right - width, mid - width / 2));
    let x = left;
    if (marked) {
      this.mark.draw(f.mark, { x: x + BOX.glyph / 2, y: box.textY, scale: 0.9 }, 0);
      x += BOX.glyph + BOX.glyphGap;
    } else this.mark.draw({ from: null, to: null, p: 1 }, { x, y: box.textY, scale: 0.9 }, 0);
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x, y: box.textY - RT.label.line / 2, anchor: "start", width: 1e5, line: RT.label.line });
      block.opacity(share);
      block.strike(removed);
      block.fill(midInk(removed));
    });
    this.measures.draw(entries, x + labelWidth + (label === null ? 0 : p.layout.sep), box.textY, "start", 1);
  }
}

export class RulerView implements SceneView<RulerFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: RulerLayout;
  private readonly model: RulerModel;
  private readonly p: Placing;
  private readonly cells = new Map<string, CellView>();
  private readonly pills = new Map<string, PillView>();
  private readonly windows = new Map<string, WindowView>();
  private readonly pins = new Map<string, PinView>();
  private readonly gaps = new Map<string, GapView>();
  private readonly ticks: DerivedTicks[];
  private readonly pattern: SVGPatternElement;
  private readonly placeCache = new Map<string, Rect | undefined>();
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: RulerEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.layout = computeRulerLayout(this.model, env.measure);
    this.p = { model: this.model, layout: this.layout, measure: env.measure };
    const layout = this.layout;
    this.element = make(doc, "g", { class: "rv-scene rv-ruler" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    const hatch = `url(#${hatchId})`;
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layer = () => make(doc, "g", {}, this.content);
    const cellLayer = layer();
    const guides = layer();
    const axes = layer();
    const bands = layer();
    const stems = layer();
    const gaps = layer();
    const texts = layer();
    const layers: Layers = { guides, bands, stems, gaps, texts };
    const reference = axisTicks(this.model, null);
    for (const box of [layout.top, layout.bottom]) make(doc, "line", { class: "rv-rl-axis", x1: layout.x0, x2: layout.right, y1: box.axisY, y2: box.axisY }, axes);
    reference.values.forEach((_value, i) => {
      const x = layout.x0 + ((reference.units[i] ?? 0) / 60) * layout.length;
      make(doc, "line", { class: "rv-rl-tick", x1: x, x2: x, y1: layout.top.axisY - BOX.tick, y2: layout.top.axisY + BOX.tick }, axes);
      if (!reference.labelled[i]) return;
      const text = reference.texts[i] ?? "";
      const width = env.measure.width(text, RT.tick);
      const label = make(doc, "text", { class: "rv-rl-tick-label rv-mono rv-rl-halo", x: Math.min(Math.max(x, layout.x0 + width / 2), layout.right - width / 2), y: layout.top.tickY + baselineOffset(RT.tick.size), "text-anchor": "middle" }, texts);
      label.textContent = text;
    });
    this.ticks = [0, 1].map(() => new DerivedTicks(doc, axes, texts, this.p));
    for (const id of this.model.scales) {
      const cell = layout.cells.get(id);
      const box = id === this.model.reference.id ? layout.top : layout.bottom;
      if (cell) this.cells.set(id, new CellView(doc, cellLayer, id, cell, layout, box.axisY, this.model.scaleDef(id)?.unit ?? "", env));
    }
    for (const id of this.model.rates) {
      const longest = this.model.variants(id, "label").reduce((best, text) => (text.length > best.length ? text : best), "");
      this.pills.set(id, new PillView(doc, cellLayer, id, layout.pill, env, longest));
    }
    for (const id of this.model.windows) if (this.model.isScale(this.model.windowDef(id)?.scale ?? "")) this.windows.set(id, new WindowView(doc, layers, id, this.p, env, hatch));
    for (const id of this.model.pins) if (this.model.isScale(this.model.pinDef(id)?.scale ?? "")) this.pins.set(id, new PinView(doc, layers, id, this.p, env, hatch));
    for (const id of this.model.gaps) this.gaps.set(id, new GapView(doc, layers, id, this.p, env));
  }

  fits(_aspect: number): boolean {
    return true;
  }

  private stepOf(step: number): number {
    return Math.min(this.engine.stepCount - 1, Math.max(-1, step));
  }

  private sampleAt(at: ViewAt<RulerFrame>): Sample {
    const frame = at.frame;
    if (frame && frame.step === at.step && frame.samples.length > 0) return frame.samples.reduce((best, item) => (item.opacity >= best.opacity ? item : best));
    return settledSample(this.model, this.stepOf(at.step));
  }

  private tickRects(rate: string): Rect[] {
    const layout = this.layout;
    const out: Rect[] = [];
    const reference = axisTicks(this.model, null);
    reference.texts.forEach((text, i) => {
      if (!reference.labelled[i]) return;
      const width = this.env.measure.width(text, RT.tick);
      const centre = Math.min(Math.max(layout.x0 + ((reference.units[i] ?? 0) / 60) * layout.length, layout.x0 + width / 2), layout.right - width / 2);
      out.push({ x: centre - width / 2, y: layout.top.tickY - RT.tick.line / 2, width, height: RT.tick.line });
    });
    const derived = axisTicks(this.model, rate);
    derived.texts.forEach((text, i) => {
      if (!derived.labelled[i]) return;
      const width = this.env.measure.width(text, RT.tick);
      const centre = Math.min(Math.max(layout.x0 + ((derived.units[i] ?? 0) / 60) * layout.length, layout.x0 + width / 2), layout.right - width / 2);
      out.push({ x: centre - width / 2, y: layout.bottom.tickY - RT.tick.line / 2, width, height: RT.tick.line });
    });
    return out;
  }

  private placeOf(id: string, step: number): Rect | undefined {
    const key = `${id}@${String(step)}`;
    if (this.placeCache.has(key)) return this.placeCache.get(key);
    const layout = this.layout;
    const state = this.engine.state(step);
    const type = this.model.typeOf(id);
    let rect: Rect | undefined;
    if (type === "scale") {
      const box = id === this.model.reference.id ? layout.top : layout.bottom;
      const top = id === this.model.reference.id ? box.textTop : box.axisY - BOX.axis / 2 - BOX.tickRow;
      const bottom = id === this.model.reference.id ? box.axisY + BOX.axis / 2 + BOX.tickRow : box.textTop + box.lines * BOX.line;
      rect = { x: layout.pad, y: top, width: layout.right - layout.pad, height: bottom - top };
    } else if (type === "rate") rect = this.pills.get(id)?.box(state.objects.get(id)?.label ?? null);
    else if (type === "window" || type === "pin") {
      const rects = objectRects(this.p, step, settledSample(this.model, step), state.objects, id);
      rect = rects.length > 0 ? union(rects) : undefined;
    } else if (type === "gap") {
      const rects = objectRects(this.p, step, settledSample(this.model, step), state.objects, id);
      rect = rects.length > 0 ? union(rects) : undefined;
    }
    this.placeCache.set(key, rect);
    return rect;
  }

  private textRects(step: number): Rect[] {
    const state = this.engine.state(step);
    const sample = settledSample(this.model, step);
    const out: Rect[] = [];
    for (const id of [...this.windows.keys(), ...this.pins.keys(), ...this.gaps.keys()]) {
      if (!state.drawn.has(id)) continue;
      const rects = objectRects(this.p, step, sample, state.objects, id);
      out.push(...rects.slice(this.model.typeOf(id) === "gap" ? 1 : 2));
    }
    return out;
  }

  private zoomOf(rect: Rect): number {
    const picture = PICTURE.height * this.env.aspect;
    const titles = this.model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
    const inset = titleInset(titles, picture, this.env.measure);
    return Math.min((picture - 2 * PICTURE.pad) / rect.width, (PICTURE.height - inset - 2 * PICTURE.pad) / rect.height, CAMERA.maxScale);
  }

  bounds(region: CameraRegion, at: ViewAt<RulerFrame>): Framing {
    const all: Framing = { rect: this.layout.bounds, scale: 1 };
    if (region.kind !== "ids") return all;
    const frame = at.frame;
    const step = this.stepOf(frame && frame.hold && frame.step === at.step ? at.step - 1 : at.step);
    const rects = region.ids.map((id) => this.placeOf(id, step)).filter((rect): rect is Rect => rect !== undefined);
    if (rects.length === 0) return all;
    const layout = this.layout;
    const labels = [...this.tickRects(this.model.lasting(step).rate), ...layout.cells.values(), { x: layout.pad, y: layout.pill.y, width: layout.column, height: layout.pill.height }, ...this.textRects(step)];
    const top = layout.bounds.y;
    const bottom = Math.max(...rects.map((rect) => rect.y + rect.height), layout.bottom.axisY + BOX.axis / 2);
    let left = Math.min(...rects.map((rect) => rect.x));
    let right = Math.max(...rects.map((rect) => rect.x + rect.width));
    const picture = PICTURE.height * this.env.aspect;
    for (let again = true; again; ) {
      const rect = inflate({ x: left, y: top, width: right - left, height: bottom - top }, CAMERA_ROOM);
      const half = picture / this.zoomOf(rect) / 2;
      const lo = rect.x + rect.width / 2 - half;
      const hi = rect.x + rect.width / 2 + half;
      again = false;
      for (const label of labels) {
        if (label.x < hi && label.x + label.width > lo && (label.x < left || label.x + label.width > right)) {
          left = Math.min(left, label.x);
          right = Math.max(right, label.x + label.width);
          again = true;
        }
      }
    }
    const rect = inflate({ x: left, y: top, width: right - left, height: bottom - top }, CAMERA_ROOM);
    return this.zoomOf(rect) > this.zoomOf(layout.bounds) ? { rect, scale: 1 } : all;
  }

  anchor(id: string, at: ViewAt<RulerFrame>): Rect | undefined {
    const step = this.stepOf(at.step);
    const type = this.model.typeOf(id);
    if (type === "scale") return this.cells.get(id)?.labelRect();
    if (type === "rate") return this.pills.get(id)?.box(this.engine.state(step).objects.get(id)?.label ?? null);
    const sample = this.sampleAt(at);
    const state = this.engine.state(step);
    if (type === "window" || type === "pin") {
      const rects = objectRects(this.p, step, sample, state.objects, id);
      return type === "window" ? (rects[2] ?? rects[0]) : rects[0];
    }
    if (type === "gap") return gapTextRect(this.p, step, sample, id, state.objects.get(id)) ?? undefined;
    return undefined;
  }

  calloutRoom(id: string): number {
    const type = this.model.typeOf(id);
    return type === "window" || type === "gap" ? NOTE_ROOM : 0;
  }

  obstacles(step: number, at?: ViewAt<RulerFrame>): Obstacles {
    const s = this.stepOf(step);
    const known = at === undefined ? this.obstacleCache.get(s) : undefined;
    if (known) return known;
    const state = this.engine.state(s);
    const sample = at ? this.sampleAt(at) : settledSample(this.model, s);
    const layout = this.layout;
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    for (const box of [layout.top, layout.bottom]) lines.push([{ x: layout.x0, y: box.axisY }, { x: layout.right, y: box.axisY }]);
    for (const row of [layout.top.tickY, layout.bottom.tickY]) rects.push({ x: layout.x0 - 30, y: row - RT.tick.line / 2, width: layout.length + 60, height: RT.tick.line });
    for (const [id, view] of this.cells) if (state.drawn.has(id)) rects.push(inflate(view.labelRect(), OBSTACLE));
    for (const id of this.model.rates) if (state.drawn.has(id)) rects.push(inflate(this.pills.get(id)?.box(state.objects.get(id)?.label ?? null) ?? layout.pill, OBSTACLE));
    for (const id of [...this.windows.keys(), ...this.pins.keys()]) {
      if (!state.drawn.has(id)) continue;
      for (const rect of objectRects(this.p, s, sample, state.objects, id)) rects.push(inflate(rect, OBSTACLE));
    }
    for (const id of this.gaps.keys()) {
      if (!state.drawn.has(id)) continue;
      for (const rect of objectRects(this.p, s, sample, state.objects, id)) rects.push(inflate(rect, OBSTACLE));
    }
    const out = { rects, lines };
    if (at === undefined) this.obstacleCache.set(s, out);
    return out;
  }

  draw(frame: RulerFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    for (const [id, view] of this.cells) view.draw(frame.objects.get(id));
    for (const [id, view] of this.pills) view.draw(frame.objects.get(id));
    for (const [id, view] of this.windows) view.draw(frame.objects.get(id), frame.samples, frame.busyPhase);
    for (const [id, view] of this.pins) view.draw(frame.objects.get(id), frame.samples);
    for (const [id, view] of this.gaps) view.draw(frame.objects.get(id), frame.samples);
    this.ticks.forEach((view, i) => {
      const sample = frame.samples[i];
      if (sample) view.draw(sample, sample.opacity);
      else view.draw({ opacity: 0, from: "", to: "", e: 1, windows: new Map(), pins: new Map(), texts: new Map(), ticks: [] }, 0);
    });
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.cells.values()) out.push(...view.covers());
    for (const view of this.pills.values()) out.push(...view.covers());
    for (const view of this.windows.values()) out.push(...view.covers());
    for (const view of this.pins.values()) out.push(...view.covers());
    for (const view of this.gaps.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<RulerFrame>): Shape[] {
    const step = this.stepOf(at.step);
    const state = this.engine.state(step);
    const sample = this.sampleAt(at);
    const layout = this.layout;
    const out: Shape[] = [];
    for (const id of this.model.index.ids()) {
      if (!state.drawn.has(id)) continue;
      const type = this.model.typeOf(id);
      if (type === "scale") {
        const cell = layout.cells.get(id);
        if (cell) out.push({ id, form: "inset", rect: cell });
      } else if (type === "rate") {
        const rect = this.pills.get(id)?.box(state.objects.get(id)?.label ?? null);
        if (rect) out.push({ id, form: "body", rect, radius: rect.height / 2 });
      } else if (type === "window") {
        const def = this.model.windowDef(id);
        const band = bandBox(this.p, sample, id);
        if (!def || !band) continue;
        const rect = bandRect(this.p, band, sideOf(this.p, def.scale), id);
        out.push(rect.width >= INSET_MIN ? { id, form: "inset", rect } : { id, form: "body", rect: inflate(rect, 1), radius: 2 });
      } else if (type === "pin") {
        const def = this.model.pinDef(id);
        const at2 = pinBox(this.p, sample, id);
        if (!def || !at2) continue;
        const rect = headRect(this.p, at2.x, id);
        const outline: Outline = { d: flagPath(0, 0, rect.width, rect.height), x: rect.x, y: rect.y, box: rect };
        out.push({ id, form: "body", rect, radius: 0, outline });
      } else if (type === "gap") {
        const def = this.model.gapDef(id);
        const a = def ? pinBox(this.p, sample, def.from) : null;
        const b = def ? pinBox(this.p, sample, def.to) : null;
        const box = layout.gaps.get(id);
        if (!a || !b || !box) continue;
        const x1 = Math.min(a.x, b.x);
        const x2 = Math.max(a.x, b.x);
        const text = gapTextRect(this.p, step, sample, id, state.objects.get(id));
        out.push({ id, form: "line", points: [{ x: x1, y: box.lineY }, { x: x2, y: box.lineY }], areas: text ? [text] : [] });
      }
    }
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}
