import { PICTURE } from "../../core/picture.js";
import type { Measure, Rect } from "../../core/template.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { applyStep, initialLasting, type TableLasting } from "./apply.js";
import { EST, estimateScene, LABEL_PX, patchTexts, valueText, type SceneEstimate } from "./estimate.js";
import type { Align } from "./schema.js";
import type { TableModel } from "./model.js";
import type { CellValue } from "./types.js";

export const TABLE_TEXT = {
  title: TEXT.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: true },
} as const satisfies Record<string, TextStyle>;

export const SMALLEST_TEXT = Math.min(TABLE_TEXT.title.size, TABLE_TEXT.column.size, TABLE_TEXT.value.size);

const L = LABEL_PX;

export const BOX = {
  title: EST.title * L,
  header: EST.header * L,
  sub: EST.sub * L,
  row: EST.row * L,
  bottom: EST.bottom * L,
  gutter: (EST.pad + EST.bar) * L,
  right: EST.pad * L,
  padX: (EST.pad / 2) * L,
  minPad: 6,
  labelEnd: 4.5,
  titlePadX: 11,
  titleRight: 10,
  markGap: 4,
  markScale: 0.9,
  markSize: 13.5,
  badgeGap: 6,
  badgePad: 16,
  badgeInset: 18,
  barMin: 31,
  barTop: 2.5,
  oldGap: 8,
  radius: 10,
  gapX: EST.gap * L,
  gapY: EST.gap * L,
} as const;

export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export { valueText };

export function valueStyle(value: CellValue): TextStyle {
  return value === null ? TABLE_TEXT.nullValue : TABLE_TEXT.value;
}

export function valueWidth(value: CellValue, measure: Measure): number {
  const text = valueText(value);
  return text === "" ? 0 : measure.width(text, valueStyle(value));
}

export interface ColumnBox {
  id: string;
  global: string;
  x: number;
  width: number;
  align: Align;
}

export interface RowBox {
  id: string;
  global: string;
  y: number;
}

export interface TableBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  titleNeed: number;
  sub: boolean;
  marked: boolean;
  labelY: number;
  subY: number;
  rowsTop: number;
  columns: ColumnBox[];
  rows: RowBox[];
  estimate: { width: number; height: number };
  over: { columns: Map<string, number>; title: number };
}

export interface TableLayout {
  tables: Map<string, TableBox>;
  all: Rect;
  key: string;
  estimate: SceneEstimate;
}

export function foldLasting(model: TableModel): TableLasting[] {
  const out: TableLasting[] = [initialLasting(model)];
  model.scene.steps.forEach((step, index) => out.push(applyStep(model, out[out.length - 1] as TableLasting, step.apply, index, null)));
  return out;
}

interface Sized {
  id: string;
  width: number;
  height: number;
  box: Omit<TableBox, "x" | "y">;
}

function markedEver(model: TableModel, id: string): boolean {
  return model.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
}

function columnMarked(model: TableModel, lastings: readonly TableLasting[], column: { global: string; addedAt: number; def: object }): boolean {
  if (column.addedAt >= 0 || ("change" in column.def && column.def.change !== undefined) || markedEver(model, column.global)) return true;
  return lastings.some((lasting) => lasting.changes.some((change) => change.kind === "removeColumn" && change.target === column.global));
}

