import type { Mark } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { MarkValue } from "../../core/schema.js";
import type { Direction, EdgeStyle, NodeKind, Tone } from "./schema.js";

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

export interface FlowNode extends CommonFields {
  id: string;
  kind: NodeKind;
  label: string;
  sublabel?: string;
  group?: string;
  hidden?: boolean;
  inside?: FlowLevel;
}

export interface FlowEdge extends CommonFields {
  id: string;
  from: string;
  to: string;
  label?: string;
  style: EdgeStyle;
  hidden?: boolean;
}

export interface FlowGroup extends CommonFields {
  id: string;
  label: string;
  hidden?: boolean;
}

export interface FlowLevel {
  direction: Direction;
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups: FlowGroup[];
}

export interface FlowPacket {
  path: string[];
  label?: string;
  tone: Tone;
  with?: "previous";
}

export interface FlowStep {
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
  send?: FlowPacket[];
  open?: string | null;
}

export interface FlowScene extends FlowLevel {
  version: 1;
  id?: string;
  template: "flow";
  title: string;
  summary?: string;
  steps: FlowStep[];
}
