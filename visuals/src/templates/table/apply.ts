import type { PathPart } from "../../core/issues.js";
import type { ObjectState } from "../../core/state.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { cellId, columnId, rowId, type TableInfo, type TableModel } from "./model.js";
import type { ApplyEntry, CellValue } from "./types.js";

export interface TableData {
  rows: readonly string[];
  columns: readonly string[];
  deleted: ReadonlyMap<string, number>;
  removed: ReadonlyMap<string, number>;
  values: ReadonlyMap<string, CellValue>;
}

export type ChangeKind = "insert" | "update" | "delete" | "addColumn" | "removeColumn";

export const OPERATIONS: readonly ChangeKind[] = ["insert", "update", "delete", "addColumn", "removeColumn"];

export interface Change {
  kind: ChangeKind;
  table: string;
  target: string;
  entry: number;
  order: number;
  previous?: { value: CellValue } | null;
  value?: CellValue;
}

export interface TableLasting {
  tables: ReadonlyMap<string, TableData>;
  exists: ReadonlySet<string>;
  changes: readonly Change[];
}

export interface Reporter {
  error(path: PathPart[], message: string, hint?: string): void;
  warn(path: PathPart[], message: string, hint?: string): void;
}

export function sameValue(a: CellValue | undefined, b: CellValue | undefined): boolean {
  return a === b || (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b));
}

export function initialLasting(model: TableModel): TableLasting {
  const tables = new Map<string, TableData>();
  const exists = new Set<string>();
  for (const info of model.tables.values()) {
    const rows = info.rows.filter((row) => row.insertedAt < 0);
    const columns = info.columns.filter((column) => column.addedAt < 0);
    const values = new Map<string, CellValue>();
    for (const column of columns) exists.add(column.global);
    for (const row of rows) {
      exists.add(row.global);
      for (const column of columns) {
        const id = cellId(info.id, row.id, column.id);
        exists.add(id);
        if (Object.prototype.hasOwnProperty.call(row.cells, column.id)) values.set(id, row.cells[column.id] as CellValue);
      }
    }
    tables.set(info.id, { rows: rows.map((row) => row.id), columns: columns.map((column) => column.id), deleted: new Map(), removed: new Map(), values });
  }
  return { tables, exists, changes: [] };
}

interface WorkTable {
  rows: string[];
  columns: string[];
  deleted: Map<string, number>;
  removed: Map<string, number>;
  values: Map<string, CellValue>;
}

const SILENT: Reporter = { error: () => undefined, warn: () => undefined };

function ownId(raw: string, separator: "#" | "."): string | null {
  const at = raw.lastIndexOf(separator);
  return at > 0 ? raw.slice(at + 1) : null;
}

export class StepApplier {
  private readonly work = new Map<string, WorkTable>();
  private exists: Set<string> | null = null;
  private readonly changes: Change[] = [];
  private readonly inserted = new Map<string, number>();
  private readonly updatedRows = new Map<string, number>();
  private readonly deletedNow = new Map<string, number>();
  private readonly updatedCells = new Map<string, number>();
  private order = 0;

  constructor(
    private readonly model: TableModel,
    private readonly previous: TableLasting,
    private readonly step: number,
    private readonly objects: Map<string, ObjectState> | null,
    private readonly report: Reporter = SILENT,
  ) {}

  run(entries: readonly ApplyEntry[]): TableLasting {
    entries.forEach((entry, k) => this.entry(entry, k));
    const tables = new Map(this.previous.tables);
    for (const [id, data] of this.work) tables.set(id, data);
    return { tables, exists: this.exists ?? this.previous.exists, changes: this.changes };
  }

  private table(id: string): WorkTable {
    let data = this.work.get(id);
    if (!data) {
      const base = this.previous.tables.get(id) as TableData;
      data = { rows: [...base.rows], columns: [...base.columns], deleted: new Map(base.deleted), removed: new Map(base.removed), values: new Map(base.values) };
      this.work.set(id, data);
    }
    return data;
  }

  private add(id: string): void {
    if (!this.exists) this.exists = new Set(this.previous.exists);
    this.exists.add(id);
  }

  private mark(id: string, mark: "added" | "changed" | "removed"): void {
    const state = this.objects?.get(id);
    if (state) state.mark = mark;
  }

