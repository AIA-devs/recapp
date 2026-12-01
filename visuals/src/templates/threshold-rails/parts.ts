import { mix, type Tween } from "../../core/frame.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { Mark } from "../../core/schema.js";
import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import { BADGE, BadgeSlot, dimOpacity, GLYPH_HALF, pair, rectPath, RingSet, weight, badgeWidthFor, type GlyphSlot } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import { markClass, markSlot, midInk } from "../chart/parts.js";
import type { ColumnFrame } from "./frame.js";
import { BOX, TR_TEXT, type ColumnBox, type GhostBox, type RailBox, type TrLayout } from "./layout.js";
import type { TrModel } from "./model.js";

const POINT = 4.5;
const RING = 8.5;

interface Bars {
  el: SVGLineElement;
  mark: Mark | null | undefined;
}

function bars(doc: Document, parent: Element): Bars[] {
  return [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-tr-bar" }, parent), mark: undefined }));
}

function drawBars(list: Bars[], tw: Tween<Mark | null>, x1: number, y: number, x2: number): void {
  pair(tw).forEach(([mark, share], i) => {
    const bar = list[i];
    if (!bar) return;
    if (bar.mark !== mark) {
      bar.mark = mark;
      setAttr(bar.el, "class", markClass("rv-tr-bar", mark));
    }
    setAttr(bar.el, "x1", x1);
    setAttr(bar.el, "x2", x2);
    setAttr(bar.el, "y1", y);
    setAttr(bar.el, "y2", y);
    setOpacity(bar.el, mark === null ? 0 : share);
  });
}

function circlePath(x: number, y: number, r: number): string {
  return `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(2 * r)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-2 * r)} 0Z`;
}

interface Shares {
  filled: number;
  hollow: number;
  standing: number;
  out: number;
  kept: number;
  reset: number;
  applied: (rail: string) => number;
}

export function sharesOf(frame: ColumnFrame | undefined): Shares {
  const entries = frame ? (frame.then ? [[frame.now, frame.p] as const, [frame.then, 1 - frame.p] as const] : [[frame.now, 1] as const]) : [];
  const sum = (test: (look: ColumnFrame["now"]) => boolean) => entries.reduce((total, [look, amount]) => total + (test(look) ? amount : 0), 0);
  return {
    filled: sum((look) => look.meets === true),
    hollow: sum((look) => look.meets === false),
    standing: sum((look) => look.standing),
    out: sum((look) => !look.standing),
    kept: sum((look) => look.carried === "kept"),
    reset: sum((look) => look.carried === "reset"),
    applied: (rail) => sum((look) => look.applied === rail),
  };
}

export class AxesView {
  readonly root: SVGGElement;

  constructor(doc: Document, parent: Element, layout: TrLayout, scene: { y: { label: string }; x?: { label: string } }, zero: number) {
    this.root = make(doc, "g", { class: "rv-tr-axes" }, parent);
    const { area } = layout;
    make(doc, "line", { class: "rv-tr-axis", x1: area.x, x2: area.x, y1: area.y, y2: area.y + area.height }, this.root);
    for (const tick of layout.ticks) {
      make(doc, "line", { class: "rv-tr-axis", x1: area.x - BOX.tickLength, x2: area.x, y1: tick.y, y2: tick.y }, this.root);
      const text = make(doc, "text", { class: "rv-tr-tick rv-mono", x: area.x - BOX.tickGap, y: tick.y + baselineOffset(TR_TEXT.tick.size), "text-anchor": "end" }, this.root);
      text.textContent = tick.text;
    }
    make(doc, "line", { class: "rv-tr-baseline", x1: area.x, x2: area.x + area.width, y1: zero, y2: zero }, this.root);
    const y = make(doc, "text", { class: "rv-tr-axis-label", x: layout.yLabel.x, y: layout.yLabel.y + baselineOffset(TR_TEXT.yLabel.size), "text-anchor": "start" }, this.root);
    y.textContent = scene.y.label;
    if (scene.x && layout.xLabel) {
      const x = make(doc, "text", { class: "rv-tr-axis-label rv-tr-x-label", x: layout.xLabel.x, y: layout.xLabel.y + baselineOffset(TR_TEXT.xLabel.size), "text-anchor": "middle" }, this.root);
      x.textContent = scene.x.label;
    }
    const word = make(doc, "text", { class: "rv-tr-standing-word", x: layout.standingWord.x, y: layout.standingWord.y + baselineOffset(TR_TEXT.standingWord.size), "text-anchor": "end" }, this.root);
    word.textContent = "standing";
  }
}

export class ColumnView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly segments = new Map<string, { halo: SVGLineElement; line: SVGLineElement }>();
  private readonly filled: SVGCircleElement | null = null;
  private readonly hollow: SVGCircleElement | null = null;
  private readonly pointRings: SVGPathElement[] = [];
  private readonly barGlyph: GlyphSlot<Mark>;
  private readonly pointGlyph: GlyphSlot<Mark>;
  private readonly bars: Bars[];
  private readonly labels: TextBlock[];
  private readonly badge: BadgeSlot;
  private readonly cells: { out: SVGGElement; inn: SVGGElement };
  private readonly kept: SVGTextElement | null = null;
  private readonly reset: SVGTextElement | null = null;
  private labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: ColumnBox,
    layout: TrLayout,
    railIds: readonly string[],
    standing: { in: string; out: string },
    failed: string | null,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-tr-column", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    const { x, width } = box;
    for (const rail of railIds) {
      const y = layout.rails.get(rail)?.y ?? 0;
      const halo = make(doc, "line", { class: "rv-tr-segment-halo", x1: x + BOX.segmentInset, x2: x + width - BOX.segmentInset, y1: y, y2: y }, this.root);
      const line = make(doc, "line", { class: "rv-tr-segment", x1: x + BOX.segmentInset, x2: x + width - BOX.segmentInset, y1: y, y2: y }, this.root);
      this.segments.set(rail, { halo, line });
    }
    const point = box.point;
    if (point) {
      this.pointRings = [0, 1].map(() => make(doc, "path", { class: "rv-tr-mark-ring", d: circlePath(point.x, point.y, RING) }, this.root));
      this.hollow = make(doc, "circle", { class: "rv-tr-point-hollow", cx: point.x, cy: point.y, r: POINT }, this.root);
      this.filled = make(doc, "circle", { class: "rv-tr-point-filled", cx: point.x, cy: point.y, r: POINT }, this.root);
      const label = make(doc, "text", { class: "rv-tr-value rv-mono", x: (box.value?.rect.x ?? point.x) + (box.value?.rect.width ?? 0) / 2, y: (box.value?.rect.y ?? 0) + TR_TEXT.value.line / 2 + baselineOffset(TR_TEXT.value.size), "text-anchor": "middle" }, this.root);
      label.textContent = box.value?.text ?? "";
    }
    const gap = box.failed;
    if (gap && failed !== null) {
      this.pointRings = [0, 1].map(() => make(doc, "path", { class: "rv-tr-mark-ring", d: circlePath(box.centre, gap.glyphY, BOX.disc + 3) }, this.root));
      const disc = make(doc, "g", { class: "rv-tr-gap" }, this.root);
      make(doc, "circle", { class: "rv-chip-strong", cx: box.centre, cy: gap.glyphY, r: BOX.disc }, disc);
      make(doc, "path", { class: "rv-glyph-paper", d: `M${round(box.centre - 3)} ${round(gap.glyphY - 3)}l6 6M${round(box.centre + 3)} ${round(gap.glyphY - 3)}l-6 6` }, disc);
      const block = new TextBlock(doc, this.root, "rv-tr-error", TR_TEXT.error, env.measure);
      block.set(failed, { x: box.centre, y: gap.errorTop, anchor: "middle", width: box.width - BOX.pad, line: TR_TEXT.error.line });
      const carried = (word: string) => {
        const text = make(doc, "text", { class: "rv-tr-carried", x: box.centre, y: gap.carriedTop + TR_TEXT.carried.line / 2 + baselineOffset(TR_TEXT.carried.size), "text-anchor": "middle" }, this.root);
        text.textContent = word;
        return text;
      };
      this.kept = carried("standing kept");
      this.reset = carried("standing reset");
    }
    this.cells = { out: this.cell(doc, standing.out, "rv-tr-cell-out", "rv-tr-cell-out-word"), inn: this.cell(doc, standing.in, "rv-tr-cell-in", "rv-tr-cell-in-word") };
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tr-label", TR_TEXT.axisLabel, env.measure));
    this.bars = bars(doc, this.root);
    this.barGlyph = markSlot(doc, this.root, true);
    this.pointGlyph = markSlot(doc, this.root, true);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  private cell(doc: Document, word: string, boxClass: string, textClass: string): SVGGElement {
    const group = make(doc, "g", {}, this.root);
    const { band } = this.box;
    make(doc, "rect", { class: boxClass, x: band.x, y: band.y, width: band.width, height: band.height }, group);
    const text = make(doc, "text", { class: textClass, x: this.box.centre, y: band.y + band.height / 2 + baselineOffset(TR_TEXT.standing.size), "text-anchor": "middle" }, group);
    text.textContent = word;
    return group;
  }

  labelRect(): Rect {
    const w = Math.max(1, this.labelWidth);
    return { x: this.box.centre - w / 2, y: this.box.labelY - TR_TEXT.axisLabel.line / 2, width: w, height: TR_TEXT.axisLabel.line };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.barGlyph.cover(GLYPH_HALF.mark), this.pointGlyph.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  badgeRect(badge: string): Rect {
    const w = badgeWidthFor(badge, this.env.measure);
    return { x: this.box.centre - w / 2, y: this.box.badgeY - BADGE.height / 2, width: w, height: BADGE.height };
  }

  draw(f: ObjectFrame | undefined, column: ColumnFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const share = sharesOf(column);
    const { box } = this;
    for (const [rail, parts] of this.segments) {
      const amount = share.applied(rail);
      setOpacity(parts.halo, amount);
      setOpacity(parts.line, amount);
    }
    if (this.filled && this.hollow) {
      setOpacity(this.filled, share.filled);
      setOpacity(this.hollow, share.hollow);
    }
    if (this.kept && this.reset) {
      setOpacity(this.kept, share.kept);
      setOpacity(this.reset, share.reset);
    }
    setOpacity(this.cells.inn, share.standing);
    setOpacity(this.cells.out, share.out);
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, amount], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: box.centre, y: box.labelY - TR_TEXT.axisLabel.line / 2, anchor: "middle", width: 1e5, line: TR_TEXT.axisLabel.line });
      block.opacity(amount);
      block.strike(removed);
      block.fill(midInk(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    const label = this.labelRect();
    const barY = box.labelRow.y + box.labelRow.height - 1.5;
    drawBars(this.bars, f.mark, label.x - 4, barY, label.x + label.width + 4);
    this.barGlyph.draw(f.mark, { x: label.x - 10, y: barY, scale: 0.8 }, 0);
    const centre = box.point ?? { x: box.centre, y: box.failed?.glyphY ?? box.centre };
    pair(f.mark).forEach(([mark, amount], i) => {
      const ring = this.pointRings[i];
      if (!ring) return;
      setAttr(ring, "class", markClass("rv-tr-mark-ring", mark));
      setOpacity(ring, mark === null ? 0 : amount);
    });
    const place = box.value?.place;
    const glyph = box.point ? { x: centre.x + (place === "right" || place === "upper-right" || place === "lower-right" ? -11 : 11), y: centre.y + (place === "below" || place === "lower-left" || place === "lower-right" ? -11 : 11) } : { x: centre.x + 14, y: centre.y };
    this.pointGlyph.draw(f.mark, { ...glyph, scale: 0.8 }, 0);
    const text = f.badge.to ?? f.badge.from;
    const w = text === null ? 0 : badgeWidthFor(text, this.env.measure);
    this.badge.draw(f.badge, { x: box.centre + w / 2 - BADGE.overhang, y: box.badgeY, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: circlePath(centre.x, centre.y, (box.point ? POINT : BOX.disc) + grow) }));
  }
}

