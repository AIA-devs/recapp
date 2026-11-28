import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { plural, quote } from "../../core/words.js";
import type { TableEngine } from "./engine.js";
import { drawnMark, type TableFrame } from "./frame.js";
import { valueText } from "./layout.js";
import { cellId, type TableInfo, type TableModel, type TableObject } from "./model.js";
import type { TableState } from "./state.js";
import type { CellValue } from "./types.js";

function existingRows(info: TableInfo, state: TableState) {
  return info.rows.filter((row) => state.lasting.exists.has(row.global));
}

function existingColumns(info: TableInfo, state: TableState) {
  return info.columns.filter((column) => state.lasting.exists.has(column.global));
}

function rowNumber(info: TableInfo, state: TableState, row: string): number {
  return existingRows(info, state).findIndex((entry) => entry.id === row) + 1;
}

function labelOf(model: TableModel, id: string, state: AnyState): string {
  const object = model.get(id);
  if (!object) return id;
  const own = state.objects.get(id)?.label ?? null;
  if (object.type === "table" || object.type === "column") return own ?? id;
  const info = model.tables.get(object.table);
  const table = state.objects.get(object.table)?.label ?? object.table;
  if (!info || object.row === null) return id;
  const row = `${table} row ${String(rowNumber(info, state as TableState, object.row))}`;
  if (object.type === "row") return row;
  const column = state.objects.get(`${object.table}.${object.column ?? ""}`)?.label ?? object.column ?? "";
  return `${row}, ${column}`;
}

function definitionOf(model: TableModel, object: TableObject): Pick<ItemFacts, "note" | "ref" | "data"> {
  const info = model.tables.get(object.table);
  const fields =
    object.type === "table"
      ? info?.def
      : object.type === "column"
        ? info?.columnById.get(object.column ?? "")?.def
        : object.type === "row"
          ? info?.rowById.get(object.row ?? "")?.def
          : undefined;
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function valueOf(state: TableState, table: string, cell: string): { value: CellValue } | null {
  const values = state.lasting.tables.get(table)?.values;
  return values?.has(cell) ? { value: values.get(cell) as CellValue } : null;
}

function tableFacts(model: TableModel, object: TableObject, at: SelectionAt, state: TableState): ItemFacts | undefined {
  const info = model.tables.get(object.id);
  if (!info) return undefined;
  const columns = existingColumns(info, state);
  const rows = existingRows(info, state);
  const data = state.lasting.tables.get(info.id);
  const relations: Relation[] = [
    ...columns.filter((column) => at.drawn.has(column.global)).map((column): Relation => ({ role: "contains", id: column.global, label: at.label(column.global) })),
    ...rows.filter((row) => at.drawn.has(row.global)).map((row): Relation => ({ role: "contains", id: row.global, label: at.label(row.global) })),
  ];
  const sentences = [`It has ${plural(columns.length, "column")} and ${plural(rows.length, "row")} at this step.`];
  if (columns.length > 0) sentences.push(`Columns: ${columns.map((column) => at.label(column.global)).join(", ")}.`);
  const deleted = rows.filter((row) => data?.deleted.has(row.id)).length;
  const removed = columns.filter((column) => data?.removed.has(column.id)).length;
  if (deleted > 0) sentences.push(`${plural(deleted, "row")} of them ${deleted === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`);
  if (removed > 0) sentences.push(`${plural(removed, "column")} of them ${removed === 1 ? "is" : "are"} removed and still drawn, marked as removed.`);
  return { type: "table", noun: "Table", ...definitionOf(model, object), told: ["contains"], relations, sentences };
}

function columnFacts(model: TableModel, object: TableObject, at: SelectionAt): ItemFacts {
  const table = object.table;
  return {
    type: "column",
    noun: "Column",
    ...definitionOf(model, object),
    where: [`in table ${quote(at.label(table))}`],
    told: ["column-of"],
    relations: at.drawn.has(table) ? [{ role: "column-of", id: table, label: at.label(table) }] : [],
  };
}

function rowFacts(model: TableModel, object: TableObject, at: SelectionAt, state: TableState): ItemFacts | undefined {
  const info = model.tables.get(object.table);
  if (!info || object.row === null) return undefined;
  const cells: Record<string, CellValue> = {};
  const shown: string[] = [];
  for (const column of existingColumns(info, state)) {
    const found = valueOf(state, info.id, cellId(info.id, object.row, column.id));
    if (!found) continue;
    cells[column.id] = found.value;
    shown.push(`${at.label(column.global)} = ${valueText(found.value)}`);
  }
  const sentences = shown.length > 0 ? [`Cells: ${shown.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...definitionOf(model, object),
    extra: { cells },
    where: [`in table ${quote(at.label(object.table))}`],
    told: ["row-of"],
    relations: at.drawn.has(object.table) ? [{ role: "row-of", id: object.table, label: at.label(object.table) }] : [],
    sentences,
  };
}

function cellFacts(object: TableObject, at: SelectionAt, state: TableState): ItemFacts | undefined {
  const [row, column] = object.containers;
  if (row === undefined || column === undefined) return undefined;
  const found = valueOf(state, object.table, object.id);
  const update = state.moment.updates.get(object.id);
  const extra: Record<string, unknown> = {};
  if (found) extra["value"] = found.value;
  const sentences = [found ? `Value: ${valueText(found.value)}.` : "It is empty: the row has no value in this column."];
  if (update?.previous) {
    extra["previous"] = update.previous.value;
    sentences.push(`Updated at this step from ${valueText(update.previous.value)}; the old value is drawn struck through next to the new one.`);
  } else if (update) sentences.push("It got its first value at this step.");
  const relations: Relation[] = [];
  if (at.drawn.has(row)) relations.push({ role: "cell-of", id: row, label: at.label(row) });
  if (at.drawn.has(column)) relations.push({ role: "cell-of", id: column, label: at.label(column) });
  return {
    type: "cell",
    noun: "Cell",
    extra,
    where: [`in row ${quote(at.label(row))} and column ${quote(at.label(column))} of table ${quote(at.label(object.table))}`],
    told: ["cell-of"],
    mark: drawnMark(state, object),
    relations,
    sentences,
  };
}

export function tableOrder(model: TableModel, drawn: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const info of model.tables.values()) {
    if (!drawn.has(info.id)) continue;
    out.push(info.id);
    for (const column of info.columns) if (drawn.has(column.global)) out.push(column.global);
    for (const row of info.rows) if (drawn.has(row.global)) out.push(row.global);
  }
  return out;
}

export function tableSelection(engine: TableEngine): SelectionSource<TableFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => tableOrder(model, drawn),
    label: (id, state) => labelOf(model, id, state),
    facts: (id, at) => {
      const object = model.get(id);
      const state = at.state as TableState;
      switch (object?.type) {
        case "table":
          return tableFacts(model, object, at, state);
        case "column":
          return columnFacts(model, object, at);
        case "row":
          return rowFacts(model, object, at, state);
        case "cell":
          return cellFacts(object, at, state);
        default:
          return undefined;
      }
    },
  };
}