  private push(change: Omit<Change, "order">): void {
    this.changes.push({ ...change, order: this.order++ });
  }

  private entry(entry: ApplyEntry, k: number): void {
    const path: PathPart[] = ["apply", k];
    const present = OPERATIONS.filter((op) => entry[op] !== undefined);
    if (present.length === 0) {
      this.report.error(path, "This entry of \"apply\" names no change.", "Give it exactly one of \"insert\", \"update\", \"delete\", \"addColumn\" and \"removeColumn\", next to \"table\".");
      return;
    }
    if (present.length > 1) {
      this.report.error([...path, present[1] as string], `An entry of "apply" makes one change, but this one has ${quoteList(present)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const op = present[0] as ChangeKind;
    let usable = true;
    if (entry.cells !== undefined && op !== "update") {
      usable = false;
      this.report.error([...path, "cells"], op === "insert" ? "The cells of a new row go inside \"insert\", not next to it." : "\"cells\" belongs to an \"update\".", op === "insert" ? "Write \"insert\": { \"id\": …, \"cells\": { … } }." : "Remove \"cells\" from this entry, or make the entry an \"update\".");
    }
    if (entry.fill !== undefined && op !== "addColumn") {
      usable = false;
      this.report.error([...path, "fill"], "\"fill\" belongs to an \"addColumn\".", "Remove \"fill\" from this entry; to change values of existing rows use \"update\".");
    }
    const info = this.resolveTable(entry.table, [...path, "table"]);
    if (!info || !usable) return;
    switch (op) {
      case "insert":
        this.insert(info, entry, k);
        break;
      case "update":
        this.update(info, entry, k);
        break;
      case "delete":
        this.remove(info, entry.delete as string, k);
        break;
      case "addColumn":
        this.addColumn(info, entry, k);
        break;
      case "removeColumn":
        this.removeColumn(info, entry.removeColumn as string, k);
        break;
    }
  }

  private resolveTable(id: string, path: PathPart[]): TableInfo | undefined {
    const info = this.model.tables.get(id);
    if (info) return info;
    const object = this.model.get(id);
    const tables = this.model.tableIds();
    if (object) {
      this.report.error(path, `${quote(id)} is a ${object.type}, not a table.`, `"table" names the table the entry changes: ${quoteList(tables)}. The row or column goes in the field of the change.`);
    } else {
      this.report.error(path, `No table with id ${quote(id)}.`, didYouMean(id, tables) ?? `Tables of this scene: ${quoteList(tables)}.`);
    }
    return undefined;
  }

  private rowsList(info: TableInfo, data: WorkTable): string {
    const live = data.rows.filter((row) => !data.deleted.has(row));
    return live.length > 0 ? `Rows of ${quote(info.id)} here: ${quoteList(live)}.` : `${quote(info.id)} has no row here that can change; add one with "insert".`;
  }

  private resolveRow(info: TableInfo, data: WorkTable, raw: string, path: PathPart[], field: string): string | null {
    if (!info.rowById.has(raw)) {
      const own = ownId(raw, "#");
      if (own !== null && info.rowById.has(own)) {
        this.report.error(path, `${quote(raw)} is not a row id of ${quote(info.id)}.`, `Write the row's own id, ${quote(own)}: "${field}" names a row of the table given in "table".`);
        return null;
      }
      this.report.error(path, `No row ${quote(raw)} in ${quote(info.id)}.`, didYouMean(raw, data.rows) ?? this.rowsList(info, data));
      return null;
    }
    if (!data.rows.includes(raw)) {
      const at = info.rowById.get(raw)?.insertedAt ?? Infinity;
      if (at === this.step) this.report.error(path, `The row ${quote(raw)} is inserted only by a later entry of this step.`, "Entries of \"apply\" take effect in array order: put the insert first.");
      else this.report.error(path, `The row ${quote(raw)} does not exist yet: steps[${String(at)}] inserts it.`, `Change it from steps[${String(at + 1)}] on, or give its values in the insert.`);
      return null;
    }
    return raw;
  }

