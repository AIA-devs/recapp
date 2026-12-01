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

export type Tone = "plain" | "strong" | "unsure";
export type LinkKind = "landed" | "replaced" | "related";

export interface BmCommit extends CommonFields {
  id: string;
  sha?: string;
  count?: number;
  merge?: string;
  label?: string;
  hidden?: boolean;
}

export interface BmBranch extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  base?: string;
  hidden?: boolean;
  commits: BmCommit[];
}

export interface BmChip extends CommonFields {
  id: string;
  branch: string;
  label: string;
  tone: Tone;
  hidden?: boolean;
}

export interface BmBracket extends CommonFields {
  id: string;
  branch: string;
  from: string;
  to: string;
  label: string;
  hidden?: boolean;
}

export interface BmLink extends CommonFields {
  id: string;
  from: string;
  to: string;
  kind: LinkKind;
  label?: string;
  hidden?: boolean;
}

export interface BmStep {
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

export interface BmScene {
  version: 1;
  id?: string;
  template: "branch-map";
  title: string;
  summary?: string;
  illustrative?: boolean;
  branches: BmBranch[];
  chips: BmChip[];
  brackets: BmBracket[];
  links: BmLink[];
  steps: BmStep[];
}
