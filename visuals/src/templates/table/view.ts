import { HUD } from "../../render/hud-layout.js";
import type { CameraRegion } from "../../core/frame.js";
import { mix } from "../../core/frame.js";
import { MARKS, type Mark } from "../../core/schema.js";
import type { CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { badgeWidthFor, BadgeSlot, dimOpacity, GLYPH_HALF, GlyphSlot, pair, rectPath, RingSet, weight } from "../../render/facts.js";
import { baselineOffset } from "../../render/fonts.js";
import { markGlyph } from "../../render/glyphs.js";
import { make, round, setAttr, setOpacity } from "../../render/svg.js";
import { TextBlock } from "../../render/text.js";
import type { TableEngine } from "./engine.js";
import type { CellFrame, ObjectFrame, TableFrame } from "./frame.js";
import { BOX, layoutAspect, TABLE_TEXT, TableSizes, valueRoom, valueStyle, valueText, valueWidth, type ColumnBox, type RowBox, type TableBox, type TableLayout } from "./layout.js";
import { cellId, type TableModel } from "./model.js";
import type { TableState } from "./state.js";
import type { CellValue } from "./types.js";

const CELL = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 } as const;
const CAMERA_ROOM = 6;
const ANCHOR_ROOM = HUD.textAnchorRoom;
const GLYPH_R = 8;

function markGlyphs(doc: Document, parent: Element): GlyphSlot<Mark> {
  return new GlyphSlot<Mark>(doc, parent, MARKS, (d, key) => ({ element: markGlyph(d, key), dots: [] }));
}

function midFill(amount: number): string | null {
  return amount > 0 ? `color-mix(in srgb, var(--rv-text-3) ${round(amount * 100)}%, var(--rv-text))` : null;
}

function markClass(base: string, mark: Mark | null): string {
  return mark ? `${base} rv-m-${mark}` : base;
}

class ValueText {
  readonly root: SVGGElement;
  private readonly text: SVGTextElement;
  private readonly strike: SVGLineElement;
  private value: CellValue | undefined = undefined;
  private shown = "";
  width = 0;

  constructor(
    doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", {}, parent);
    this.text = make(doc, "text", { class: "rv-table-value rv-mono" }, this.root);
    this.strike = make(doc, "line", { class: "rv-strike" }, this.root);
  }

  draw(value: CellValue | undefined, x: number, y: number, anchor: "start" | "end", opacity: number, struck: number): void {
    if (value === undefined || opacity <= 0) {
      setOpacity(this.root, 0);
      return;
    }
    if (!Object.is(value, this.value) || this.shown === "") {
      this.value = value;
      this.shown = valueText(value);
      this.text.textContent = this.shown;
      setAttr(this.text, "class", value === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono");
      this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, valueStyle(value));
    }
    setAttr(this.text, "x", x);
    setAttr(this.text, "y", y + baselineOffset(valueStyle(value).size));
    setAttr(this.text, "text-anchor", anchor);
    setAttr(this.text, "style", value === null ? null : midFill(struck) === null ? null : `fill: ${midFill(struck) ?? ""}`);
    const x0 = anchor === "start" ? x : x - this.width;
    setAttr(this.strike, "x1", x0 - 1);
    setAttr(this.strike, "x2", x0 + this.width + 1);
    setAttr(this.strike, "y1", y + 0.5);
    setAttr(this.strike, "y2", y + 0.5);
    setOpacity(this.strike, this.width > 0 ? struck : 0);
    setOpacity(this.root, opacity);
  }
}

class CellView {
  readonly root: SVGGElement;
  private readonly ringRoot: SVGGElement;
  private readonly rings: RingSet;
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly value: ValueText;
  private readonly olds: ValueText[] = [];
  private readonly oldLayer: SVGGElement;
  private readonly glyph: GlyphSlot<Mark>;

  constructor(
    private readonly doc: Document,
    parent: Element,
    ringParent: Element,
    readonly id: string,
    readonly rect: Rect,
    readonly align: "left" | "right",
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-table-cell", "data-id": id }, parent);
    this.ringRoot = make(doc, "g", {}, ringParent);
    this.rings = new RingSet(doc, this.ringRoot);
    const inner = inflate(rect, -CELL.inset);
    const d = rectPath(inner.x, inner.y, inner.width, inner.height, CELL.radius);
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-table-cellmark", d }, this.root), mark: undefined }));
    this.oldLayer = make(doc, "g", {}, this.root);
    this.value = new ValueText(doc, this.root, env);
    this.glyph = markGlyphs(doc, this.root);
  }

