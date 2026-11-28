import { PICTURE } from "../../core/picture.js";
import type { Measure, Rect } from "../../core/template.js";
import { numberText } from "../../core/words.js";
import { badgeWidthFor } from "../../render/facts.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { applyStep, initialLasting, type TableLasting } from "./apply.js";
import type { Align } from "./schema.js";
import type { TableModel } from "./model.js";
import type { CellValue } from "./types.js";

export const TABLE_TEXT = {
  title: TEXT.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: TEXT.sublabelMono,
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: true },
} as const satisfies Record<string, TextStyle>;

export const SMALLEST_TEXT = Math.min(TABLE_TEXT.title.size, TABLE_TEXT.column.size, TABLE_TEXT.value.size);

export const BOX = {
  title: 32,
  titlePadX: 14,
  markGap: 13,
  markRoom: 9,
  markScale: 0.9,
  badgeInset: 18,
  badgeGap: 12,
  gutter: 22,
  right: 6,
  padX: 10,
  minWidth: 40,
  barMin: 31,
  headTop: 8,
  band: 18,
  subGap: 1,
  headBottom: 8,
  row: 30,
  bottom: 4,
  oldGap: 8,
  radius: 10,
  gapX: 48,
  gapY: 40,
} as const;

export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export function valueText(value: CellValue): string {
  if (value === null) return "null";
  if (typeof value === "number") return numberText(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return value;
}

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
  band: boolean;
  sub: boolean;
  headHeight: number;
  labelY: number;
  subY: number;
  bandY: number;
  rowsTop: number;
  columns: ColumnBox[];
  rows: RowBox[];
}

export interface TableLayout {
  tables: Map<string, TableBox>;
  all: Rect;
  key: string;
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

function patchTexts(model: TableModel, id: string, key: "label" | "sublabel" | "badge"): string[] {
  const out: string[] = [];
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.[key];
    if (typeof value === "string") out.push(value);
  }
  return out;
}

function markedEver(model: TableModel, id: string): boolean {
  return model.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
}

function sizeTables(model: TableModel, lastings: readonly TableLasting[], measure: Measure): Sized[] {
  const out: Sized[] = [];
  for (const info of model.tables.values()) {
    const widths = new Map<string, number>();
    const grow = (column: string, width: number) => widths.set(column, Math.max(widths.get(column) ?? 0, width));
    for (const row of info.rows) for (const [column, value] of Object.entries(row.cells)) grow(column, valueWidth(value, measure));
    model.scene.steps.forEach((step) => {
      for (const entry of step.apply ?? []) {
        if (entry.table !== info.id) continue;
        if (entry.addColumn && entry.fill !== undefined) grow(entry.addColumn.id, valueWidth(entry.fill, measure));
        if (entry.update !== undefined) for (const [column, value] of Object.entries(entry.cells ?? {})) grow(column, valueWidth(value, measure));
      }
    });
    for (const lasting of lastings) {
      for (const change of lasting.changes) {
        if (change.kind !== "update" || change.table !== info.id || !change.previous) continue;
        const column = model.get(change.target)?.column;
        if (column === null || column === undefined) continue;
        const old = valueWidth(change.previous.value, measure);
        const next = valueWidth(change.value as CellValue, measure);
        grow(column, old + (old > 0 && next > 0 ? BOX.oldGap : 0) + next);
      }
    }
    let band = false;
    let sub = false;
    const columns: ColumnBox[] = [];
    let x = BOX.gutter;
    for (const column of info.columns) {
      const labels = [column.label, ...patchTexts(model, column.global, "label")];
      const subs = [...(column.sublabel !== null ? [column.sublabel] : []), ...patchTexts(model, column.global, "sublabel")];
      if (subs.length > 0) sub = true;
      if (column.addedAt >= 0 || ("change" in column.def && column.def.change !== undefined) || markedEver(model, column.global) || lastings.some((l) => l.changes.some((c) => c.kind === "removeColumn" && c.target === column.global))) band = true;
      let content = widths.get(column.id) ?? 0;
      for (const label of labels) content = Math.max(content, measure.width(label, TABLE_TEXT.column));
      for (const text of subs) content = Math.max(content, measure.width(text, TABLE_TEXT.sub));
      const width = Math.max(BOX.minWidth, BOX.barMin, Math.ceil(content) + 2 * BOX.padX);
      columns.push({ id: column.id, global: column.global, x, width, align: column.align });
      x += width;
    }
    const titles = [info.def.label, ...patchTexts(model, info.id, "label")];
    const badges = patchTexts(model, info.id, "badge");
    const titleWidth = Math.max(0, ...titles.map((t) => measure.width(t, TABLE_TEXT.title)));
    const marked = info.def.change !== undefined || markedEver(model, info.id);
    const badgeWidth = Math.max(0, ...badges.map((b) => badgeWidthFor(b, measure)));
    const titleNeed = Math.ceil(BOX.titlePadX + titleWidth + (marked ? BOX.markGap + BOX.markRoom : 0) + (badgeWidth > 0 ? BOX.badgeGap + badgeWidth - 8 + BOX.badgeInset : BOX.titlePadX));
    const width = Math.max(x + BOX.right, titleNeed);
    const bandY = BOX.title + BOX.headTop;
    const labelY = bandY + (band ? BOX.band : 0);
    const subY = labelY + TABLE_TEXT.column.line + BOX.subGap;
    const headHeight = (sub ? subY + TABLE_TEXT.sub.line : labelY + TABLE_TEXT.column.line) + BOX.headBottom - BOX.title;
    const rowsTop = BOX.title + headHeight;
    const rows: RowBox[] = info.rows.map((row, i) => ({ id: row.id, global: row.global, y: rowsTop + i * BOX.row }));
    const height = rowsTop + rows.length * BOX.row + BOX.bottom;
    out.push({ id: info.id, width, height, box: { id: info.id, width, height, titleNeed, band, sub, headHeight, labelY, subY, bandY, rowsTop, columns, rows } });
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

  constructor(
    readonly model: TableModel,
    lastings: readonly TableLasting[],
    private readonly measure: Measure,
  ) {
    this.sized = sizeTables(model, lastings, measure);
    this.titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  }

  choose(aspect: number): { lines: number[][]; key: string } {
    const w = Math.sqrt(PICTURE.width * PICTURE.height * aspect);
    const top = titleInset(this.titles, w, this.measure);
    const available = (w - 2 * PICTURE.pad) / Math.max(1, w / aspect - top - 2 * PICTURE.pad);
    let best: { lines: number[][]; zoom: number; fit: number } | null = null;
    for (const lines of arrangements(this.sized.length)) {
      const placed = place(this.sized, lines);
      const zoom = pictureZoom(placed.width, placed.height, aspect, top);
      const fit = Math.abs(Math.log(placed.width / Math.max(1, placed.height) / available));
      if (!best || zoom > best.zoom * 1.01 || (zoom > best.zoom * 0.99 && fit < best.fit - 1e-9)) best = { lines, zoom, fit };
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
    return { tables, all: { x: 0, y: 0, width: placed.width, height: placed.height }, key };
  }
}

export function computeTableLayout(model: TableModel, lastings: readonly TableLasting[], measure: Measure, aspect: number): TableLayout {
  return new TableSizes(model, lastings, measure).layout(layoutAspect(aspect));
}
