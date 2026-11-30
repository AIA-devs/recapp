import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";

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

export interface ChecklistAsk extends PlainFields {
  id: string;
  label: string;
  details?: string[];
  result?: string;
  outcome?: string;
  hidden?: boolean;
  change?: unknown;
}

export interface ChecklistWork extends PlainFields {
  id: string;
  label: string;
  details?: string[];
  answers: string[];
  hidden?: boolean;
  change?: Mark;
}

export interface ChecklistRisk extends PlainFields {
  id: string;
  label: string;
  details?: string[];
  level?: string;
  about: string[];
  hidden?: boolean;
  change?: Mark;
}

export interface ChecklistStep {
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
  check?: Record<string, string | null>;
}

export interface ChecklistScene {
  version: 1;
  id?: string;
  template: "checklist";
  title: string;
  summary?: string;
  asks: ChecklistAsk[];
  work: ChecklistWork[];
  risks: ChecklistRisk[];
  steps: ChecklistStep[];
}
