import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Better, Role, Start } from "./limits.js";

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

export interface TrIteration extends CommonFields {
  id: string;
  label: string;
  value?: number;
  failed?: string;
  hidden?: boolean;
}

export interface TrRail extends CommonFields {
  id: string;
  role: Role;
  label: string;
  value: number;
  hidden?: boolean;
}

export interface TrGhost {
  id: string;
  of: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
  note?: string;
  data?: Record<string, string | number | boolean>;
}

export interface TrStep {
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
  carry?: boolean | null;
  upto?: string;
}

export interface TrScene {
  version: 1;
  id?: string;
  template: "threshold-rails";
  title: string;
  summary?: string;
  illustrative?: boolean;
  x?: { label: string };
  y: { label: string; unit?: string };
  better: Better;
  rails: TrRail[];
  standing: { in: string; out: string; start: Start };
  carry: boolean;
  iterations: TrIteration[];
  ghosts: TrGhost[];
  steps: TrStep[];
}