export class LinkView {
  readonly el: SVGLineElement;

  constructor(
    doc: Document,
    parent: Element,
    readonly from: ColumnBox,
    readonly to: ColumnBox,
  ) {
    const a = from.point;
    const b = to.point;
    this.el = make(doc, "line", { class: "rv-tr-link", x1: a?.x ?? 0, y1: a?.y ?? 0, x2: b?.x ?? 0, y2: b?.y ?? 0 }, parent);
  }

  draw(a: ObjectFrame | undefined, b: ObjectFrame | undefined): void {
    const visible = Math.min(a?.visible ?? 0, b?.visible ?? 0);
    setOpacity(this.el, visible * dimOpacity({ visible, dim: Math.max(a?.dim ?? 0, b?.dim ?? 0) }));
  }
}

export class RailView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly lines: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  labelWidth = 0;
  private shown = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: RailBox,
    readonly line: { x1: number; x2: number },
    private readonly env: ViewEnv,
    private readonly words: (label: string) => string,
  ) {
    this.root = make(doc, "g", { class: "rv-tr-rail", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    this.lines = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-tr-rail-line", x1: line.x1, x2: line.x2, y1: box.y, y2: box.y }, this.root), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tr-rail-label", TR_TEXT.rail, env.measure));
    this.glyph = markSlot(doc, this.root, true);
    this.badge = new BadgeSlot(doc, this.root, env);
  }

  labelRect(): Rect {
    const w = Math.max(1, this.labelWidth || this.box.width);
    return { x: this.box.labelX, y: this.box.labelY - TR_TEXT.rail.line / 2, width: w, height: TR_TEXT.rail.line };
  }

  badgeRect(badge: string): Rect {
    return { x: this.labelRect().x + this.labelRect().width + BOX.badgeGap, y: this.box.labelY - BADGE.height / 2, width: badgeWidthFor(badge, this.env.measure), height: BADGE.height };
  }

  covers(): Cover[] {
    if (this.shown <= 0) return [];
    return [this.glyph.cover(GLYPH_HALF.mark), this.badge.cover()].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, share], i) => {
      const line = this.lines[i];
      if (!line) return;
      if (line.mark !== mark) {
        line.mark = mark;
        setAttr(line.el, "class", markClass("rv-tr-rail-line", mark));
      }
      setOpacity(line.el, share);
    });
    const removed = weight(f.mark, "removed");
    const { box } = this;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value === null ? null : this.words(value), { x: box.labelX, y: box.labelY - TR_TEXT.rail.line / 2, anchor: "start", width: 1e5, line: TR_TEXT.rail.line });
      block.opacity(share);
      block.strike(removed);
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    this.glyph.draw(f.mark, { x: box.labelX - 8, y: box.labelY, scale: 0.8 }, 0);
    const r = this.labelRect();
    this.badge.draw(f.badge, { x: r.x + r.width + BOX.badgeGap + BADGE.overhang, y: box.labelY, scale: 1, align: "start" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

export class GhostView {
  readonly root: SVGGElement;
  private readonly rings: RingSet;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: GhostBox,
    env: ViewEnv,
  ) {
    const r = box.rect;
    this.root = make(doc, "g", { class: "rv-tr-ghost", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.root));
    make(doc, "rect", { class: "rv-tr-ghost-box", x: r.x, y: r.y, width: r.width, height: r.height, rx: 8 }, this.root);
    const word = new TextBlock(doc, this.root, "rv-tr-ghost-word", TR_TEXT.ghostWord, env.measure);
    word.set("otherwise", { x: r.x + r.width / 2, y: r.y + BOX.pad / 2 + (BOX.textLine - TR_TEXT.ghostWord.line) / 2, anchor: "middle", width: r.width, line: TR_TEXT.ghostWord.line });
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tr-ghost-label", TR_TEXT.ghost, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-tr-ghost-label", TR_TEXT.ghost, env.measure));
  }

  draw(f: ObjectFrame | undefined): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    setOpacity(this.root, opacity);
    if (!f || opacity <= 0) return;
    const r = this.box.rect;
    const top = r.y + BOX.pad / 2;
    pair(f.label).forEach(([value, share], i) => {
      const block = this.labels[i];
      block?.set(value, { x: r.x + r.width / 2, y: top + BOX.textLine + (BOX.textLine - TR_TEXT.ghost.line) / 2, anchor: "middle", width: r.width - BOX.pad, line: TR_TEXT.ghost.line });
      block?.opacity(value === null ? 0 : share);
    });
    pair(f.sublabel).forEach(([value, share], i) => {
      const block = this.subs[i];
      block?.set(value, { x: r.x + r.width / 2, y: top + 2 * BOX.textLine + (BOX.textLine - TR_TEXT.ghost.line) / 2, anchor: "middle", width: r.width - BOX.pad, line: TR_TEXT.ghost.line });
      block?.opacity(value === null ? 0 : share);
    });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 8 + grow) }));
  }
}