  private resolveColumn(info: TableInfo, data: WorkTable, raw: string, path: PathPart[], purpose: "value" | "remove"): string | null {
    if (!info.columnById.has(raw)) {
      const own = ownId(raw, ".");
      if (own !== null && info.columnById.has(own) && raw.startsWith(`${info.id}.`)) {
        this.report.error(path, `${quote(raw)} is not a column id of ${quote(info.id)}.`, `Write the column's own id, ${quote(own)}.`);
        return null;
      }
      this.report.error(path, `No column ${quote(raw)} in ${quote(info.id)}.`, didYouMean(raw, data.columns) ?? `Columns of ${quote(info.id)} here: ${quoteList(data.columns)}.`);
      return null;
    }
    if (!data.columns.includes(raw)) {
      const at = info.columnById.get(raw)?.addedAt ?? Infinity;
      if (at === this.step) this.report.error(path, `The column ${quote(raw)} is added only by a later entry of this step.`, "Entries of \"apply\" take effect in array order: put the addColumn first.");
      else this.report.error(path, `The column ${quote(raw)} does not exist yet: steps[${String(at)}] adds it.`, purpose === "value" ? "Leave the cell out here, and give it its value with \"fill\" in the addColumn or with an \"update\" after it." : `Remove it from steps[${String(at)}] on.`);
      return null;
    }
    const removedAt = data.removed.get(raw);
    if (removedAt !== undefined) {
      if (purpose === "value") this.report.error(path, `The column ${quote(raw)} was removed at steps[${String(removedAt)}], so its cells take no new values.`, "Leave the cell out of \"cells\".");
      else this.report.error(path, removedAt === this.step ? `The column ${quote(raw)} is already removed in this step.` : `The column ${quote(raw)} was already removed at steps[${String(removedAt)}].`, "Remove this entry: a removed column stays in the picture, marked as removed.");
      return null;
    }
    return raw;
  }