  alignedX(): number {
    return this.align === "right" ? this.rect.x + this.rect.width - BOX.padX : this.rect.x + BOX.padX;
  }

  sideX(newRoom: number): number {
    const gap = newRoom > 0 ? newRoom + BOX.oldGap : 0;
    return this.align === "right" ? this.alignedX() - gap : this.alignedX() + gap;
  }

  private shown = 0;

  covers(): Cover[] {
    return [this.glyph.cover(GLYPH_HALF.mark, 0, 0, this.shown)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, c: CellFrame | undefined): void {
    const opacity = f && c ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.ringRoot, opacity);
    if (!f || !c || opacity <= 0) return;
    const anchor = this.align === "right" ? "end" : "start";
    const y = this.rect.y + this.rect.height / 2;
    const x = this.alignedX();
    this.value.draw(c.value, x, y, anchor, c.valueIn, c.struck);
    const room = (value: CellValue | undefined) => (value === undefined ? 0 : valueRoom(value, this.env.measure));
    const span = (start: number, width: number): [number, number] => (anchor === "end" ? [start - width, start] : [start, start + width]);
    const placed = c.olds.map((piece) => ({ piece, at: mix(x, this.sideX(room(piece.beside)), piece.place), width: valueWidth(piece.value, this.env.measure) }));
    const others = [
      { extent: span(x, c.value === undefined ? 0 : valueWidth(c.value, this.env.measure)), opacity: c.valueIn },
      ...placed.filter((p) => !p.piece.leaving).map((p) => ({ extent: span(p.at, p.width), opacity: p.piece.opacity })),
    ];
    while (this.olds.length < placed.length) this.olds.push(new ValueText(this.doc, this.oldLayer, this.env));
    this.olds.forEach((view, i) => {
      const entry = placed[i];
      if (!entry) {
        view.draw(undefined, 0, 0, anchor, 0, 0);
        return;
      }
      let opacity = entry.piece.opacity;
      if (entry.piece.leaving) {
        const own = span(entry.at, entry.width);
        for (const other of others) {
          if (other.opacity <= 0 || other.extent[1] <= other.extent[0]) continue;
          const distance = Math.max(own[0] - other.extent[1], other.extent[0] - own[1], 0);
          opacity *= Math.max(0, 1 - CELL.giveWay * other.opacity * (1 - Math.min(1, distance / BOX.oldGap)));
        }
      }
      view.draw(entry.piece.value, entry.at, y, anchor, opacity, Math.max(entry.piece.struck, c.struck));
    });
    pair(c.own).forEach(([mark, amount], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-table-cellmark", mark));
      }
      setOpacity(outline.el, mark === null ? 0 : amount * c.ownShare);
    });
    this.glyph.draw(c.own, { x: this.rect.x + CELL.inset, y: this.rect.y + this.rect.height - CELL.inset, scale: CELL.glyphScale }, 0);
    setOpacity(this.glyph.group, c.ownShare);
    const inner = inflate(this.rect, -CELL.inset);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(inner.x - grow, inner.y - grow, inner.width + 2 * grow, inner.height + 2 * grow, CELL.radius + grow) }));
  }
}

class RowView {
  readonly root: SVGGElement;
  private readonly ringRoot: SVGGElement;
  private readonly rings: RingSet;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly glyph: GlyphSlot<Mark>;

  constructor(
    doc: Document,
    parent: Element,
    ringParent: Element,
    readonly id: string,
    private readonly table: TableBox,
    readonly box: RowBox,
  ) {
    this.root = make(doc, "g", { class: "rv-table-row", "data-id": id }, parent);
    this.ringRoot = make(doc, "g", {}, ringParent);
    this.rings = new RingSet(doc, this.ringRoot);
    const x = table.x + BOX.gutter / 2;
    const y = table.y + box.y;
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-table-bar", x1: x, x2: x, y1: y + 1, y2: y + BOX.row - 1 }, this.root), mark: undefined }));
    this.glyph = markGlyphs(doc, this.root);
  }

