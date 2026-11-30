import { z } from "zod";
import { ID_PATTERN } from "../../core/schema.js";
import type { PathPart } from "../../core/issues.js";
import { lineSchema } from "../formula/schema.js";
import type { FormulaContent } from "../formula/types.js";
import type { GwInside } from "./types.js";

export const FORMULA_LINES = z.array(lineSchema);

export function formulaContentOf(inside: GwInside): FormulaContent | null {
  const parsed = FORMULA_LINES.safeParse(inside["lines"]);
  if (!parsed.success || parsed.data.length === 0) return null;
  return { align: inside["align"] === "left" ? "left" : "equals", lines: parsed.data as FormulaContent["lines"] };
}

export interface InnerId {
  id: string;
  path: PathPart[];
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function tableIds(inside: GwInside, path: PathPart[]): InnerId[] {
  const out: InnerId[] = [];
  list(inside["tables"]).forEach((entry, t) => {
    const table = record(entry);
    const id = table?.["id"];
    if (!table || typeof id !== "string") return;
    const at: PathPart[] = [...path, "tables", t];
    out.push({ id, path: [...at, "id"] });
    const columns = list(table["columns"]).flatMap((column, c) => {
      const name = record(column)?.["id"];
      return typeof name === "string" ? [{ name, c }] : [];
    });
    for (const { name, c } of columns) out.push({ id: `${id}.${name}`, path: [...at, "columns", c, "id"] });
    list(table["rows"]).forEach((row, r) => {
      const name = record(row)?.["id"];
      if (typeof name !== "string") return;
      out.push({ id: `${id}#${name}`, path: [...at, "rows", r, "id"] });
      for (const column of columns) out.push({ id: `${id}#${name}.${column.name}`, path: [...at, "rows", r, "id"] });
    });
  });
  return out;
}

function genericIds(value: unknown, path: PathPart[], out: InnerId[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry, i) => genericIds(entry, [...path, i], out));
    return;
  }
  const object = record(value);
  if (!object) return;
  const id = object["id"];
  if (typeof id === "string" && ID_PATTERN.test(id)) out.push({ id, path: [...path, "id"] });
  for (const [key, entry] of Object.entries(object)) if (key !== "id") genericIds(entry, [...path, key], out);
}

export function innerIds(inside: GwInside, path: PathPart[]): InnerId[] {
  if (inside.template === "table") return tableIds(inside, path);
  const out: InnerId[] = [];
  genericIds(inside, path, out);
  return out;
}
