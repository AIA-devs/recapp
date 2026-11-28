import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Status } from "../../core/schema.js";
import type { Rect, Shape, Spot, ViewAt } from "../../core/template.js";
import { quote } from "../../core/words.js";
import type { SequenceEngine } from "./engine.js";
import type { SequenceFrame } from "./frame.js";
import type { SequenceModel } from "./model.js";
import type { MessageStyle, ParticipantKind } from "./schema.js";
import type { SequenceState } from "./state.js";

const NOUNS: Readonly<Record<ParticipantKind, string>> = {
  user: "User",
  client: "Client",
  service: "Service",
  function: "Function",
  worker: "Worker",
  agent: "Agent",
  database: "Database",
  cache: "Cache",
  storage: "Storage",
  queue: "Queue",
  file: "File",
  external: "External system",
  generic: "Participant",
};

const STYLE_WORDS: Readonly<Record<MessageStyle, string>> = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)",
};

export interface HeadPlace {
  rect: Rect;
  radius: number;
}

export interface MessagePlace {
  points: readonly Spot[];
  label(status: Status): Rect | null;
}

function labelOf(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

function definitionOf(model: SequenceModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const object = model.get(id);
  const fields = object?.participant ?? object?.message;
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function participantFacts(model: SequenceModel, id: string, at: SelectionAt, state: SequenceState): ItemFacts | undefined {
  const object = model.get(id);
  if (object?.type !== "participant" || object.kind === null) return undefined;
  const relations: Relation[] = [];
  for (const message of model.messages) {
    const ends = model.get(message)?.ends;
    if (!ends || !at.drawn.has(message)) continue;
    const viaLabel = state.objects.get(message)?.label ?? null;
    if (ends[0] === id) relations.push({ role: "sends-to", id: ends[1], label: at.label(ends[1]), via: message, viaLabel });
    if (ends[1] === id) relations.push({ role: "receives-from", id: ends[0], label: at.label(ends[0]), via: message, viaLabel });
  }
  return { type: "participant", noun: NOUNS[object.kind], kind: object.kind, ...definitionOf(model, id), relations };
}

function messageFacts(model: SequenceModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const object = model.get(id);
  if (object?.type !== "message" || !object.ends) return undefined;
  const [from, to] = object.ends;
  const style = object.style ?? "sync";
  const relations: Relation[] = [];
  if (at.drawn.has(from)) relations.push({ role: "from", id: from, label: at.label(from) });
  if (at.drawn.has(to)) relations.push({ role: "to", id: to, label: at.label(to) });
  const where = [from === to ? `from ${quote(at.label(from))} to itself` : `from ${quote(at.label(from))} to ${quote(at.label(to))}`, STYLE_WORDS[style]];
  const row = model.rowOf(id) + 1;
  return {
    type: "message",
    noun: "Message",
    ...definitionOf(model, id),
    extra: { style, from, to },
    where,
    told: ["from", "to"],
    relations,
    sentences: [`It is message ${String(row)} of ${String(model.messages.length)} in the exchange.`],
  };
}

export function sequenceSelection(engine: SequenceEngine): SelectionSource<SequenceFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => [...model.participants.filter((id) => drawn.has(id)), ...model.messages.filter((id) => drawn.has(id))],
    label: (id, state) => labelOf(state, id),
    facts: (id, at) => {
      const state = at.state as SequenceState;
      return model.get(id)?.type === "participant" ? participantFacts(model, id, at, state) : messageFacts(model, id, at);
    },
  };
}

export function sequenceShapes(engine: SequenceEngine, heads: (id: string) => HeadPlace | undefined, messages: (id: string) => MessagePlace | undefined, at: ViewAt<SequenceFrame>): Shape[] {
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  const out: Shape[] = [];
  for (const id of engine.model.participants) {
    const head = heads(id);
    if (head && state.drawn.has(id)) out.push({ id, form: "body", rect: head.rect, radius: head.radius });
  }
  for (const id of engine.model.messages) {
    const message = messages(id);
    if (!message || !state.drawn.has(id)) continue;
    const label = message.label(state.objects.get(id)?.status ?? "idle");
    out.push({ id, form: "line", points: message.points, areas: label ? [label] : [] });
  }
  return out;
}
