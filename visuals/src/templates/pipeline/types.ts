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

export interface PipelineLane extends CommonFields {
  id: string;
  label: string;
}

export interface PipelineStage extends CommonFields {
  id: string;
  label: string;
  sublabel?: string;
  lane?: string;
}

export interface PipelineStep {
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
  at?: string;
}

export interface PipelineScene {
  version: 1;
  id?: string;
  template: "pipeline";
  title: string;
  summary?: string;
  item?: string;
  lanes?: PipelineLane[];
  stages: PipelineStage[];
  steps: PipelineStep[];
}
