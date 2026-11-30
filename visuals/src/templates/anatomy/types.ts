import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { FigureName, Op } from "./limits.js";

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

export type Figure = string | number;

export interface TermObject extends PlainFields {
  id?: string;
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
  figure?: string;
  hidden?: boolean;
  change?: Mark;
}

export type Term = string | TermObject;

export interface AnWhole extends PlainFields {
  id: string;
  label: string;
  sublabel?: string;
  change?: Mark;
}

export interface AnPart extends PlainFields {
  id: string;
  label: string;
  sublabel?: string;
  amount?: Figure;
  price?: Figure;
  value?: Figure;
  hidden?: boolean;
  change?: Mark;
}

export interface AnRule extends PlainFields {
  id: string;
  label?: string;
  terms: Term[];
  hidden?: boolean;
  change?: Mark;
}

export interface AnReadout extends PlainFields {
  id: string;
  label: string;
  value?: Figure;
  hidden?: boolean;
  change?: Mark;
}

export interface AnThreshold extends PlainFields {
  id: string;
  label: string;
  op?: Op;
  value: Figure;
  hidden?: boolean;
  change?: Mark;
}

export interface AnOutcome {
  id: string;
  label: string;
  sublabel?: string;
}

export interface AnDecision extends PlainFields {
  id: string;
  label: string;
  outcomes: AnOutcome[];
  hidden?: boolean;
  change?: Mark;
}

export interface AnGhost extends PlainFields {
  id: string;
  of: string;
  label: string;
  sublabel?: string;
  hidden?: boolean;
}

export type AnCaptions = Partial<Record<FigureName, string>>;

export interface AnContent {
  whole: AnWhole;
  captions?: AnCaptions;
  parts: AnPart[];
  rule?: AnRule;
  stored?: AnReadout;
  total?: AnReadout;
  threshold?: AnThreshold;
  decision?: AnDecision;
  ghosts: AnGhost[];
}

export interface AnStepFields {
  figures?: Record<string, Figure | null>;
  evaluate?: Record<string, true | null>;
  decide?: Record<string, string | null>;
}

export interface AnStep extends AnStepFields {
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

export interface AnScene extends AnContent {
  version: 1;
  id?: string;
  template: "anatomy";
  title: string;
  summary?: string;
  illustrative?: boolean;
  steps: AnStep[];
}
