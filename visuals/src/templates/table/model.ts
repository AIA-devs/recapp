import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import type { Align } from "./schema.js";
import type { CellValue, NewColumn, NewRow, TableColumn, TableDef, TableRow, TableScene } from "./types.js";

export const TABLE_TYPES: readonly ObjectType[] = [
  { name: "table", line: false, hideable: true, label: "required", noun: "table", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "column", line: false, hideable: false, label: "required", noun: "column", patch: { status: null, badge: false, label: true, sublabel: true } },
  { name: "row", line: false, hideable: false, label: "absent", noun: "row", patch: { status: null, badge: false, label: false, sublabel: false } },
  { name: "cell", line: false, hideable: false, label: "absent", noun: "cell", patch: { status: null, badge: false, label: false, sublabel: false } },
];

export type PartType = "table" | "column" | "row" | "cell";

export interface TableObject extends SceneObject {
  type: PartType;
  table: string;
  row: string | null;
  column: string | null;
}

export interface ColumnInfo {
  id: string;
  global: string;
  label: string;
  sublabel: string | null;
  align: Align;
  addedAt: number;
  def: TableColumn | NewColumn;
}

export interface RowInfo {
  id: string;
  global: string;
  insertedAt: number;
  cells: Readonly<Record<string, CellValue>>;
  def: TableRow | NewRow;
}

export interface TableInfo {
  id: string;
  index: number;
  def: TableDef;
  columns: ColumnInfo[];
  rows: RowInfo[];
  columnById: Map<string, ColumnInfo>;
  rowById: Map<string, RowInfo>;
}

export function columnId(table: string, column: string): string {
  return `${table}.${column}`;
}

export function rowId(table: string, row: string): string {
  return `${table}#${row}`;
}

export function cellId(table: string, row: string, column: string): string {
  return `${table}#${row}.${column}`;
}

export class TableModel {
  readonly index = new ObjectIndex<TableObject>(TABLE_TYPES);
  readonly tables = new Map<string, TableInfo>();
  readonly columnDuplicates: { table: string; id: string; path: PathPart[]; first: PathPart[] }[] = [];
  readonly rowDuplicates: { table: string; id: string; path: PathPart[]; first: PathPart[] }[] = [];
  private order = 0;

  constructor(readonly scene: TableScene) {
    scene.tables.forEach((def, index) => {
      if (this.tables.has(def.id)) return;
      const info: TableInfo = { id: def.id, index, def, columns: [], rows: [], columnById: new Map(), rowById: new Map() };
      this.tables.set(def.id, info);
      const columnPaths = new Map<string, PathPart[]>();
      const rowPaths = new Map<string, PathPart[]>();
      def.columns.forEach((column, j) => {
        const path: PathPart[] = ["tables", index, "columns", j];
        const first = columnPaths.get(column.id);
        if (first) {
          this.columnDuplicates.push({ table: def.id, id: column.id, path, first });
          return;
        }
        columnPaths.set(column.id, path);
        this.addColumn(info, column, -1);
      });
      def.rows.forEach((row, j) => {
        const path: PathPart[] = ["tables", index, "rows", j];
        const first = rowPaths.get(row.id);
        if (first) {
          this.rowDuplicates.push({ table: def.id, id: row.id, path, first });
          return;
        }
        rowPaths.set(row.id, path);
        this.addRow(info, row, -1);
      });
    });
    scene.steps.forEach((step, s) => {
      for (const entry of step.apply ?? []) {
        const info = this.tables.get(entry.table);
        if (!info) continue;
        if (entry.addColumn && !info.columnById.has(entry.addColumn.id)) this.addColumn(info, entry.addColumn, s);
        if (entry.insert && !info.rowById.has(entry.insert.id)) this.addRow(info, entry.insert, s);
      }
    });
    scene.tables.forEach((def, index) => {
      const info = this.tables.get(def.id);
      this.index.add(this.object(def.id, "table", ["tables", index], { table: def.id, label: def.label, hidden: def.hidden ?? false, change: def.change ?? null }));
      if (!info || info.index !== index) return;
      for (const column of info.columns) {
        this.index.add(this.object(column.global, "column", ["tables", index, "columns"], { table: def.id, column: column.id, containers: [def.id], label: column.label, sublabel: column.sublabel, change: "change" in column.def ? (column.def.change ?? null) : null }));
      }
      for (const row of info.rows) {
        this.index.add(this.object(row.global, "row", ["tables", index, "rows"], { table: def.id, row: row.id, containers: [def.id], change: "change" in row.def ? (row.def.change ?? null) : null }));
      }
      for (const row of info.rows) {
        for (const column of info.columns) {
          this.index.add(this.object(cellId(def.id, row.id, column.id), "cell", ["tables", index, "rows"], { table: def.id, row: row.id, column: column.id, containers: [row.global, column.global] }));
        }
      }
    });
    this.index.seal();
  }

  private addColumn(info: TableInfo, def: TableColumn | NewColumn, addedAt: number): void {
    const column: ColumnInfo = { id: def.id, global: columnId(info.id, def.id), label: def.label, sublabel: def.sublabel ?? null, align: def.align, addedAt, def };
    info.columns.push(column);
    info.columnById.set(def.id, column);
  }

  private addRow(info: TableInfo, def: TableRow | NewRow, insertedAt: number): void {
    const row: RowInfo = { id: def.id, global: rowId(info.id, def.id), insertedAt, cells: def.cells, def };
    info.rows.push(row);
    info.rowById.set(def.id, row);
  }

  private object(id: string, type: PartType, path: PathPart[], extra: Partial<TableObject> & { table: string }): TableObject {
    return { id, type, order: this.order++, path, containers: [], ends: null, label: null, sublabel: null, hidden: false, change: null, row: null, column: null, ...extra };
  }

  get(id: string): TableObject | undefined {
    return this.index.get(id);
  }

  createdAt(id: string): number {
    const object = this.index.get(id);
    if (!object) return Infinity;
    const info = this.tables.get(object.table);
    if (!info) return Infinity;
    const column = object.column === null ? -1 : (info.columnById.get(object.column)?.addedAt ?? Infinity);
    const row = object.row === null ? -1 : (info.rowById.get(object.row)?.insertedAt ?? Infinity);
    return Math.max(column, row);
  }

  tableIds(): string[] {
    return [...this.tables.keys()];
  }
}