  rect(width: number): Rect {
    return { x: this.table.x, y: this.table.y + this.box.y, width, height: BOX.row };
  }

  private shown = 0;

  covers(): Cover[] {
    return [this.glyph.cover(GLYPH_HALF.mark, 0, 0, this.shown)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, width: number): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.ringRoot, opacity);
    if (!f || opacity <= 0) return;
    pair(f.mark).forEach(([mark, amount], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-table-bar", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : amount);
    });
    this.glyph.draw(f.mark, { x: this.table.x + BOX.gutter / 2, y: this.table.y + this.box.y + BOX.row / 2, scale: 1 }, 0);
    const r = this.rect(width);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

class ColumnView {
  readonly root: SVGGElement;
  private readonly ringRoot: SVGGElement;
  private readonly rings: RingSet;
  private readonly bars: { el: SVGLineElement; mark: Mark | null | undefined }[];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly labels: TextBlock[];
  private readonly subs: TextBlock[];
  labelWidth = 0;
  subWidth = 0;

  constructor(
    doc: Document,
    parent: Element,
    ringParent: Element,
    readonly id: string,
    private readonly table: TableBox,
    readonly box: ColumnBox,
    env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-table-column", "data-id": id }, parent);
    this.ringRoot = make(doc, "g", {}, ringParent);
    this.rings = new RingSet(doc, this.ringRoot);
    const y = table.y + BOX.title + BOX.barTop;
    const x0 = table.x + box.x + 4;
    const x1 = table.x + box.x + box.width - 4;
    this.bars = [0, 1].map(() => ({ el: make(doc, "line", { class: "rv-table-bar", x1: x0, x2: x1, y1: y, y2: y }, this.root), mark: undefined }));
    this.glyph = markGlyphs(doc, this.root);
    this.labels = [0, 1].map(() => new TextBlock(doc, this.root, "rv-table-col", TABLE_TEXT.column, env.measure));
    this.subs = [0, 1].map(() => new TextBlock(doc, this.root, "rv-table-sub rv-mono", TABLE_TEXT.sub, env.measure));
  }

  glyphAt(labelWidth: number): { x: number; y: number } {
    const offset = labelWidth + BOX.markGap + BOX.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - offset : this.textX() + offset, y: this.table.y + this.table.labelY + TABLE_TEXT.column.line / 2 };
  }

  textX(): number {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - BOX.padX : this.table.x + this.box.x + BOX.padX;
  }

  rect(bottom: number): Rect {
    return { x: this.table.x + this.box.x, y: this.table.y + BOX.title, width: this.box.width, height: bottom - (this.table.y + BOX.title) };
  }

  private shown = 0;

  covers(): Cover[] {
    return [this.glyph.cover(GLYPH_HALF.mark, 0, 0, this.shown)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, bottom: number): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.root, opacity);
    setOpacity(this.ringRoot, opacity);
    if (!f || opacity <= 0) return;
    const anchor = this.box.align === "right" ? "end" : "start";
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, amount], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: this.textX(), y: this.table.y + this.table.labelY, anchor, width: 1e5, line: TABLE_TEXT.column.line });
      block.opacity(amount);
      block.strike(removed);
      block.fill(midFill(removed));
      if (i === 1) this.labelWidth = Math.max(0, ...block.lineWidths());
    });
    pair(f.sublabel).forEach(([value, amount], i) => {
      const block = this.subs[i];
      if (!block) return;
      block.set(value, { x: this.textX(), y: this.table.y + this.table.subY, anchor, width: 1e5, line: TABLE_TEXT.sub.line });
      block.opacity(amount);
      if (i === 1) this.subWidth = Math.max(0, ...block.lineWidths());
    });
    pair(f.mark).forEach(([mark, amount], i) => {
      const bar = this.bars[i];
      if (!bar) return;
      if (bar.mark !== mark) {
        bar.mark = mark;
        setAttr(bar.el, "class", markClass("rv-table-bar", mark));
      }
      setOpacity(bar.el, mark === null ? 0 : amount);
    });
    this.glyph.draw(f.mark, { ...this.glyphAt(this.labelWidth), scale: BOX.markScale }, 0);
    const r = this.rect(bottom);
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(r.x - grow, r.y - grow, r.width + 2 * grow, r.height + 2 * grow, 4 + grow) }));
  }
}

