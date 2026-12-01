import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";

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
}

export type Side = "below" | "above";

export interface RangeAxis {
  label: string;
  unit?: string;
  from: number;
  to: number;
}

export interface RangeQuantity {
  label: string;
  unit?: string;
}

export interface RangeCursor {
  at: number;
  label: string;
}

export interface RangeSides {
  below: string;
  above: string;
}

export interface RangeBand extends CommonFields {
  id: string;
  label?: string;
  hidden?: boolean;
  from: number;
  to: number;
  value: number;
}

export interface RangePlot extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  axis: RangeAxis;
  quantity: RangeQuantity;
  bands: RangeBand[];
  cursor?: RangeCursor;
  sides?: RangeSides;
  active?: string;
}

export interface RangeTile extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
  value: number | string;
  unit?: string;
}

export interface RangeComparison extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  a: string;
  b: string;
  within: number;
  relative: boolean;
}

export interface RangeGhost {
  id: string;
  of: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
  note?: string;
  data?: Record<string, string | number | boolean>;
}

export interface RangeStep {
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
  cursor?: number | null;
  drain?: Record<string, string | null>;
}

export interface RangeScene {
  version: 1;
  id?: string;
  template: "range";
  title: string;
  summary?: string;
  illustrative?: boolean;
  plot: RangePlot;
  tiles: RangeTile[];
  comparisons: RangeComparison[];
  ghosts: RangeGhost[];
  steps: RangeStep[];
}
