import { numberText } from "../../core/words.js";
import type { TableLasting } from "./apply.js";
import type { TableModel } from "./model.js";
import type { CellValue } from "./types.js";

export const EST = {
  ui: 0.55,
  mono: 0.6,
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
} as const;

export const LABEL_PX = 13;

export function valueText(value: CellValue): string {
  if (value === null) return "null";
  if (typeof value === "number") return numberText(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return value;
}

export function chars(text: string): number {
  return [...text].length;
}

export interface TableEstimate {
  id: string;
  width: number;
  height: number;
  title: number;
  sub: boolean;
  columns: Map<string, number>;
}

export interface SceneEstimate {
  tables: Map<string, TableEstimate>;
  width: number;
  height: number;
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

function longest(texts: readonly string[]): number {
  return Math.max(0, ...texts.map(chars));
}

export function estimateScene(model: TableModel, lastings: readonly TableLasting[]): SceneEstimate {
  const tables = new Map<string, TableEstimate>();
  for (const info of model.tables.values()) {
    const content = new Map<string, number>();
    const grow = (column: string, size: number) => content.set(column, Math.max(content.get(column) ?? 0, size));
    for (const lasting of lastings) {
      for (const [cell, value] of lasting.tables.get(info.id)?.values ?? []) {
        const column = model.get(cell)?.column;
        if (column !== null && column !== undefined) grow(column, EST.mono * chars(valueText(value)));
      }
      for (const change of lasting.changes) {
        if (change.kind !== "update" || change.table !== info.id || !change.previous) continue;
        const column = model.get(change.target)?.column;
        if (column === null || column === undefined) continue;
        grow(column, EST.mono * (chars(valueText(change.previous.value)) + chars(valueText(change.value as CellValue))) + EST.pad);
      }
    }
    let sub = false;
    const columns = new Map<string, number>();
    for (const column of info.columns) {
      const label = longest([column.label, ...patchTexts(model, column.global, "label")]);
      const subs = [...(column.sublabel !== null ? [column.sublabel] : []), ...patchTexts(model, column.global, "sublabel")];
      if (subs.length > 0) sub = true;
      const widest = Math.max(EST.ui * label + EST.glyph, EST.mono * longest(subs), content.get(column.id) ?? 0);
      columns.set(column.id, EST.pad + widest);
    }
    const badges = patchTexts(model, info.id, "badge");
    const title = EST.ui * longest([info.def.label, ...patchTexts(model, info.id, "label")]) + EST.glyph + (badges.length > 0 ? EST.ui * longest(badges) + EST.pad : 0);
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
  const list = [...tables.values()];
  const width = list.reduce((sum, table) => sum + table.width, 0) + EST.gap * Math.max(0, list.length - 1);
  const height = Math.max(0, ...list.map((table) => table.height));
  const titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const titleRoom = titles.length === 0 ? 0 : longest(titles) <= EST.titleChars ? EST.titleShort : EST.titleLong;
  return { tables, width, height, pictureWidth: width + EST.pictureX, pictureHeight: height + EST.pictureY + titleRoom };
}