export class CursorView {
  readonly root: SVGGElement;
  private readonly marks: SVGPathElement[];

  constructor(
    doc: Document,
    parent: Element,
    private readonly layout: TrLayout,
    private readonly model: TrModel,
  ) {
    this.root = make(doc, "g", { class: "rv-tr-cursor" }, parent);
    this.marks = [0, 1].map(() => make(doc, "path", { class: "rv-tr-cursor-mark" }, this.root));
  }

  xOf(index: number): number {
    const id = this.model.iterations[index]?.id;
    const column = id === undefined ? undefined : this.layout.columns.get(id);
    return column ? column.centre : this.layout.cursor.startX;
  }

  draw(pieces: readonly { from: number; to: number; u: number; opacity: number }[]): void {
    this.marks.forEach((mark, i) => {
      const piece = pieces[i];
      if (!piece || piece.opacity <= 0) {
        setOpacity(mark, 0);
        return;
      }
      const x = mix(this.xOf(piece.from), this.xOf(piece.to), piece.u);
      const y = this.layout.cursor.y;
      const { half, height } = BOX.cursor;
      setAttr(mark, "d", `M${round(x)} ${round(y - height / 2)}L${round(x + half)} ${round(y + height / 2)}L${round(x - half)} ${round(y + height / 2)}Z`);
      setOpacity(mark, piece.opacity);
    });
  }
}
