import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Align } from "./schema.js";

export type CellValue = string | number | boolean | null;

export interface Ref {
  file: string;
  line?: number;
  symbol?: string;
}

export interface PlainFields {
  note?: string;
  ref?: Ref[];
  data?: Record<string, string | number | boolean>;
}

export interface CommonFields extends PlainFields {
  change?: Mark;
}

export interface NewColumn extends PlainFields {
  id: string;
  label: string;
  sublabel?: string;
  align: Align;
}

export interface TableColumn extends NewColumn {
  change?: Mark;
}

export interface NewRow extends PlainFields {
  id: string;
  cells: Record<string, CellValue>;
}

export interface TableRow extends NewRow {
  change?: Mark;
}

export interface TableDef extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  columns: TableColumn[];
  rows: TableRow[];
}

export interface ApplyEntry {
  table: string;
  insert?: NewRow;
  update?: string;
  cells?: Record<string, CellValue>;
  delete?: string;
  addColumn?: NewColumn;
  fill?: CellValue;
  removeColumn?: string;
}

export interface TableStep {
  say?: string;
  part?: string;
  title?: string;
  show?: string[];
  hide?: string[];
  set?: Record<string, Patch>;
  mark?: Record<string, MarkValue>;
  camera?: "all" | string[];
  focus?: string[];
  pulse?: string[];
  callout?: Callout[];
  apply?: ApplyEntry[];
}

export interface TableScene {
  version: 1;
  id?: string;
  template: "table";
  title: string;
  summary?: string;
  tables: TableDef[];
  steps: TableStep[];
}