class FrameView {
  readonly back: SVGGElement;
  readonly front: SVGGElement;
  private readonly rings: RingSet;
  private readonly fill: SVGPathElement;
  private readonly titleBar: SVGPathElement;
  private readonly titleRule: SVGLineElement;
  private readonly headRule: SVGLineElement;
  private readonly rules: SVGLineElement[];
  private readonly outlines: { el: SVGPathElement; mark: Mark | null | undefined }[];
  private readonly labels: TextBlock[];
  private readonly glyph: GlyphSlot<Mark>;
  private readonly badge: BadgeSlot;
  titleWidth = 0;

  constructor(
    doc: Document,
    parent: Element,
    readonly id: string,
    readonly box: TableBox,
    env: ViewEnv,
  ) {
    this.back = make(doc, "g", { class: "rv-table-frame", "data-id": id }, parent);
    this.rings = new RingSet(doc, make(doc, "g", {}, this.back));
    this.fill = make(doc, "path", { class: "rv-table-fill" }, this.back);
    this.titleBar = make(doc, "path", { class: "rv-table-titlebar" }, this.back);
    this.titleRule = make(doc, "line", { class: "rv-table-rule" }, this.back);
    this.headRule = make(doc, "line", { class: "rv-table-headrule" }, this.back);
    this.rules = box.rows.slice(1).map(() => make(doc, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back));
    this.front = make(doc, "g", { class: "rv-table-top" });
    this.outlines = [0, 1].map(() => ({ el: make(doc, "path", { class: "rv-outline" }, this.front), mark: undefined }));
    this.labels = [0, 1].map(() => new TextBlock(doc, this.front, "rv-table-title", TABLE_TEXT.title, env.measure));
    this.glyph = markGlyphs(doc, this.front);
    this.badge = new BadgeSlot(doc, this.front, env);
  }

  rect(width: number, height: number): Rect {
    return { x: this.box.x, y: this.box.y, width, height };
  }

  titleRect(): Rect {
    return { x: this.box.x + BOX.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: BOX.title };
  }

  private shown = 0;