function sizeTables(model: TableModel, lastings: readonly TableLasting[], measure: Measure, estimate: SceneEstimate): Sized[] {
  const out: Sized[] = [];
  for (const info of model.tables.values()) {
    const est = estimate.tables.get(info.id);
    if (!est) continue;
    const need = new Map<string, number>();
    const grow = (column: string, width: number) => need.set(column, Math.max(need.get(column) ?? 0, width));
    for (const lasting of lastings) {
      for (const [cell, value] of lasting.tables.get(info.id)?.values ?? []) {
        const column = model.get(cell)?.column;
        if (column !== null && column !== undefined) grow(column, valueWidth(value, measure) + 2 * BOX.minPad);
      }
      for (const change of lasting.changes) {
        if (change.kind !== "update" || change.table !== info.id || !change.previous) continue;
        const column = model.get(change.target)?.column;
        if (column === null || column === undefined) continue;
        const old = valueWidth(change.previous.value, measure);
        const next = valueWidth(change.value as CellValue, measure);
        grow(column, old + (old > 0 && next > 0 ? BOX.oldGap : 0) + next + 2 * BOX.minPad);
      }
    }
    const columns: ColumnBox[] = [];
    const over = new Map<string, number>();
    let x = BOX.gutter;
    for (const column of info.columns) {
      const marks = columnMarked(model, lastings, column);
      for (const label of [column.label, ...patchTexts(model, column.global, "label")]) grow(column.id, BOX.padX + measure.width(label, TABLE_TEXT.column) + (marks ? BOX.markGap + BOX.markSize : 0) + BOX.labelEnd);
      for (const text of [...(column.sublabel !== null ? [column.sublabel] : []), ...patchTexts(model, column.global, "sublabel")]) grow(column.id, measure.width(text, TABLE_TEXT.sub) + 2 * BOX.minPad);
      const estimated = (est.columns.get(column.id) ?? 0) * LABEL_PX;
      const needed = Math.max(BOX.barMin, need.get(column.id) ?? 0);
      if (needed > estimated + 0.01) over.set(column.id, needed - estimated);
      const width = Math.max(estimated, needed);
      columns.push({ id: column.id, global: column.global, x, width, align: column.align });
      x += width;
    }
    const titles = [info.def.label, ...patchTexts(model, info.id, "label")];
    const badges = patchTexts(model, info.id, "badge");
    const titleWidth = Math.max(0, ...titles.map((t) => measure.width(t, TABLE_TEXT.title)));
    const marked = info.def.change !== undefined || markedEver(model, info.id);
    const badgeWidth = Math.max(0, ...badges.map((b) => badgeWidthFor(b, measure)));
    const titleNeed = BOX.titlePadX + titleWidth + (marked ? BOX.markGap + BOX.markSize : 0) + (badgeWidth > 0 ? BOX.badgeGap + badgeWidth : 0) + BOX.titleRight;
    const titleEstimate = (EST.tablePad + est.title) * LABEL_PX;
    const width = Math.max(est.width * LABEL_PX, x + BOX.right, titleNeed);
    const labelY = BOX.title + (BOX.header - TABLE_TEXT.column.line) / 2;
    const subY = labelY + TABLE_TEXT.column.line;
    const rowsTop = BOX.title + BOX.header + (est.sub ? BOX.sub : 0);
    const rows: RowBox[] = info.rows.map((row, i) => ({ id: row.id, global: row.global, y: rowsTop + i * BOX.row }));
    const height = rowsTop + rows.length * BOX.row + BOX.bottom;
    out.push({
      id: info.id,
      width,
      height,
      box: { id: info.id, width, height, titleNeed, sub: est.sub, marked, labelY, subY, rowsTop, columns, rows, estimate: { width: est.width * LABEL_PX, height: est.height * LABEL_PX }, over: { columns: over, title: Math.max(0, titleNeed - titleEstimate) } },
    });
  }
  return out;
}

function arrangements(count: number): number[][][] {
  if (count <= 1) return [[[0]]];
  if (count === 2) return [[[0, 1]], [[0], [1]]];
  return [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}

function place(sized: readonly Sized[], lines: number[][]): { rects: Rect[]; width: number; height: number } {
  const rects: Rect[] = sized.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let y = 0;
  let width = 0;
  lines.forEach((line, i) => {
    let x = 0;
    let height = 0;
    line.forEach((index, j) => {
      const table = sized[index] as Sized;
      rects[index] = { x, y, width: table.width, height: table.height };
      x += table.width + (j < line.length - 1 ? BOX.gapX : 0);
      height = Math.max(height, table.height);
    });
    width = Math.max(width, x);
    y += height + (i < lines.length - 1 ? BOX.gapY : 0);
  });
  return { rects, width, height: y };
}

export function pictureZoom(width: number, height: number, aspect: number, top: number): number {
  const w = Math.sqrt(PICTURE.width * PICTURE.height * aspect);
  const h = w / aspect;
  return Math.min((w - 2 * PICTURE.pad) / Math.max(1, width), (h - top - 2 * PICTURE.pad) / Math.max(1, height), PICTURE.maxScale);
}

export class TableSizes {
  readonly sized: Sized[];
  private readonly titles: string[];

  readonly estimate: SceneEstimate;

  constructor(
    readonly model: TableModel,
    lastings: readonly TableLasting[],
    private readonly measure: Measure,
  ) {
    this.estimate = estimateScene(model, lastings);
    this.sized = sizeTables(model, lastings, measure, this.estimate);
    this.titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  }

  choose(aspect: number): { lines: number[][]; key: string } {
    const w = Math.sqrt(PICTURE.width * PICTURE.height * aspect);
    const top = titleInset(this.titles, w, this.measure);
    let best: { lines: number[][]; zoom: number } | null = null;
    for (const lines of arrangements(this.sized.length)) {
      const placed = place(this.sized, lines);
      const zoom = pictureZoom(placed.width, placed.height, aspect, top);
      if (!best || zoom > best.zoom * 1.01) best = { lines, zoom };
    }
    const lines = best?.lines ?? [[0]];
    return { lines, key: JSON.stringify(lines) };
  }

  layout(aspect: number): TableLayout {
    const { lines, key } = this.choose(aspect);
    const placed = place(this.sized, lines);
    const tables = new Map<string, TableBox>();
    this.sized.forEach((table, i) => {
      const rect = placed.rects[i] as Rect;
      tables.set(table.id, { ...table.box, x: rect.x, y: rect.y });
    });
    return { tables, all: { x: 0, y: 0, width: placed.width, height: placed.height }, key, estimate: this.estimate };
  }
}

export function computeTableLayout(model: TableModel, lastings: readonly TableLasting[], measure: Measure, aspect: number): TableLayout {
  return new TableSizes(model, lastings, measure).layout(layoutAspect(aspect));
}
