import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Direction, InsideTemplate, QueueOrder } from "./limits.js";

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

export type Value = string | number;

export interface GwInside {
  template?: string;
  [field: string]: unknown;
}

export interface GwNode extends PlainFields {
  id: string;
  label: string;
  sublabel?: string;
  seed?: boolean;
  value?: Value;
  inside?: GwInside;
  hidden?: boolean;
  change?: Mark;
}

export interface GwEdge extends PlainFields {
  id: string;
  from: string;
  to: string;
  label?: string;
  count: number;
  weight?: Value;
  inside?: GwInside;
  hidden?: boolean;
  change?: Mark;
}

export interface GwGhost extends PlainFields {
  id: string;
  of: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
  change?: unknown;
}

export interface GwQueue extends PlainFields {
  id: string;
  label: string;
  order: QueueOrder;
  visited: string | false;
}

export type WriteEntry = Value | null | { value: Value; via: string };

export interface RaceSide {
  via: string;
  value?: Value;
}

export interface RaceField {
  to: string;
  winner: RaceSide;
  loser: RaceSide;
}

export type TaintField = "spread" | string[] | { spread?: boolean; add?: string[]; except?: string[] } | null;

export interface GwStep {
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
  restart?: boolean;
  visit?: string | string[] | null;
  enqueue?: string[];
  write?: Record<string, WriteEntry>;
  race?: RaceField;
  fail?: Record<string, string | null>;
  taint?: TaintField;
  open?: string | null;
  [insideField: string]: unknown;
}

export interface GwScene {
  version: 1;
  id?: string;
  template: "graph-walk";
  title: string;
  summary?: string;
  illustrative?: boolean;
  direction: Direction;
  directed: boolean;
  taintLabel: string;
  queue: GwQueue;
  nodes: GwNode[];
  edges: GwEdge[];
  ghosts: GwGhost[];
  steps: GwStep[];
}

export type { InsideTemplate };
