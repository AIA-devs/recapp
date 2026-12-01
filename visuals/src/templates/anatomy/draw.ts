import { tween, type Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import { MARKS, STATUSES, type Mark, type Status } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import type { Point } from "../../layout/geometry.js";
import { baselineOffset, type TextStyle } from "../../render/fonts.js";
import { BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { markGlyph, statusGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity, setText } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import { OP_GLYPH, OPERATOR_GLYPHS } from "./limits.js";
import type { MathItem, MathRow } from "./math.js";
import { L, STYLE } from "./metrics.js";
import type { AnModel } from "./model.js";
import { RADIUS, type AnLayout, type FigureLine, type PartBox, type ReadoutBox } from "./layout.js";
import { U } from "./sizes.js";
import type { AnPaint, FigureFrame } from "./state.js";

export interface DrawInput {
  objects: ReadonlyMap<string, ObjectFrame>;
  paint: AnPaint;
  phase: number;
}

export interface Transform {
  x: number;
  y: number;
  k: number;
}

const FIGURE_INSET = 2;
const WIDE = 100000;

function steady<T>(value: T): Tween<T> {
  return tween(value, value, 1);
}

function frameOf(input: DrawInput, id: string | null): ObjectFrame | undefined {
  return id === null ? undefined : input.objects.get(id);
}

function shown(f: ObjectFrame | undefined): number {
  return f ? f.visible * dimOpacity(f) : 1;
}

function mixInk(off: number): string | null {
  return off > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(off * 100)}%, var(--rv-text))` : null;
}

function glyphOf(doc: Document, parent: Element, kind: "status" | "mark"): GlyphSlot<Status> | GlyphSlot<Mark> {
  if (kind === "status") return new GlyphSlot<Status>(doc, parent, STATUSES, (d, key) => (key === "idle" ? null : statusGlyph(d, key)));
  return new GlyphSlot<Mark>(doc, parent, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
}

function statusSlot(doc: Document, parent: Element): GlyphSlot<Status> {
  return glyphOf(doc, parent, "status") as GlyphSlot<Status>;
}

function markSlot(doc: Document, parent: Element): GlyphSlot<Mark> {
  return glyphOf(doc, parent, "mark") as GlyphSlot<Mark>;
}

class Outlines {
  private readonly layers: { el: SVGPathElement; mark: Mark | null | undefined }[] = [];

  constructor(doc: Document, parent: Element, d: string, private readonly cls = "rv-outline") {
    for (let i = 0; i < 2; i++) this.layers.push({ el: make(doc, "path", { class: cls, d }, parent), mark: undefined });
  }

  draw(f: ObjectFrame): void {
    pair(f.mark).forEach(([mark, share], i) => {
      const layer = this.layers[i];
      if (!layer) return;
      if (layer.mark !== mark) {
        layer.mark = mark;
        setAttr(layer.el, "class", `${this.cls}${mark ? ` rv-m-${mark}` : ""}`);
      }
      setOpacity(layer.el, share);
    });
  }
}

class TweenText {
  private readonly blocks: TextBlock[];

  constructor(doc: Document, parent: Element, cls: string, private readonly font: TextStyle, env: ViewEnv, private readonly width = WIDE) {
    this.blocks = [0, 1].map(() => new TextBlock(doc, parent, cls, font, env.measure));
  }

  draw(tw: Tween<string | null>, x: number, y: number, anchor: "start" | "middle" | "end", opacity = 1, strike = 0, fill: string | null = null, blank: string | null = null): void {
    pair(tw).forEach(([value, share], i) => {
      const block = this.blocks[i];
      if (!block) return;
      const text = value ?? blank;
      block.set(text, { x, y, anchor, width: this.width, line: this.font.line });
      block.opacity(text === null ? 0 : share * opacity);
      block.strike(strike);
      block.fill(fill);
    });
  }
}

function arrowHead(x: number, y: number, dx: number, dy: number): string {
  const nx = -dy;
  const ny = dx;
  return `M${round(x)} ${round(y)}L${round(x - dx * 7 + nx * 3.6)} ${round(y - dy * 7 + ny * 3.6)}L${round(x - dx * 7 - nx * 3.6)} ${round(y - dy * 7 - ny * 3.6)}Z`;
}

class ArrowDraw {
  readonly root: SVGGElement;

  constructor(doc: Document, parent: Element, a: Point, b: Point) {
    this.root = make(doc, "g", { class: "rv-an-arrow" }, parent);
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    make(doc, "line", { class: "rv-an-arrow-line", x1: a.x, y1: a.y, x2: b.x - dx * 5, y2: b.y - dy * 5 }, this.root);
    make(doc, "path", { class: "rv-an-arrow-head", d: arrowHead(b.x, b.y, dx, dy) }, this.root);
  }

  draw(opacity: number): void {
    setOpacity(this.root, opacity);
  }
}

function coverOf(cover: Cover | null, t: Transform): Cover | null {
  if (!cover) return null;
  const r = cover.rect;
  return { rect: { x: t.x + r.x * t.k, y: t.y + r.y * t.k, width: r.width * t.k, height: r.height * t.k }, radius: cover.radius * t.k };
}

class CardDraw {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly outlines: Outlines;
  private readonly labels: TweenText;
  private readonly subs: TweenText;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;

  constructor(doc: Document, parent: Element, private readonly layout: AnLayout, private readonly env: ViewEnv) {
    const r = layout.card;
    this.root = make(doc, "g", { class: "rv-an-card", "data-id": "" }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const d = rectPath(r.x, r.y, r.width, r.height, RADIUS.card);
    make(doc, "path", { class: "rv-an-frame", d }, this.root);
    this.outlines = new Outlines(doc, this.root, d, "rv-group-frame-outline");
    make(doc, "line", { class: "rv-frame-rule", x1: r.x, x2: r.x + r.width, y1: layout.title.height, y2: layout.title.height }, this.root);
    this.labels = new TweenText(doc, this.root, "rv-an-title", STYLE.label, env);
    this.subs = new TweenText(doc, this.root, "rv-an-subtitle", STYLE.sublabel, env);
    this.status = statusSlot(doc, this.root);
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    return [coverOf(this.mark.cover(GLYPH_HALF.mark), t), coverOf(this.badge.cover(), t), coverOf(this.status.cover((key) => GLYPH_HALF.status(key)), t)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame, phase: number): void {
    const opacity = f.visible * dimOpacity(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const t = this.layout.title;
    const r = this.layout.card;
    const removed = weight(f.mark, "removed");
    this.outlines.draw(f);
    const labelX = L * 2.3;
    const y = (t.height - STYLE.label.line) / 2;
    this.labels.draw(f.label, labelX, y, "start", 1, removed);
    let end = labelX;
    for (const [value, share] of pair(f.label)) if (value !== null && share > 0.5) end = labelX + this.env.measure.width(value, STYLE.label);
    this.subs.draw(f.sublabel, end + L * 0.6, y + 0.5, "start");
    let right = end;
    for (const [value, share] of pair(f.sublabel)) if (value !== null && share > 0.5) right = end + L * 0.6 + this.env.measure.width(value, STYLE.sublabel);
    this.status.draw(f.status, { x: L * 1.2, y: t.height / 2, scale: 0.9 }, phase);
    this.mark.draw(f.mark, { x: right + L * 0.9, y: t.height / 2, scale: 0.9 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width - 8, y: t.height / 2, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, RADIUS.card + grow) }));
  }
}

class FigureDraw {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly outlines: Outlines;
  private readonly values: TweenText;
  private readonly struck: TextBlock;
  private readonly mark: GlyphSlot<Mark>;
  private shown = 0;

  constructor(doc: Document, parent: Element, readonly line: FigureLine, private readonly env: ViewEnv) {
    const r = line.rect;
    this.root = make(doc, "g", { class: "rv-an-figure", "data-id": line.id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const inset = rectPath(r.x + FIGURE_INSET, r.y + FIGURE_INSET, r.width - 2 * FIGURE_INSET, r.height - 2 * FIGURE_INSET, 4);
    this.outlines = new Outlines(doc, this.root, inset, "rv-an-mark");
    this.values = new TweenText(doc, this.root, "rv-an-value", STYLE.figure, env);
    this.struck = new TextBlock(doc, this.root, "rv-an-old", STYLE.figure, env.measure);
    this.mark = markSlot(doc, this.root);
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    const cover = coverOf(this.mark.cover(() => ({ w: 5, h: 5 })), t);
    return cover ? [cover] : [];
  }

  draw(f: ObjectFrame | undefined, paint: FigureFrame | undefined): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (opacity <= 0) return;
    const r = this.line.rect;
    const text = paint?.text ?? steady<string | null>(null);
    if (f) {
      this.outlines.draw(f);
      this.mark.draw(f.mark, { x: r.x + FIGURE_INSET + 3, y: r.y + r.height - FIGURE_INSET - 3, scale: 0.55 }, 0);
      this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow / 2, r.y - grow / 2, r.width + grow, r.height + grow, 6 + grow / 2) }));
    }
    const y = r.y + (r.height - STYLE.figure.line) / 2;
    this.values.draw(text, this.line.right, y, "end", 1, f ? weight(f.mark, "removed") : 0, null, "—");
    const struck = paint?.struck ?? null;
    const now = text.to ?? "—";
    this.struck.set(struck?.text ?? null, { x: this.line.right - this.env.measure.width(now, STYLE.figure) - L * 1.2, y, anchor: "end", width: WIDE, line: STYLE.figure.line });
    this.struck.opacity(struck?.opacity ?? 0);
    this.struck.strike(struck ? 1 : 0);
  }
}

class PartDraw {
  readonly root: SVGGElement;
  readonly captions: SVGGElement;
  readonly figures: FigureDraw[] = [];
  private readonly rings: RingSet;
  private readonly hatch: SVGPathElement;
  private readonly fill: SVGPathElement;
  private readonly outlines: Outlines;
  private readonly labels: TweenText;
  private readonly subs: TweenText;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;

  constructor(doc: Document, parent: Element, readonly box: PartBox, hatchFill: string, env: ViewEnv, layout: AnLayout, model: AnModel) {
    const r = box.rect;
    const d = rectPath(r.x, r.y, r.width, r.height, RADIUS.body);
    this.root = make(doc, "g", { class: "rv-an-part", "data-id": box.id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d, fill: hatchFill }, this.root);
    this.outlines = new Outlines(doc, this.root, d);
    this.labels = new TweenText(doc, this.root, "rv-label", STYLE.label, env);
    this.subs = new TweenText(doc, this.root, "rv-sublabel", STYLE.sublabel, env);
    this.status = statusSlot(doc, this.root);
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
    this.captions = make(doc, "g", { class: "rv-an-captions" }, parent);
    for (const line of box.lines) {
      const y = line.baseline - STYLE.caption.line / 2;
      const op = OPERATOR_GLYPHS[line.name];
      if (op !== "") {
        const text = make(doc, "text", { class: "rv-an-caption", x: line.opX, y: y + STYLE.caption.line / 2 + baselineOffset(STYLE.caption.size) }, this.captions);
        setText(text, op);
      }
      const caption = make(doc, "text", { class: "rv-an-caption", x: line.captionX, y: y + STYLE.caption.line / 2 + baselineOffset(STYLE.caption.size) }, this.captions);
      setText(caption, layout.captions.find((entry) => entry.name === line.name)?.text ?? model.caption(line.name));
      this.figures.push(new FigureDraw(doc, parent, line, env));
    }
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    const out = [coverOf(this.mark.cover(GLYPH_HALF.mark), t), coverOf(this.badge.cover(), t), coverOf(this.status.cover((key) => GLYPH_HALF.status(key)), t)];
    for (const figure of this.figures) out.push(...figure.covers(t));
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, input: DrawInput): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.captions, f ? f.visible : 1);
    for (const figure of this.figures) figure.draw(input.objects.get(figure.line.id), input.paint.texts.get(figure.line.id));
    if (!f || opacity <= 0) return;
    const r = this.box.rect;
    const off = weight(f.status, "off");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, weight(f.status, "error"));
    this.outlines.draw(f);
    const removed = weight(f.mark, "removed");
    this.labels.draw(f.label, this.box.labelX, this.box.labelY, "start", 1, removed, mixInk(off));
    this.subs.draw(f.sublabel, this.box.labelX, this.box.subY, "start");
    this.status.draw(f.status, { x: r.x, y: r.y, scale: 1 }, input.phase);
    this.mark.draw(f.mark, { x: r.x, y: r.y + r.height, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width, y: r.y, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, RADIUS.body + grow) }));
  }
}

class ReadoutDraw {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly hatch: SVGPathElement;
  private readonly outlines: Outlines;
  private readonly labels: TweenText;
  private readonly values: TweenText;
  private readonly struck: TextBlock;
  private readonly op: SVGTextElement | null;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;

  constructor(doc: Document, parent: Element, readonly box: ReadoutBox, glyph: string | null, hatchFill: string, private readonly env: ViewEnv) {
    const r = box.rect;
    const d = rectPath(r.x, r.y, r.width, r.height, RADIUS.body);
    this.root = make(doc, "g", { class: "rv-an-readout", "data-id": box.id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d, fill: hatchFill }, this.root);
    this.outlines = new Outlines(doc, this.root, d);
    this.labels = new TweenText(doc, this.root, "rv-an-readout-label", STYLE.readoutLabel, env);
    this.values = new TweenText(doc, this.root, "rv-an-readout-value", STYLE.readoutValue, env);
    this.struck = new TextBlock(doc, this.root, "rv-an-old rv-an-old-big", STYLE.readoutValue, env.measure);
    this.op = glyph !== null ? make(doc, "text", { class: "rv-an-readout-op", x: box.opX ?? 0, y: box.valueY + STYLE.readoutValue.line / 2 + baselineOffset(STYLE.readoutValue.size) }, this.root) : null;
    if (this.op && glyph !== null) setText(this.op, glyph);
    this.status = statusSlot(doc, this.root);
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    return [coverOf(this.mark.cover(GLYPH_HALF.mark), t), coverOf(this.badge.cover(), t), coverOf(this.status.cover((key) => GLYPH_HALF.status(key)), t)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, paint: FigureFrame | undefined, phase: number): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const r = this.box.rect;
    const off = weight(f.status, "off");
    const removed = weight(f.mark, "removed");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, weight(f.status, "error"));
    this.outlines.draw(f);
    this.labels.draw(f.label, r.x + L * 1.2, this.box.labelY, "start", 1, removed, mixInk(off));
    const text = paint?.text ?? steady<string | null>(null);
    this.values.draw(text, this.box.right, this.box.valueY, "end", 1, removed, mixInk(off), "—");
    const struck = paint?.struck ?? null;
    const now = text.to ?? "—";
    this.struck.set(struck?.text ?? null, { x: this.box.right - this.env.measure.width(now, STYLE.readoutValue) - L * 1.2, y: this.box.valueY, anchor: "end", width: WIDE, line: STYLE.readoutValue.line });
    this.struck.opacity(struck?.opacity ?? 0);
    this.struck.strike(struck ? 1 : 0);
    if (this.op) setOpacity(this.op, 1);
    this.status.draw(f.status, { x: r.x, y: r.y, scale: 1 }, phase);
    this.mark.draw(f.mark, { x: r.x, y: r.y + r.height, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width, y: r.y, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, RADIUS.body + grow) }));
  }
}

class DecisionDraw {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly hatch: SVGPathElement;
  private readonly fill: SVGPathElement;
  private readonly outlines: Outlines;
  private readonly labels: TweenText;
  private readonly outcomeLabels: TweenText;
  private readonly outcomeSubs: TweenText;
  private readonly question: SVGTextElement;
  private readonly status: GlyphSlot<Status>;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private shown = 0;

  constructor(doc: Document, parent: Element, private readonly rect: Rect, private readonly box: { labelY: number; outcomeY: number; subY: number }, private readonly model: AnModel, hatchFill: string, env: ViewEnv) {
    const d = rectPath(rect.x, rect.y, rect.width, rect.height, RADIUS.body);
    this.root = make(doc, "g", { class: "rv-an-decision", "data-id": model.decisionId ?? "" }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.fill = make(doc, "path", { class: "rv-body", d }, this.root);
    this.hatch = make(doc, "path", { class: "rv-hatch-fill", d, fill: hatchFill }, this.root);
    this.outlines = new Outlines(doc, this.root, d);
    this.labels = new TweenText(doc, this.root, "rv-an-readout-label", STYLE.decisionLabel, env);
    this.outcomeLabels = new TweenText(doc, this.root, "rv-an-outcome", STYLE.outcome, env);
    this.outcomeSubs = new TweenText(doc, this.root, "rv-sublabel", STYLE.sublabel, env);
    this.question = make(doc, "text", { class: "rv-an-question", x: rect.x + rect.width / 2, y: box.outcomeY + STYLE.outcome.line / 2 + baselineOffset(STYLE.outcome.size), "text-anchor": "middle" }, this.root);
    setText(this.question, "?");
    this.status = statusSlot(doc, this.root);
    this.mark = markSlot(doc, this.root);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    return [coverOf(this.mark.cover(GLYPH_HALF.mark), t), coverOf(this.badge.cover(), t), coverOf(this.status.cover((key) => GLYPH_HALF.status(key)), t)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, outcome: Tween<string | null> | undefined, phase: number): void {
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const r = this.rect;
    const cx = r.x + r.width / 2;
    const off = weight(f.status, "off");
    setOpacity(this.fill, 1 - off);
    setOpacity(this.hatch, weight(f.status, "error"));
    this.outlines.draw(f);
    this.labels.draw(f.label, cx, this.box.labelY, "middle", 1, weight(f.mark, "removed"), mixInk(off));
    const tw = outcome ?? steady<string | null>(null);
    const labelOf = (id: string | null) => (id === null ? null : (this.model.outcome(id)?.label ?? null));
    const subOf = (id: string | null) => (id === null ? null : (this.model.outcome(id)?.sublabel ?? null));
    this.outcomeLabels.draw(tween(labelOf(tw.from), labelOf(tw.to), tw.p), cx, this.box.outcomeY, "middle");
    this.outcomeSubs.draw(tween(subOf(tw.from), subOf(tw.to), tw.p), cx, this.box.subY, "middle");
    setOpacity(this.question, weight(tw, null));
    this.status.draw(f.status, { x: r.x, y: r.y, scale: 1 }, phase);
    this.mark.draw(f.mark, { x: r.x, y: r.y + r.height, scale: 1 }, 0);
    this.badge.draw(f.badge, { x: r.x + r.width, y: r.y, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, RADIUS.body + grow) }));
  }
}

class GhostDraw {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly labels: TweenText;
  private readonly subs: TweenText;
  private readonly top: number;

  constructor(doc: Document, parent: Element, readonly rect: Rect, id: string, env: ViewEnv) {
    this.root = make(doc, "g", { class: "rv-an-ghost", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    make(doc, "rect", { class: "rv-an-ghost-box", x: rect.x, y: rect.y, width: rect.width, height: rect.height, rx: RADIUS.ghost }, this.root);
    const word = new TextBlock(doc, this.root, "rv-an-ghost-word", STYLE.ghostWord, env.measure);
    const lines = Math.round((rect.height - 2.4 * L) / (U.line * L));
    this.top = rect.y + (rect.height - STYLE.ghostWord.line - STYLE.ghost.line * (lines - 1)) / 2;
    word.set("otherwise", { x: rect.x + rect.width / 2, y: this.top, anchor: "middle", width: rect.width, line: STYLE.ghostWord.line });
    this.labels = new TweenText(doc, this.root, "rv-an-ghost-label", STYLE.ghost, env, rect.width - 8);
    this.subs = new TweenText(doc, this.root, "rv-an-ghost-label", STYLE.ghost, env, rect.width - 8);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = shown(f);
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const r = this.rect;
    const cx = r.x + r.width / 2;
    this.labels.draw(f.label, cx, this.top + STYLE.ghostWord.line, "middle");
    this.subs.draw(f.sublabel, cx, this.top + STYLE.ghostWord.line + STYLE.ghost.line, "middle");
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, RADIUS.ghost + grow) }));
  }
}

interface Slot {
  figure: string | null;
  total: boolean;
  elements: SVGTextElement[];
  item: Extract<MathItem, { kind: "text" }>;
  box: SVGRectElement | null;
}

class RowDraw {
  readonly root: SVGGElement;
  private readonly slots: Slot[] = [];
  private readonly statics: { el: SVGElement; owner: string | null }[] = [];

  constructor(doc: Document, parent: Element, row: MathRow, private readonly origin: Point, cls: string) {
    this.root = make(doc, "g", { class: cls }, parent);
    for (const item of row.items) this.add(doc, item);
  }

  private add(doc: Document, item: MathItem): void {
    const o = this.origin;
    if (item.kind === "bar") {
      const el = make(doc, "rect", { class: "rv-an-bar", x: o.x + item.x * L, y: o.y + item.y * L - 0.75, width: item.w * L, height: 1.5 }, this.root);
      this.statics.push({ el, owner: item.owner });
      return;
    }
    if (item.kind === "paren") {
      const x = o.x + item.x * L;
      const y0 = o.y + item.y * L;
      const h = item.h * L;
      const dir = item.side === "left" ? 1 : -1;
      const base = item.side === "left" ? x + 0.4 * L : x;
      const el = make(doc, "path", { class: "rv-an-paren", d: `M${round(base)} ${round(y0)}Q${round(base - dir * 0.35 * L)} ${round(y0 + h / 2)} ${round(base)} ${round(y0 + h)}` }, this.root);
      this.statics.push({ el, owner: item.owner });
      return;
    }
    const size = item.style === "script" || item.style === "scriptItalic" ? 0.9 * L : 1.25 * L;
    const x = o.x + item.x * L;
    const y = o.y + item.y * L + baselineOffset(size);
    const dynamic = item.slot !== null;
    const count = dynamic ? 2 : 1;
    const elements: SVGTextElement[] = [];
    let box: SVGRectElement | null = null;
    if (item.result) box = make(doc, "rect", { class: "rv-an-result-box", x: x - 0.4 * L, y: o.y + (item.y - 1.1) * L, width: item.w * L + 0.8 * L, height: 2.2 * L, rx: 6 }, this.root);
    for (let i = 0; i < count; i++) {
      const centred = item.result;
      const el = make(doc, "text", { class: `rv-an-${item.style === "mathItalic" ? "math-i" : item.style === "script" ? "script" : item.style === "scriptItalic" ? "script-i" : item.style === "mathResult" ? "math-result" : "math"}`, x: centred ? x + (item.w * L) / 2 : x, y, "text-anchor": centred ? "middle" : "start" }, this.root);
      if (!dynamic) setText(el, item.text);
      elements.push(el);
    }
    if (dynamic) this.slots.push({ figure: item.slot !== null && "figure" in item.slot ? item.slot.figure : null, total: item.slot !== null && "total" in item.slot, elements, item, box });
    else this.statics.push({ el: elements[0] as SVGTextElement, owner: item.owner });
  }

  draw(opacityOf: (owner: string | null) => number, texts: (id: string | null) => Tween<string | null>, totalId: string | null, scale: number): void {
    for (const entry of this.statics) setOpacity(entry.el, opacityOf(entry.owner) * scale);
    for (const slot of this.slots) {
      const tw = texts(slot.total ? totalId : slot.figure);
      const own = opacityOf(slot.item.owner) * scale;
      if (slot.box) setOpacity(slot.box, own);
      pair(tw).forEach(([value, share], i) => {
        const el = slot.elements[i];
        if (!el) return;
        setText(el, value ?? "—");
        setOpacity(el, share * own);
      });
    }
  }
}

class RuleDraw {
  readonly root: SVGGElement;
  private readonly under: SVGGElement;
  private readonly over: SVGGElement;
  private readonly rings: RingSet;
  private readonly caption: TweenText | null;
  private readonly symbolic: RowDraw;
  private readonly evaluated: RowDraw | null;
  private readonly bar: SVGRectElement | null;
  private readonly mark: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  private readonly terms = new Map<string, { group: SVGGElement; rect: Rect; outlines: Outlines; mark: GlyphSlot<Mark>; rings: RingSet }>();
  private shown = 0;

  constructor(doc: Document, parent: Element, private readonly layout: AnLayout, private readonly model: AnModel, env: ViewEnv) {
    const rule = layout.rule as NonNullable<AnLayout["rule"]>;
    this.root = make(doc, "g", { class: "rv-an-rule", "data-id": model.ruleId ?? "" }, parent);
    this.under = make(doc, "g", {}, this.root);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.under));
    this.caption = rule.caption ? new TweenText(doc, this.root, "rv-an-rule-caption", STYLE.rule, env) : null;
    this.bar = rule.bar ? make(doc, "rect", { class: "rv-an-rule-bar", x: rule.bar.x, y: rule.bar.y, width: rule.bar.width, height: rule.bar.height, rx: 2 }, this.under) : null;
    this.symbolic = new RowDraw(doc, this.root, rule.symbolic.row, rule.symbolic.origin, "rv-an-row");
    this.evaluated = rule.evaluated ? new RowDraw(doc, this.root, rule.evaluated.row, rule.evaluated.origin, "rv-an-row rv-an-evaluated") : null;
    this.over = make(doc, "g", {}, this.root);
    this.mark = markSlot(doc, this.over);
    this.badge = new BadgeSlot(doc, this.over, env);
    for (const [id, rect] of layout.terms) {
      const group = make(doc, "g", { class: "rv-an-term", "data-id": id }, this.root);
      const d = rectPath(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, RADIUS.term);
      this.terms.set(id, { group, rect, outlines: new Outlines(doc, group, d, "rv-an-mark"), mark: markSlot(doc, group), rings: new RingSet(doc, group) });
    }
  }

  covers(t: Transform): Cover[] {
    if (this.shown <= 0) return [];
    const out = [coverOf(this.mark.cover(GLYPH_HALF.mark), t), coverOf(this.badge.cover(), t)];
    return out.filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, input: DrawInput): void {
    const rule = this.layout.rule as NonNullable<AnLayout["rule"]>;
    const opacity = shown(f);
    this.shown = opacity;
    setOpacity(this.root, f ? f.visible : 1);
    if (!f || f.visible <= 0) return;
    const ruleOpacity = dimOpacity(f);
    setOpacity(this.under, ruleOpacity);
    setOpacity(this.over, ruleOpacity);
    if (this.caption && rule.caption) this.caption.draw(f.label, rule.caption.x, rule.caption.y, "start", ruleOpacity, weight(f.mark, "removed"), null, this.model.rule?.label ?? null);
    if (this.bar) {
      setOpacity(this.bar, weight(f.mark, "added") + weight(f.mark, "changed") + weight(f.mark, "removed") > 0 ? 1 : 0);
      setAttr(this.bar, "class", `rv-an-rule-bar${weight(f.mark, "removed") > 0.5 ? " rv-m-removed" : weight(f.mark, "changed") > 0.5 ? " rv-m-changed" : ""}`);
    }
    const opacityOf = (owner: string | null): number => {
      if (owner === null || owner === this.model.ruleId) return ruleOpacity;
      const own = input.objects.get(owner);
      return own ? own.visible * dimOpacity(own) : 0;
    };
    const texts = (id: string | null): Tween<string | null> => (id === null ? steady<string | null>(null) : (input.paint.texts.get(id)?.text ?? steady<string | null>(null)));
    this.symbolic.draw(opacityOf, texts, this.model.totalId, 1);
    this.evaluated?.draw(opacityOf, texts, this.model.totalId, input.paint.evaluated.get(this.model.ruleId ?? "") ?? 0);
    this.mark.draw(f.mark, { x: rule.rect.x, y: rule.rect.y + rule.rect.height, scale: 0.8 }, 0);
    this.badge.draw(f.badge, { x: rule.badge.x, y: rule.badge.y, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(rule.rect.x - grow, rule.rect.y - grow, rule.rect.width + 2 * grow, rule.rect.height + 2 * grow, 6 + grow) }));
    for (const [id, term] of this.terms) {
      const own = input.objects.get(id);
      if (!own) continue;
      setOpacity(term.group, own.visible * dimOpacity(own));
      term.outlines.draw(own);
      term.mark.draw(own.mark, { x: term.rect.x - 2, y: term.rect.y + term.rect.height + 2, scale: 0.55 }, 0);
      term.rings.draw(own.pulses, (grow) => ({ d: rectPath(term.rect.x - 2 - grow / 2, term.rect.y - 2 - grow / 2, term.rect.width + 4 + grow, term.rect.height + 4 + grow, RADIUS.term + grow / 2) }));
    }
  }
}

export class AnatomyDraw {
  readonly root: SVGGElement;
  private readonly card: CardDraw;
  private readonly parts: PartDraw[] = [];
  private readonly readouts = new Map<string, ReadoutDraw>();
  private readonly rule: RuleDraw | null;
  private readonly decision: DecisionDraw | null;
  private readonly ghosts = new Map<string, GhostDraw>();
  private readonly across: ArrowDraw | null;
  private readonly down: ArrowDraw | null;

  constructor(
    doc: Document,
    parent: Element,
    readonly layout: AnLayout,
    private readonly model: AnModel,
    env: ViewEnv,
    hatchFill: string,
  ) {
    this.root = make(doc, "g", { class: "rv-an" }, parent);
    this.card = new CardDraw(doc, this.root, layout, env);
    setAttr(this.card.root, "data-id", model.wholeId);
    this.across = layout.across ? new ArrowDraw(doc, this.root, layout.across.a, layout.across.b) : null;
    this.down = layout.down ? new ArrowDraw(doc, this.root, layout.down.a, layout.down.b) : null;
    for (const id of model.parts) {
      const box = layout.parts.get(id);
      if (box) this.parts.push(new PartDraw(doc, this.root, box, hatchFill, env, layout, model));
    }
    this.rule = layout.rule ? new RuleDraw(doc, this.root, layout, model, env) : null;
    for (const [id, box] of layout.readouts) {
      const threshold = id === model.thresholdId;
      this.readouts.set(id, new ReadoutDraw(doc, this.root, box, threshold ? OP_GLYPH[model.threshold?.op ?? ">="] : null, hatchFill, env));
    }
    this.decision = layout.decision ? new DecisionDraw(doc, this.root, layout.decision.rect, layout.decision, model, hatchFill, env) : null;
    for (const [id, rect] of layout.ghosts) this.ghosts.set(id, new GhostDraw(doc, this.root, rect, id, env));
  }

  covers(t: Transform = { x: 0, y: 0, k: 1 }): Cover[] {
    const out: Cover[] = [...this.card.covers(t)];
    for (const part of this.parts) out.push(...part.covers(t));
    for (const readout of this.readouts.values()) out.push(...readout.covers(t));
    if (this.rule) out.push(...this.rule.covers(t));
    if (this.decision) out.push(...this.decision.covers(t));
    return out;
  }

  draw(input: DrawInput): void {
    const model = this.model;
    const objects = input.objects;
    const card = objects.get(model.wholeId);
    if (card) this.card.draw(card, input.phase);
    const arrowOpacity = (a: string | null, b: string | null): number => {
      const fa = frameOf(input, a);
      const fb = frameOf(input, b);
      if (!fa || !fb) return 0;
      return Math.min(fa.visible, fb.visible) * Math.min(dimOpacity(fa), dimOpacity(fb));
    };
    this.across?.draw(arrowOpacity(model.storedId, model.totalId));
    this.down?.draw(arrowOpacity(model.totalId ?? model.storedId, model.decisionId));
    for (const part of this.parts) part.draw(objects.get(part.box.id), input);
    this.rule?.draw(frameOf(input, model.ruleId), input);
    for (const [id, readout] of this.readouts) readout.draw(objects.get(id), input.paint.texts.get(id), input.phase);
    this.decision?.draw(frameOf(input, model.decisionId), model.decisionId !== null ? input.paint.outcomes.get(model.decisionId) : undefined, input.phase);
    for (const [id, ghost] of this.ghosts) ghost.draw(objects.get(id));
  }
}
