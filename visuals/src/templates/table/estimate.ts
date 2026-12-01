import { PICTURE } from "../../core/picture.js";
import { monoUnits, uiUnits } from "../../core/text-units.js";
import { numberText } from "../../core/words.js";
import type { TableLasting } from "./apply.js";
import type { TableModel } from "./model.js";
import type { CellValue } from "./types.js";

export const EST = {
  glyph: 1.1,
  row: 1.8,
  pad: 1.2,
  bar: 0.6,
  tablePad: 2.4,
  title: 2.5,
  header: 2.5,
  sub: 1.1,
  bottom: 1.2,
  gap: 2.4,
  pictureX: 6.2,
  pictureY: 6.0,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  titleLinePx: PICTURE.height / 60,
  tie: 0.01,
} as const;

export const LABEL_PX = 13;

export const REFERENCE_ASPECT = 16 / 9;

export type EstimateFont = "ui" | "semibold" | "mono";

export function textUnits(text: string, font: EstimateFont): number {
  return font === "mono" ? monoUnits(text) : uiUnits(text, font === "semibold");
}

export function valueText(value: CellValue): string {
  if (value === null) return "null";
  if (typeof value === "number") return numberText(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return value;
}

export function valueUnits(value: CellValue): number {
  return textUnits(valueText(value), "mono");
}

export interface TableEstimate {
  id: string;
  width: number;
  height: number;
  title: number;
  sub: boolean;
  columns: Map<string, number>;
}

export interface Size {
  width: number;
  height: number;
}

export interface SceneEstimate {
  tables: Map<string, TableEstimate>;
  lines: number[][];
  width: number;
  height: number;
  titleRoom: number;
  pictureWidth: number;
  pictureHeight: number;
}

export function patchTexts(model: TableModel, id: string, key: "label" | "sublabel" | "badge"): string[] {
  const out: string[] = [];
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.[key];
    if (typeof value === "string") out.push(value);
  }
  return out;
}

function widest(texts: readonly string[], font: EstimateFont): number {
  return Math.max(0, ...texts.map((text) => textUnits(text, font)));
}

export function arrangements(count: number): number[][][] {
  if (count <= 1) return [[[0]]];
  if (count === 2) return [[[0, 1]], [[0], [1]]];
  return [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}

export function arrangedSize(sizes: readonly Size[], lines: readonly (readonly number[])[], gap: number): Size {
  let width = 0;
  let height = 0;
  lines.forEach((line, i) => {
    let lineWidth = 0;
    let lineHeight = 0;
    line.forEach((index, j) => {
      const size = sizes[index] as Size;
      lineWidth += size.width + (j > 0 ? gap : 0);
      lineHeight = Math.max(lineHeight, size.height);
    });
    width = Math.max(width, lineWidth);
    height += lineHeight + (i > 0 ? gap : 0);
  });
  return { width, height };
}

export function drawnLabelPx(size: Size, aspect: number, titleRoom: number): number {
  const w = Math.sqrt(PICTURE.width * PICTURE.height * aspect);
  const h = w / aspect;
  return Math.min((w - 2 * PICTURE.pad) / Math.max(1e-6, size.width), (h - 2 * PICTURE.pad - titleRoom * EST.titleLinePx) / Math.max(1e-6, size.height), LABEL_PX * PICTURE.maxScale);
}

export function chooseArrangement(sizes: readonly Size[], aspect: number, titleRoom: number): number[][] {
  let best: { lines: number[][]; px: number } | null = null;
  for (const lines of arrangements(sizes.length)) {
    const px = drawnLabelPx(arrangedSize(sizes, lines, EST.gap), aspect, titleRoom);
    if (!best || px > best.px * (1 + EST.tie)) best = { lines, px };
  }
  return best?.lines ?? [[0]];
}

export function estimateScene(model: TableModel, lastings: readonly TableLasting[]): SceneEstimate {
  const tables = new Map<string, TableEstimate>();
  for (const info of model.tables.values()) {
    const content = new Map<string, number>();
    const grow = (column: string, size: number) => content.set(column, Math.max(content.get(column) ?? 0, size));
    for (const lasting of lastings) {
      for (const [cell, value] of lasting.tables.get(info.id)?.values ?? []) {
        const column = model.get(cell)?.column;
        if (column !== null && column !== undefined) grow(column, valueUnits(value));
      }
      for (const change of lasting.changes) {
        if (change.kind !== "update" || change.table !== info.id || !change.previous) continue;
        const column = model.get(change.target)?.column;
        if (column === null || column === undefined) continue;
        grow(column, valueUnits(change.previous.value) + valueUnits(change.value as CellValue) + EST.pad);
      }
    }
    let sub = false;
    const columns = new Map<string, number>();
    for (const column of info.columns) {
      const subs = [...(column.sublabel !== null ? [column.sublabel] : []), ...patchTexts(model, column.global, "sublabel")];
      if (subs.length > 0) sub = true;
      const label = widest([column.label, ...patchTexts(model, column.global, "label")], "semibold");
      columns.set(column.id, EST.pad + Math.max(label + EST.glyph, widest(subs, "mono"), content.get(column.id) ?? 0));
    }
    const badges = patchTexts(model, info.id, "badge");
    const title = widest([info.def.label, ...patchTexts(model, info.id, "label")], "semibold") + EST.glyph + (badges.length > 0 ? widest(badges, "semibold") + EST.pad : 0);
    const rows = EST.bar + [...columns.values()].reduce((sum, width) => sum + width, 0);
    tables.set(info.id, {
      id: info.id,
      width: EST.tablePad + Math.max(title, rows),
      height: EST.title + EST.header + (sub ? EST.sub : 0) + EST.row * info.rows.length + EST.bottom,
      title,
      sub,
      columns,
    });
  }
  const titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const titleRoom = titles.length === 0 ? 0 : Math.max(...titles.map((t) => [...t].length)) <= EST.titleChars ? EST.titleShort : EST.titleLong;
  const sizes = [...tables.values()];
  const lines = chooseArrangement(sizes, REFERENCE_ASPECT, titleRoom);
  const size = arrangedSize(sizes, lines, EST.gap);
  return { tables, lines, width: size.width, height: size.height, titleRoom, pictureWidth: size.width + EST.pictureX, pictureHeight: size.height + EST.pictureY + titleRoom };
}
