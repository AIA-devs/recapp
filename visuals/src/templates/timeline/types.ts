import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";

export const UNITS = ["ms", "s", "min", "h", "d"] as const;
export type Unit = (typeof UNITS)[number];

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

export interface TimelineGroup extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
}

export interface TimelineLane extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  group?: string;
}

export interface TimelineSpan extends CommonFields {
  id: string;
  label: string;
  lane: string;
  start: number;
  end: number;
  hidden?: boolean;
}

export interface TimelineEvent extends CommonFields {
  id: string;
  label: string;
  time: number;
  lane?: string;
  hidden?: boolean;
}

export interface TimePatch {
  start?: number;
  end?: number;
  time?: number;
}

export interface TimelineStep {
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
  times?: Record<string, TimePatch | null>;
  now?: number | null;
}

export interface TimelineScene {
  version: 1;
  id?: string;
  template: "timeline";
  title: string;
  summary?: string;
  unit: Unit;
  clock?: string;
  groups: TimelineGroup[];
  lanes: TimelineLane[];
  spans: TimelineSpan[];
  events: TimelineEvent[];
  steps: TimelineStep[];
}
