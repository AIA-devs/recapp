import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Better, PlotKind, Role } from "./schema.js";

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

export interface ChartTile extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
  value: number;
  unit?: string;
  before?: number;
  better?: Better;
}

export interface ChartCategory extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
}

export interface ChartSeries extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  role?: Role;
  values: Record<string, number | null>;
}

export interface ChartThreshold extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  value: number;
}

export interface ChartPlot extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
  kind: PlotKind;
  stacked: boolean;
  horizontal: boolean;
  delta: boolean;
  unit?: string;
  categories: ChartCategory[];
  series: ChartSeries[];
  thresholds: ChartThreshold[];
}

export interface ChartStep {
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
  values?: Record<string, number | null>;
}

export interface ChartScene {
  version: 1;
  id?: string;
  template: "chart";
  title: string;
  summary?: string;
  tiles: ChartTile[];
  plot?: ChartPlot;
  steps: ChartStep[];
}
