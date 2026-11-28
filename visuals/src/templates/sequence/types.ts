import type { Mark, MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import type { MessageStyle, ParticipantKind } from "./schema.js";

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

export interface SequenceParticipant extends CommonFields {
  id: string;
  kind: ParticipantKind;
  label: string;
  hidden?: boolean;
}

export interface SequenceMessage extends CommonFields {
  id: string;
  from: string;
  to: string;
  label: string;
  style: MessageStyle;
}

export interface SequenceStep {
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

export interface SequenceScene {
  version: 1;
  id?: string;
  template: "sequence";
  title: string;
  summary?: string;
  participants: SequenceParticipant[];
  messages: SequenceMessage[];
  steps: SequenceStep[];
}