  covers(): Cover[] {
    return [this.glyph.cover(GLYPH_HALF.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((cover): cover is Cover => cover !== null);
  }

  draw(f: ObjectFrame | undefined, width: number, height: number, rowShares: readonly number[]): void {
    const opacity = f ? f.visible * dimOpacity(f) : 0;
    this.shown = opacity;
    setOpacity(this.back, opacity);
    setOpacity(this.front, opacity);
    if (!f || opacity <= 0) return;
    const { x, y } = this.box;
    const r = BOX.radius;
    const body = rectPath(x, y, width, height, r);
    setAttr(this.fill, "d", body);
    const t = BOX.title;
    setAttr(this.titleBar, "d", `M${round(x + r)} ${round(y)}H${round(x + width - r)}A${r} ${r} 0 0 1 ${round(x + width)} ${round(y + r)}V${round(y + t)}H${round(x)}V${round(y + r)}A${r} ${r} 0 0 1 ${round(x + r)} ${round(y)}Z`);
    for (const [line, at] of [[this.titleRule, y + t], [this.headRule, y + this.box.rowsTop]] as const) {
      setAttr(line, "x1", x);
      setAttr(line, "x2", x + width);
      setAttr(line, "y1", at);
      setAttr(line, "y2", at);
    }
    this.rules.forEach((line, i) => {
      const row = this.box.rows[i + 1];
      if (!row) return;
      setAttr(line, "x1", x + 1);
      setAttr(line, "x2", x + width - 1);
      setAttr(line, "y1", y + row.y);
      setAttr(line, "y2", y + row.y);
      setOpacity(line, rowShares[i + 1] ?? 0);
    });
    pair(f.mark).forEach(([mark, amount], i) => {
      const outline = this.outlines[i];
      if (!outline) return;
      if (outline.mark !== mark) {
        outline.mark = mark;
        setAttr(outline.el, "class", markClass("rv-outline", mark));
      }
      setAttr(outline.el, "d", body);
      setOpacity(outline.el, amount);
    });
    const removed = weight(f.mark, "removed");
    pair(f.label).forEach(([value, amount], i) => {
      const block = this.labels[i];
      if (!block) return;
      block.set(value, { x: x + BOX.titlePadX, y: y + (t - TABLE_TEXT.title.line) / 2, anchor: "start", width: 1e5, line: TABLE_TEXT.title.line });
      block.opacity(amount);
      block.strike(removed);
      block.fill(midFill(removed));
      if (i === 1) this.titleWidth = Math.max(0, ...block.lineWidths());
    });
    this.glyph.draw(f.mark, { x: x + BOX.titlePadX + this.titleWidth + BOX.markGap + BOX.markSize / 2, y: y + t / 2, scale: BOX.markScale }, 0);
    this.badge.draw(f.badge, { x: x + width - BOX.badgeInset, y: y + t / 2, scale: 1, align: "end" });
    this.rings.draw(f.pulses, (grow) => ({ d: rectPath(x - grow, y - grow, width + 2 * grow, height + 2 * grow, r + grow) }));
  }
}

interface TableParts {
  box: TableBox;
  frame: FrameView;
  clip: SVGPathElement;
  columns: ColumnView[];
  rows: RowView[];
  cells: CellView[];
}

function extent(box: TableBox, rowShare: (id: string) => number, columnShare: (id: string) => number): { width: number; height: number; shares: number[] } {
  let width = BOX.gutter;
  for (const column of box.columns) width += column.width * columnShare(column.global);
  width += BOX.right;
  const shares = box.rows.map((row) => rowShare(row.global));
  const height = box.rowsTop + shares.reduce((sum, s) => sum + s * BOX.row, 0) + BOX.bottom;
  return { width: Math.max(box.titleNeed, width), height, shares };
}

export class TableView implements SceneView<TableFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: TableLayout;
  private readonly model: TableModel;
  private readonly sizes: TableSizes;
  private readonly parts = new Map<string, TableParts>();
  private readonly obstacleCache = new Map<number, Obstacles>();

  constructor(
    readonly engine: TableEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.model = engine.model;
    this.sizes = new TableSizes(engine.model, engine.states.map((state) => state.lasting), env.measure);
    this.layout = this.sizes.layout(layoutAspect(env.aspect));
    this.element = make(doc, "g", { class: "rv-scene rv-table-scene" });
    const defs = make(doc, "defs", {}, this.element);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    for (const [id, box] of this.layout.tables) {
      const info = this.model.tables.get(id);
      if (!info) continue;
      const frame = new FrameView(doc, this.content, id, box, env);
      const clipId = `${env.idPrefix}-table-${String(this.parts.size)}`;
      const clip = make(doc, "clipPath", { id: clipId }, defs);
      const clipPath = make(doc, "path", {}, clip);
      const clipped = make(doc, "g", { "clip-path": `url(#${clipId})` }, this.content);
      const cellLayer = make(doc, "g", {}, clipped);
      const rowLayer = make(doc, "g", {}, clipped);
      const columnLayer = make(doc, "g", {}, clipped);
      const ringLayer = make(doc, "g", {}, this.content);
      this.content.appendChild(frame.front);
      const cells: CellView[] = [];
      for (const row of box.rows) {
        for (const column of box.columns) {
          cells.push(new CellView(doc, cellLayer, ringLayer, `${row.global}.${column.id}`, { x: box.x + column.x, y: box.y + row.y, width: column.width, height: BOX.row }, column.align, env));
        }
      }
      this.parts.set(id, {
        box,
        frame,
        clip: clipPath,
        columns: box.columns.map((column) => new ColumnView(doc, columnLayer, ringLayer, column.global, box, column, env)),
        rows: box.rows.map((row) => new RowView(doc, rowLayer, ringLayer, row.global, box, row)),
        cells,
      });
    }
  }

  fits(aspect: number): boolean {
    return this.sizes.choose(layoutAspect(aspect)).key === this.layout.key;
  }

  private state(step: number): TableState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private fullRect(box: TableBox): Rect {
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }

  private partRect(id: string): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const parts = this.parts.get(object.table);
    if (!parts) return undefined;
    const box = parts.box;
    const column = object.column === null ? undefined : box.columns.find((c) => c.id === object.column);
    const row = object.row === null ? undefined : box.rows.find((r) => r.id === object.row);
    switch (object.type) {
      case "table":
        return this.fullRect(box);
      case "column":
        return column ? { x: box.x + column.x, y: box.y + BOX.title, width: column.width, height: box.height - BOX.title } : undefined;
      case "row":
        return row ? { x: box.x, y: box.y + row.y, width: box.width, height: BOX.row } : undefined;
      case "cell":
        return column && row ? { x: box.x + column.x, y: box.y + row.y, width: column.width, height: BOX.row } : undefined;
    }
  }