  private insert(info: TableInfo, entry: ApplyEntry, k: number): void {
    const row = entry.insert as NonNullable<ApplyEntry["insert"]>;
    const data = this.table(info.id);
    const path: PathPart[] = ["apply", k, "insert"];
    if (data.rows.includes(row.id)) {
      const deletedAt = data.deleted.get(row.id);
      const free = freeId(row.id, info.rows.map((r) => r.id));
      this.report.error([...path, "id"], `The row ${quote(row.id)} already exists in ${quote(info.id)}${deletedAt !== undefined ? `: it was deleted at steps[${String(deletedAt)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${quote(free)}.`);
      return;
    }
    const cells: [string, CellValue][] = [];
    let usable = true;
    for (const [key, value] of Object.entries(row.cells)) {
      const column = this.resolveColumn(info, data, key, [...path, "cells", key], "value");
      if (column === null) usable = false;
      else cells.push([column, value]);
    }
    if (!usable) return;
    const global = rowId(info.id, row.id);
    data.rows.push(row.id);
    this.add(global);
    for (const column of data.columns) this.add(cellId(info.id, row.id, column));
    for (const [column, value] of cells) data.values.set(cellId(info.id, row.id, column), value);
    this.inserted.set(global, k);
    this.mark(global, "added");
    this.push({ kind: "insert", table: info.id, target: global, entry: k });
  }

  private update(info: TableInfo, entry: ApplyEntry, k: number): void {
    const data = this.table(info.id);
    const path: PathPart[] = ["apply", k];
    const local = this.resolveRow(info, data, entry.update as string, [...path, "update"], "update");
    if (local === null) return;
    const global = rowId(info.id, local);
    const deletedAt = data.deleted.get(local);
    if (deletedAt !== undefined) {
      if (deletedAt === this.step) this.report.error([...path, "update"], `The row ${quote(local)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.");
      else this.report.error([...path, "update"], `The row ${quote(local)} was deleted at steps[${String(deletedAt)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(global)) {
      this.report.error([...path, "update"], `The row ${quote(local)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (entry.cells === undefined) {
      this.report.error([...path, "cells"], "An \"update\" needs \"cells\": the new values by column id.", `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${quote(info.id)} here: ${quoteList(data.columns)}.`);
      return;
    }
    const keys = Object.keys(entry.cells);
    if (keys.length === 0) {
      this.report.error([...path, "cells"], "\"cells\" is empty, so this update changes nothing.", "Add the columns whose values change, or remove the entry.");
      return;
    }
    const planned: [string, string, CellValue][] = [];
    let usable = true;
    for (const key of keys) {
      const column = this.resolveColumn(info, data, key, [...path, "cells", key], "value");
      if (column === null) {
        usable = false;
        continue;
      }
      const cell = cellId(info.id, local, column);
      const earlier = this.updatedCells.get(cell);
      if (earlier !== undefined) {
        this.report.error([...path, "cells", key], `The cell ${quote(cell)} is already updated by apply[${String(earlier)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step.");
        usable = false;
        continue;
      }
      planned.push([column, cell, entry.cells[key] as CellValue]);
    }
    if (!usable) return;
    this.updatedRows.set(global, k);
    for (const [column, cell, value] of planned) {
      this.updatedCells.set(cell, k);
      const before = data.values.has(cell) ? data.values.get(cell) : undefined;
      if (data.values.has(cell) && sameValue(before, value)) {
        this.report.warn([...path, "cells", column], `The update gives ${quote(cell)} the value it already has, so it changes nothing.`, `Leave ${quote(column)} out of "cells".`);
        continue;
      }
      const prior = this.previous.tables.get(info.id)?.values;
      const previous = prior?.has(cell) ? { value: prior.get(cell) as CellValue } : null;
      data.values.set(cell, value);
      this.mark(cell, "changed");
      this.push({ kind: "update", table: info.id, target: cell, entry: k, previous, value });
    }
  }

  private remove(info: TableInfo, raw: string, k: number): void {
    const data = this.table(info.id);
    const path: PathPart[] = ["apply", k, "delete"];
    const local = this.resolveRow(info, data, raw, path, "delete");
    if (local === null) return;
    const global = rowId(info.id, local);
    const deletedAt = data.deleted.get(local);
    if (deletedAt !== undefined) {
      this.report.error(path, deletedAt === this.step ? `The row ${quote(local)} is already deleted in this step, by apply[${String(this.deletedNow.get(global) ?? 0)}].` : `The row ${quote(local)} was already deleted at steps[${String(deletedAt)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const updated = this.updatedRows.get(global);
    if (updated !== undefined) {
      this.report.error(path, `The row ${quote(local)} is updated in this step, by apply[${String(updated)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    data.deleted.set(local, this.step);
    this.deletedNow.set(global, k);
    this.mark(global, "removed");
    this.push({ kind: "delete", table: info.id, target: global, entry: k });
  }

  private addColumn(info: TableInfo, entry: ApplyEntry, k: number): void {
    const column = entry.addColumn as NonNullable<ApplyEntry["addColumn"]>;
    const data = this.table(info.id);
    const path: PathPart[] = ["apply", k, "addColumn"];
    if (data.columns.includes(column.id)) {
      this.report.error([...path, "id"], `The column ${quote(column.id)} already exists in ${quote(info.id)}${data.removed.has(column.id) ? `: it was removed at steps[${String(data.removed.get(column.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const global = columnId(info.id, column.id);
    data.columns.push(column.id);
    this.add(global);
    const fill = entry.fill !== undefined;
    for (const row of data.rows) {
      const cell = cellId(info.id, row, column.id);
      this.add(cell);
      if (fill) data.values.set(cell, entry.fill as CellValue);
    }
    this.mark(global, "added");
    this.push({ kind: "addColumn", table: info.id, target: global, entry: k });
  }

  private removeColumn(info: TableInfo, raw: string, k: number): void {
    const data = this.table(info.id);
    const local = this.resolveColumn(info, data, raw, ["apply", k, "removeColumn"], "remove");
    if (local === null) return;
    const global = columnId(info.id, local);
    data.removed.set(local, this.step);
    this.mark(global, "removed");
    this.push({ kind: "removeColumn", table: info.id, target: global, entry: k });
  }
}

function freeId(id: string, used: readonly string[]): string {
  const match = /^(.*?)(\d+)$/.exec(id);
  const stem = match ? (match[1] as string) : `${id}-`;
  let n = match ? Number(match[2]) + 1 : 2;
  while (used.includes(`${stem}${String(n)}`)) n++;
  return `${stem}${String(n)}`;
}

export function applyStep(model: TableModel, previous: TableLasting, entries: readonly ApplyEntry[] | undefined, step: number, objects: Map<string, ObjectState> | null, report?: Reporter): TableLasting {
  if (!entries || entries.length === 0) return { tables: previous.tables, exists: previous.exists, changes: [] };
  return new StepApplier(model, previous, step, objects, report).run(entries);
}
