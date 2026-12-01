import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";

export type Direction = "right" | "down";

export interface Ref {
  file: string;
  line?: number;
  symbol?: string;
}

export interface CommonFields {
  note?: string;
  ref?: Ref[];
  data?: Record<string, string | number | boolean>;
  change?: Mark;
  hidden?: boolean;
}

export interface StateDef extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  final?: boolean;
}

export interface TransitionDef extends CommonFields {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface StatesStep {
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
  at?: string | null;
  via?: string[];
  tag?: string | null;
}

export interface StatesScene {
  version: 1;
  id?: string;
  template: "states";
  title: string;
  summary?: string;
  illustrative?: boolean;
  direction: Direction;
  item?: string;
  start?: string;
  states: StateDef[];
  transitions: TransitionDef[];
  steps: StatesStep[];
}
