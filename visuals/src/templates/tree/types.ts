import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { Look } from "./limits.js";

export interface Ref {
  file: string;
  line?: number;
  symbol?: string;
}

export interface TreeNode {
  id: string;
  kind: string;
  label: string;
  sublabel?: string;
  children: TreeNode[];
  collapsed?: boolean;
  hidden?: boolean;
  note?: string;
  ref?: Ref[];
  data?: Record<string, string | number | boolean>;
  change?: Mark;
}

export interface TreeStep {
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
  expand?: string[];
  collapse?: string[];
}

export interface TreeScene {
  version: 1;
  id?: string;
  template: "tree";
  title: string;
  summary?: string;
  look: Look;
  nodes: TreeNode[];
  steps: TreeStep[];
}
