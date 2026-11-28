import { checkObjectFields, checkStepCount, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { applyStep, type Reporter } from "./apply.js";
import { valueText } from "./layout.js";
import { TableModel, type TableInfo } from "./model.js";
import { TABLE_LIMITS, type TableSceneInput } from "./schema.js";
import { creationText, tableHooks, type TableState } from "./state.js";
import type { CellValue, TableScene, TableStep } from "./types.js";

function checkValue(sink: IssueSink, path: PathPart[], value: CellValue, where: string): void {
  const text = valueText(value);
  const asText = typeof value === "string" ? "" : " as text";
  if (text.length > LIMITS.valueText.hard) {
    sink.error(path, `The value ${where} is ${String(text.length)} characters long${asText}; the limit is ${String(LIMITS.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.");
  } else if (text.length > LIMITS.valueText.recommended) {
    sink.warn(path, `The value ${where} is ${String(text.length)} characters long${asText}; up to ${String(LIMITS.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
  }
}

function checkCells(sink: IssueSink, path: PathPart[], cells: Readonly<Record<string, CellValue>>): void {
  for (const [key, value] of Object.entries(cells)) checkValue(sink, [...path, key], value, `in ${quote(key)}`);
}

function limit(sink: IssueSink, path: PathPart[], count: number, bound: { recommended: number; hard: number }, what: string, hint: string): void {
  if (count > bound.hard) sink.error(path, `${String(count)} ${what}; the limit is ${String(bound.hard)}.`, hint);
  else if (count > bound.recommended) sink.warn(path, `${String(count)} ${what}; up to ${String(bound.recommended)} reads best.`, hint);
}

function checkStructure(model: TableModel, scene: TableScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The table id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  }
  for (const duplicate of model.columnDuplicates) {
    sink.error([...duplicate.path, "id"], `The column id ${quote(duplicate.id)} is already used in this table at ${formatPath(duplicate.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  }
  for (const duplicate of model.rowDuplicates) {
    sink.error([...duplicate.path, "id"], `The row id ${quote(duplicate.id)} is already used in this table at ${formatPath(duplicate.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  }
  if (scene.tables.length > TABLE_LIMITS.tables.recommended) {
    sink.warn(["tables"], `${String(scene.tables.length)} tables in one scene; up to ${String(TABLE_LIMITS.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck.");
  }
  scene.tables.forEach((table, i) => {
    const path: PathPart[] = ["tables", i];
    checkObjectFields(sink, path, table);
    table.columns.forEach((column, j) => checkObjectFields(sink, [...path, "columns", j], column));
    const info = model.tables.get(table.id);
    const own = info?.index === i ? info : undefined;
    const defined = table.columns.map((column) => column.id);
    table.rows.forEach((row, j) => {
      const rowPath: PathPart[] = [...path, "rows", j];
      checkObjectFields(sink, rowPath, row);
      for (const [key, value] of Object.entries(row.cells)) {
        const cellPath = [...rowPath, "cells", key];
        checkValue(sink, cellPath, value, `in ${quote(key)}`);
        if (defined.includes(key)) continue;
        const later = own?.columnById.get(key);
        if (later && later.addedAt >= 0) {
          sink.error(cellPath, `The column ${quote(key)} is added only at steps[${String(later.addedAt)}], so the rows of the table do not have it yet.`, "Leave the cell out of \"cells\", and give it its value with \"fill\" in that addColumn or with an \"update\" after it.");
        } else {
          sink.error(cellPath, `No column ${quote(key)} in ${quote(table.id)}.`, didYouMean(key, defined) ?? `Columns of ${quote(table.id)}: ${quoteList(defined)}.`);
        }
      }
    });
    if (own) checkCounts(sink, path, own);
  });
}

function checkCounts(sink: IssueSink, path: PathPart[], info: TableInfo): void {
  const inserted = info.rows.some((row) => row.insertedAt >= 0);
  const added = info.columns.some((column) => column.addedAt >= 0);
  limit(sink, [...path, "rows"], info.rows.length, TABLE_LIMITS.rows, `rows in ${quote(info.id)}${inserted ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data.");
  limit(sink, [...path, "columns"], info.columns.length, TABLE_LIMITS.columns, `columns in ${quote(info.id)}${added ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}

function reporter(sink: IssueSink, base: PathPart[]): Reporter {
  return {
    error: (path, message, hint) => sink.error([...base, ...path], message, hint),
    warn: (path, message, hint) => sink.warn([...base, ...path], message, hint),
  };
}

function checkStep(model: TableModel, step: TableStep, index: number, prev: TableState, cur: TableState, sink: IssueSink): void {
  const base: PathPart[] = ["steps", index];
  applyStep(model, prev.lasting, step.apply, index, null, reporter(sink, base));
  (step.apply ?? []).forEach((entry, k) => {
    const path: PathPart[] = [...base, "apply", k];
    if (entry.insert) {
      checkObjectFields(sink, [...path, "insert"], entry.insert);
      checkCells(sink, [...path, "insert", "cells"], entry.insert.cells);
    }
    if (entry.addColumn) checkObjectFields(sink, [...path, "addColumn"], entry.addColumn);
    if (entry.cells) checkCells(sink, [...path, "cells"], entry.cells);
    if (entry.fill !== undefined) checkValue(sink, [...path, "fill"], entry.fill, "of \"fill\"");
  });
  for (const field of ["set", "mark"] as const) {
    for (const id of Object.keys(step[field] ?? {})) {
      const object = model.get(id);
      if (!object || object.type === "table" || cur.lasting.exists.has(id)) continue;
      const at = model.createdAt(id);
      sink.error([...base, field, id], `${quote(id)} does not exist at this step: ${creationText(model, id)}.`, Number.isFinite(at) ? `Name it in "${field}" from steps[${String(at)}] on.` : `Remove it from "${field}".`);
    }
  }
  for (const [id, value] of Object.entries(step.mark ?? {})) {
    const object = model.get(id);
    if (!object || value === "removed" || !cur.lasting.exists.has(id)) continue;
    const data = cur.lasting.tables.get(object.table);
    if (object.type === "row" && object.row !== null && data?.deleted.has(object.row)) {
      sink.error([...base, "mark", id], `${quote(id)} is a deleted row, so its mark stays "removed".`, "Remove this entry: a deleted row keeps the mark \"removed\" for the rest of the scene.");
    }
    if (object.type === "column" && object.column !== null && data?.removed.has(object.column)) {
      sink.error([...base, "mark", id], `${quote(id)} is a removed column, so its mark stays "removed".`, "Remove this entry: a removed column keeps the mark \"removed\" for the rest of the scene.");
    }
  }
}

function checkInput(input: TableSceneInput, sink: IssueSink): void {
  input.tables.forEach((table, i) => {
    if (table.columns.length === 0) sink.error(["tables", i, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  });
  input.steps.forEach((step, i) => {
    (step.apply ?? []).forEach((entry, k) => {
      if (entry.insert?.change !== undefined) sink.error(["steps", i, "apply", k, "insert", "change"], "An inserted row takes no \"change\": insert gives it the mark \"added\".", "Remove \"change\" from the row in \"insert\".");
      if (entry.addColumn?.change !== undefined) sink.error(["steps", i, "apply", k, "addColumn", "change"], "An added column takes no \"change\": addColumn gives it the mark \"added\".", "Remove \"change\" from the column in \"addColumn\".");
    });
  });
}

export function checkTable(input: TableSceneInput, scene: TableScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  checkInput(input, sink);
  const model = new TableModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  if (sink.errors.length > 0) return;
  const machine = new StepMachine(model.index, scene.steps, tableHooks(model));
  const refs = machine.refs(sink);
  scene.steps.forEach((step, index) => {
    refs.checkCommon(index, step);
    checkStep(model, step, index, machine.state(index - 1), machine.state(index), sink);
  });
}