  bounds(region: CameraRegion, at: ViewAt<TableFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const rects = region.ids.map((id) => this.partRect(id)).filter((r): r is Rect => r !== undefined);
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: inflate(union(rects), CAMERA_ROOM), scale: 1 };
  }

  private extentAt(box: TableBox, state: TableState): { width: number; height: number; shares: number[] } {
    const exists = (id: string) => (state.lasting.exists.has(id) ? 1 : 0);
    return extent(box, exists, exists);
  }

  private titleWidthOf(id: string, state: TableState): number {
    const label = state.objects.get(id)?.label ?? this.model.get(id)?.label ?? "";
    return this.env.measure.width(label, TABLE_TEXT.title);
  }

  private columnLabelRect(view: ColumnView, box: TableBox, state: TableState, sub: boolean): Rect | null {
    const own = state.objects.get(view.id);
    const text = sub ? (own?.sublabel ?? null) : (own?.label ?? null);
    if (text === null) return null;
    const width = this.env.measure.width(text, sub ? TABLE_TEXT.sub : TABLE_TEXT.column);
    const x = view.box.align === "right" ? view.textX() - width : view.textX();
    return { x, y: box.y + (sub ? box.subY : box.labelY), width, height: sub ? TABLE_TEXT.sub.line : TABLE_TEXT.column.line };
  }

  anchor(id: string, at: ViewAt<TableFrame>): Rect | undefined {
    const object = this.model.get(id);
    if (!object) return undefined;
    const parts = this.parts.get(object.table);
    if (!parts) return undefined;
    const state = this.state(at.step);
    if (object.type === "table") return { x: parts.box.x + BOX.titlePadX - ANCHOR_ROOM, y: parts.box.y + 4, width: Math.max(1, this.titleWidthOf(id, state)) + 2 * ANCHOR_ROOM, height: BOX.title - 8 };
    if (object.type === "column") {
      const view = parts.columns.find((c) => c.id === id);
      const label = view ? this.columnLabelRect(view, parts.box, state, false) : null;
      return label ? inflate(label, ANCHOR_ROOM) : this.partRect(id);
    }
    if (object.type === "row") {
      const row = parts.box.rows.find((r) => r.global === id);
      return row ? { x: parts.box.x, y: parts.box.y + row.y, width: this.extentAt(parts.box, state).width, height: BOX.row } : undefined;
    }
    return this.partRect(id);
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    const lines: Point[][] = [];
    const glyph = (x: number, y: number) => rects.push({ x: x - GLYPH_R, y: y - GLYPH_R, width: 2 * GLYPH_R, height: 2 * GLYPH_R });
    for (const [id, parts] of this.parts) {
      if (!state.drawn.has(id)) continue;
      const box = parts.box;
      const size = this.extentAt(box, state);
      const own = state.objects.get(id);
      const titleWidth = this.titleWidthOf(id, state);
      rects.push({ x: box.x + BOX.titlePadX - 2, y: box.y + 6, width: titleWidth + 4, height: BOX.title - 12 });
      if (own?.mark) glyph(box.x + BOX.titlePadX + titleWidth + BOX.markGap + BOX.markSize / 2, box.y + BOX.title / 2);
      if (own?.badge) {
        const w = badgeWidthFor(own.badge, this.env.measure);
        rects.push({ x: box.x + size.width - BOX.badgeInset + 8 - w, y: box.y + BOX.title / 2 - 10, width: w, height: 20 });
      }
      const x0 = box.x;
      const y0 = box.y;
      const x1 = x0 + size.width;
      const y1 = y0 + size.height;
      lines.push([
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
        { x: x0, y: y0 },
      ]);
      const across = [y0 + BOX.title, y0 + box.rowsTop, ...box.rows.filter((row) => state.lasting.exists.has(row.global)).map((row) => y0 + row.y + BOX.row)];
      for (const y of across) if (y < y1) lines.push([{ x: x0, y }, { x: x1, y }]);
      for (const column of box.columns) if (state.lasting.exists.has(column.global)) lines.push([{ x: x0 + column.x + column.width, y: y0 + BOX.title }, { x: x0 + column.x + column.width, y: y1 }]);
      for (const view of parts.columns) {
        if (!state.drawn.has(view.id)) continue;
        for (const sub of [false, true]) {
          const rect = this.columnLabelRect(view, box, state, sub);
          if (rect) rects.push(inflate(rect, 2));
        }
        const label = this.columnLabelRect(view, box, state, false);
        if (state.objects.get(view.id)?.mark) {
          const at = view.glyphAt(label?.width ?? 0);
          glyph(at.x, at.y);
        }
      }
      for (const view of parts.rows) {
        if (!state.drawn.has(view.id)) continue;
        if (state.objects.get(view.id)?.mark) glyph(box.x + BOX.gutter / 2, box.y + view.box.y + BOX.row / 2);
      }
      for (const view of parts.cells) {
        if (!state.drawn.has(view.id)) continue;
        const values = state.lasting.tables.get(id)?.values;
        const value = values?.has(view.id) ? values.get(view.id) : undefined;
        const width = value === undefined ? 0 : valueRoom(value, this.env.measure);
        const update = state.moment.updates.get(view.id);
        const oldWidth = update?.previous ? valueWidth(update.previous.value, this.env.measure) : 0;
        const total = width + (oldWidth > 0 ? oldWidth + (width > 0 ? BOX.oldGap : 0) : 0);
        if (total > 0) {
          const x = view.align === "right" ? view.alignedX() - total : view.alignedX();
          rects.push({ x: x - 2, y: view.rect.y + view.rect.height / 2 - TABLE_TEXT.value.line / 2, width: total + 4, height: TABLE_TEXT.value.line });
        }
        if (state.objects.get(view.id)?.mark) glyph(view.rect.x + CELL.inset, view.rect.y + view.rect.height - CELL.inset);
      }
    }
    const out = { rects, lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: TableFrame, _camera: CameraState): void {
    for (const [id, parts] of this.parts) {
      const box = parts.box;
      const size = extent(box, (row) => frame.rows.get(row) ?? 0, (column) => frame.columns.get(column) ?? 0);
      parts.frame.draw(frame.objects.get(id), size.width, size.height, size.shares);
      setAttr(parts.clip, "d", rectPath(box.x, box.y, size.width, size.height, BOX.radius));
      const bottom = box.y + size.height - BOX.bottom;
      for (const view of parts.columns) view.draw(frame.objects.get(view.id), bottom);
      for (const view of parts.rows) view.draw(frame.objects.get(view.id), size.width);
      for (const view of parts.cells) view.draw(frame.objects.get(view.id), frame.cells.get(view.id));
    }
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const parts of this.parts.values()) {
      out.push(...parts.frame.covers());
      for (const view of [...parts.columns, ...parts.rows, ...parts.cells]) out.push(...view.covers());
    }
    return out;
  }

  shapes(at: ViewAt<TableFrame>): Shape[] {
    const state = this.state(at.step);
    const frame = at.frame;
    const out: Shape[] = [];
    for (const [id, parts] of this.parts) {
      if (!state.drawn.has(id)) continue;
      const box = parts.box;
      const size = frame ? extent(box, (row) => frame.rows.get(row) ?? 0, (column) => frame.columns.get(column) ?? 0) : this.extentAt(box, state);
      out.push({ id, form: "body", rect: { x: box.x, y: box.y, width: size.width, height: size.height }, radius: BOX.radius });
      const top = box.y + BOX.title;
      const bottom = box.y + size.height - BOX.bottom;
      for (const column of box.columns) if (state.drawn.has(column.global)) out.push({ id: column.global, form: "inset", rect: { x: box.x + column.x, y: top, width: column.width, height: Math.max(0, bottom - top) } });
      for (const row of box.rows) if (state.drawn.has(row.global)) out.push({ id: row.global, form: "inset", rect: { x: box.x, y: box.y + row.y, width: size.width, height: BOX.row } });
      for (const row of box.rows) {
        for (const column of box.columns) {
          const cell = cellId(id, row.id, column.id);
          if (state.drawn.has(cell)) out.push({ id: cell, form: "inset", rect: { x: box.x + column.x, y: box.y + row.y, width: column.width, height: BOX.row } });
        }
      }
    }
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}
