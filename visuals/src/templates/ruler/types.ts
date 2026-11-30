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

export interface Subunit {
  unit: string;
  per: number;
}

export interface RulerReference extends CommonFields {
  id: string;
  label: string;
  unit: string;
  subunit?: Subunit;
  from: number;
  to: number;
  tick?: number;
}

export interface RulerDerived extends CommonFields {
  id: string;
  label: string;
  unit: string;
  subunit?: Subunit;
  align: { reference: number; derived: number };
}

export interface RulerRate extends CommonFields {
  id: string;
  label: string;
  reference: number;
  derived: number;
}

export interface RulerWindow extends CommonFields {
  id: string;
  label: string;
  scale: string;
  from: number;
  to: number;
  hidden?: boolean;
}

export interface RulerPin extends CommonFields {
  id: string;
  label: string;
  scale: string;
  at: number;
  readout: boolean;
  hidden?: boolean;
}

export interface RulerGap extends CommonFields {
  id: string;
  label?: string;
  from: string;
  to: string;
  hidden?: boolean;
}

export interface PlacePatch {
  from?: number;
  to?: number;
  at?: number;
}

export interface RulerStep {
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
  rate?: string;
  place?: Record<string, PlacePatch | null>;
}

export interface RulerScene {
  version: 1;
  id?: string;
  template: "ruler";
  title: string;
  summary?: string;
  illustrative?: boolean;
  reference: RulerReference;
  derived: RulerDerived;
  rates: RulerRate[];
  windows: RulerWindow[];
  pins: RulerPin[];
  gaps: RulerGap[];
  steps: RulerStep[];
}
