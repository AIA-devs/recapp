import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Align } from "./limits.js";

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

export interface TermObject extends PlainFields {
  id?: string;
  hidden?: boolean;
  change?: Mark;
  text?: string;
  sym?: string;
  sub?: string;
  sup?: string;
  unit?: string;
  num?: Term[];
  den?: Term[];
  terms?: Term[];
  paren?: boolean;
  result?: boolean;
}

export type Term = string | TermObject;

export interface FormulaLine extends PlainFields {
  id: string;
  label?: string;
  terms: Term[];
  hidden?: boolean;
  change?: Mark;
}

export type PutValue = string | number | null;

export interface FormulaFields {
  put?: Record<string, PutValue>;
  strike?: Record<string, true | null>;
}

export interface FormulaStep extends FormulaFields {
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
}

export interface FormulaContent {
  align: Align;
  lines: FormulaLine[];
}

export interface FormulaScene extends FormulaContent {
  version: 1;
  id?: string;
  template: "formula";
  title: string;
  summary?: string;
  illustrative?: boolean;
  steps: FormulaStep[];
}
