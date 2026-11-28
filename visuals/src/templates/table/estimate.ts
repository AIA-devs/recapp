import { PICTURE } from "../../core/picture.js";
import { numberText } from "../../core/words.js";
import type { TableLasting } from "./apply.js";
import type { TableModel } from "./model.js";
import type { CellValue } from "./types.js";

export const EST = {
  ui: 0.55,
  semibold: 0.65,
  semiboldTall: 0.8,
  mono: 0.6,
  wide: 1.1,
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

const WIDE: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f],
  [0x231a, 0x231b],
  [0x2329, 0x232a],
  [0x23e9, 0x23ec],
  [0x23f0, 0x23f0],
  [0x23f3, 0x23f3],
  [0x25fd, 0x25fe],
  [0x2614, 0x2615],
  [0x2648, 0x2653],
  [0x267f, 0x267f],
  [0x2693, 0x2693],
  [0x26a1, 0x26a1],
  [0x26aa, 0x26ab],
  [0x26bd, 0x26be],
  [0x26c4, 0x26c5],
  [0x26ce, 0x26ce],
  [0x26d4, 0x26d4],
  [0x26ea, 0x26ea],
  [0x26f2, 0x26f3],
  [0x26f5, 0x26f5],
  [0x26fa, 0x26fa],
  [0x26fd, 0x26fd],
  [0x2705, 0x2705],
  [0x270a, 0x270b],
  [0x2728, 0x2728],
  [0x274c, 0x274c],
  [0x274e, 0x274e],
  [0x2753, 0x2755],
  [0x2757, 0x2757],
  [0x2795, 0x2797],
  [0x27b0, 0x27b0],
  [0x27bf, 0x27bf],
  [0x2b1b, 0x2b1c],
  [0x2b50, 0x2b50],
  [0x2b55, 0x2b55],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x16fe0, 0x16fe4],
  [0x17000, 0x18cff],
  [0x1b000, 0x1b2ff],
  [0x1f004, 0x1f004],
  [0x1f0cf, 0x1f0cf],
  [0x1f18e, 0x1f18e],
  [0x1f191, 0x1f19a],
  [0x1f200, 0x1f202],
  [0x1f210, 0x1f23b],
  [0x1f240, 0x1f248],
  [0x1f250, 0x1f251],
  [0x1f260, 0x1f265],
  [0x1f300, 0x1f320],
  [0x1f32d, 0x1f335],
  [0x1f337, 0x1f37c],
  [0x1f37e, 0x1f393],
  [0x1f3a0, 0x1f3ca],
  [0x1f3cf, 0x1f3d3],
  [0x1f3e0, 0x1f3f0],
  [0x1f3f4, 0x1f3f4],
  [0x1f3f8, 0x1f43e],
  [0x1f440, 0x1f440],
  [0x1f442, 0x1f4fc],
  [0x1f4ff, 0x1f53d],
  [0x1f54b, 0x1f54e],
  [0x1f550, 0x1f567],
  [0x1f57a, 0x1f57a],
  [0x1f595, 0x1f596],
  [0x1f5a4, 0x1f5a4],
  [0x1f5fb, 0x1f64f],
  [0x1f680, 0x1f6c5],
  [0x1f6cc, 0x1f6cc],
  [0x1f6d0, 0x1f6d2],
  [0x1f6d5, 0x1f6d7],
  [0x1f6dc, 0x1f6df],
  [0x1f6eb, 0x1f6ec],
  [0x1f6f4, 0x1f6fc],
  [0x1f7e0, 0x1f7eb],
  [0x1f7f0, 0x1f7f0],
  [0x1f90c, 0x1f93a],
  [0x1f93c, 0x1f945],
  [0x1f947, 0x1f9ff],
  [0x1fa70, 0x1faff],
  [0x20000, 0x2fffd],
  [0x30000, 0x3fffd],
];

export function isWide(codePoint: number): boolean {
  let lo = 0;
  let hi = WIDE.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const range = WIDE[mid] as readonly [number, number];
    if (codePoint < range[0]) hi = mid - 1;
    else if (codePoint > range[1]) lo = mid + 1;
    else return true;
  }
  return false;
}

const TALL = /^[\p{Lu}\p{Nd}]$/u;

export function textUnits(text: string, font: EstimateFont): number {
  let sum = 0;
  for (const ch of text) {
    if (isWide(ch.codePointAt(0) ?? 0)) sum += EST.wide;
    else if (font === "mono") sum += EST.mono;
    else if (font === "semibold") sum += TALL.test(ch) ? EST.semiboldTall : EST.semibold;
    else sum += EST.ui;
  }
  return sum;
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
    const title = widest([info.def.label, ...patchTexts(model, info.id, "label")], "semibold") + EST.glyph + (badges.length > 0 ? widest(badges, "ui") + EST.pad : 0);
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
