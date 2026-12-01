import type { StepState } from "./fold.js";
import type { Motion } from "./frame.js";
import type { Mark, Status } from "./schema.js";
import type { Emphasis } from "./state.js";
import type { SceneBase, TemplateFrame } from "./template.js";
import type { StepTimeline } from "./timeline.js";
import { numberText, plural, quote } from "./words.js";

export interface RefEntry {
  file: string;
  line?: number;
  symbol?: string;
}

export type DataValue = string | number | boolean;

export interface Relation {
  role: string;
  id: string;
  label: string;
  via?: string;
  viaLabel?: string | null;
}

export interface PacketNote {
  label: string | null;
  tone: string;
}

export interface ItemState {
  status: Status;
  badge: string | null;
  mark: Mark | null;
  emphasis: Emphasis;
  packets: PacketNote[];
  callouts: string[];
}

export interface SelectionItem {
  id: string;
  type: string;
  kind?: string;
  label: string;
  sublabel?: string;
  note?: string;
  ref?: RefEntry[];
  data?: Record<string, DataValue>;
  state: ItemState;
  relations: Relation[];
  [extra: string]: unknown;
}

export interface SelectionPayload {
  sceneId: string | null;
  sceneTitle: string;
  template: string;
  illustrative?: true;
  index: number;
  step: number;
  stepCount: number;
  part: string | null;
  stepTitle: string | null;
  say: string | null;
  openPath: string[];
  items: SelectionItem[];
  text: string;
}

export interface ItemFacts {
  type: string;
  noun: string;
  kind?: string;
  note?: string;
  ref?: readonly RefEntry[];
  data?: Readonly<Record<string, DataValue>>;
  extra?: Readonly<Record<string, unknown>>;
  where?: readonly string[];
  lead?: readonly string[];
  told?: readonly string[];
  packets?: readonly PacketNote[];
  relations: readonly Relation[];
  mark?: Mark | null;
  inline?: readonly string[];
  sentences?: readonly string[];
  after?: readonly string[];
}

export type AnyState = StepState<unknown, unknown>;

export interface SelectionAt {
  step: number;
  state: AnyState;
  drawn: ReadonlySet<string>;
  openPath: readonly string[];
  label(id: string): string;
}

export interface ViewOpening {
  from: string | null;
  to: string | null;
  p: number;
}

export interface Drill<F extends TemplateFrame = TemplateFrame> {
  openable(id: string): boolean;
  holders(id: string): readonly string[];
  open(step: number): string | null;
  drawn(step: number, open: string | null): ReadonlySet<string>;
  frame(step: number, t: number, timeline: StepTimeline, motion: Motion, view: ViewOpening): F;
}

export interface SelectionSource<F extends TemplateFrame = TemplateFrame> {
  state(step: number, id?: string): AnyState;
  order(drawn: ReadonlySet<string>): string[];
  label(id: string, state: AnyState): string;
  facts(id: string, at: SelectionAt): ItemFacts | undefined;
  lead?(step: number): string | null;
  picture?(): string;
  drill?: Drill<F>;
}

export interface SelectedElement {
  id: string;
  label: string;
  type: string;
  text: string;
  payload: SelectionPayload;
}

export interface SelectionScope {
  scene: SceneBase;
  source: SelectionSource;
  index: number;
  step: number;
  sceneNumber: number;
  sceneCount: number;
  drawn: ReadonlySet<string>;
  openPath: readonly string[];
  picture: string;
}

export interface Resolved {
  applied: string[];
  skipped: { id: string; reason: "unknown" | "hidden" | "no-inside" }[];
}

export function openPathOf(source: SelectionSource, open: string | null): string[] {
  return open === null ? [] : [...(source.drill?.holders(open) ?? []), open];
}

export function scopeAt(scene: SceneBase, source: SelectionSource, where: { index: number; step: number; sceneNumber: number; sceneCount: number }, open?: string | null): SelectionScope {
  const drill = source.drill;
  const effective = open !== undefined && drill ? open : (drill?.open(where.step) ?? null);
  const drawn = open !== undefined && drill ? drill.drawn(where.step, open) : source.state(where.step).drawn;
  return { scene, source, ...where, drawn, openPath: openPathOf(source, effective), picture: source.picture?.() ?? scene.template };
}

export function selectedElement(payload: SelectionPayload, id: string): SelectedElement | null {
  const item = payload.items.find((entry) => entry.id === id);
  return item ? { id, label: item.label, type: item.type, text: payload.text, payload } : null;
}

export function describeIn(scope: SelectionScope, id: string): SelectedElement | null {
  if (!scope.drawn.has(id)) return null;
  const payload = buildPayload(scope, [id]);
  return payload ? selectedElement(payload, id) : null;
}

export function reachableOpen(source: SelectionSource, step: number, id: string): string | null | undefined {
  const drill = source.drill;
  if (!drill) return undefined;
  const holders = drill.holders(id);
  const open = holders[holders.length - 1] ?? null;
  return drill.drawn(step, open).has(id) ? open : undefined;
}

export function describeAt(scene: SceneBase, source: SelectionSource, where: { index: number; step: number; sceneNumber: number; sceneCount: number }, id: string): SelectedElement | null {
  const own = scopeAt(scene, source, where);
  if (own.drawn.has(id)) return describeIn(own, id);
  const open = reachableOpen(source, where.step, id);
  return open === undefined ? null : describeIn(scopeAt(scene, source, where, open), id);
}

export function chapterOf(scene: SceneBase, step: number): string | null {
  for (let i = step; i >= 0; i--) {
    const part = scene.steps[i]?.part;
    if (part !== undefined) return part;
  }
  return null;
}

export function inTabOrder(ids: Iterable<string>, order: readonly string[]): string[] {
  const wanted = new Set(ids);
  const out = order.filter((id) => wanted.has(id));
  for (const id of wanted) if (!out.includes(id)) out.push(id);
  return out;
}

export function elementOf(before: readonly string[], after: readonly string[], order: readonly string[]): string | null {
  if (after.length === 0) return null;
  const had = new Set(before);
  const added = after.filter((id) => !had.has(id));
  return inTabOrder(added.length > 0 ? added : after, order)[0] ?? null;
}

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export function atFor(scope: SelectionScope, id: string): SelectionAt {
  const source = scope.source;
  return { step: scope.step, state: source.state(scope.step, id), drawn: scope.drawn, openPath: scope.openPath, label: (other) => source.label(other, source.state(scope.step, other)) };
}

function itemOf(scope: SelectionScope, id: string): { item: SelectionItem; facts: ItemFacts } | undefined {
  const at = atFor(scope, id);
  const facts = scope.source.facts(id, at);
  const object = at.state.objects.get(id);
  if (!facts || !object) return undefined;
  const ordered: Record<string, unknown> = { id, type: facts.type };
  if (facts.kind !== undefined) ordered["kind"] = facts.kind;
  ordered["label"] = at.label(id);
  if (object.sublabel !== null) ordered["sublabel"] = object.sublabel;
  if (facts.note !== undefined) ordered["note"] = facts.note;
  if (facts.ref && facts.ref.length > 0) ordered["ref"] = facts.ref.map((ref) => ({ ...ref }));
  if (facts.data && Object.keys(facts.data).length > 0) ordered["data"] = { ...facts.data };
  for (const [key, value] of Object.entries(facts.extra ?? {})) ordered[key] = value;
  ordered["state"] = {
    status: object.status,
    badge: object.badge,
    mark: facts.mark !== undefined ? facts.mark : object.mark,
    emphasis: at.state.emphasis.get(id) ?? "normal",
    packets: (facts.packets ?? []).map((packet) => ({ ...packet })),
    callouts: at.state.callouts.filter((callout) => callout.at === id).map((callout) => callout.text),
  };
  ordered["relations"] = facts.relations.map((relation) => ({ ...relation }));
  return { item: ordered as SelectionItem, facts };
}

export function buildPayload(scope: SelectionScope, ids: readonly string[]): SelectionPayload | null {
  if (ids.length === 0) return null;
  const entries = inTabOrder(ids, scope.source.order(scope.drawn)).flatMap((id) => {
    const entry = itemOf(scope, id);
    return entry ? [entry] : [];
  });
  if (entries.length === 0) return null;
  const definition = scope.step >= 0 ? scope.scene.steps[scope.step] : undefined;
  const payload: SelectionPayload = {
    sceneId: scope.scene.id ?? null,
    sceneTitle: scope.scene.title,
    template: scope.scene.template,
    ...(scope.scene.illustrative === true ? { illustrative: true as const } : {}),
    index: scope.index,
    step: scope.step,
    stepCount: scope.scene.steps.length,
    part: scope.step >= 0 ? chapterOf(scope.scene, scope.step) : null,
    stepTitle: definition?.title ?? null,
    say: definition?.say ?? null,
    openPath: [...scope.openPath],
    items: entries.map((entry) => entry.item),
    text: "",
  };
  payload.text = selectionText(payload, entries.map((entry) => entry.facts), scope);
  return payload;
}

const ROLE_WORDS: Readonly<Record<string, string>> = {
  "sends-to": "Sends to",
  "receives-from": "Receives from",
  from: "From",
  to: "To",
  inside: "Inside",
  contains: "Contains",
  after: "After",
  before: "Before",
  "row-of": "Row of",
  "column-of": "Column of",
  "cell-of": "Cell of",
  "has-risk": "Risks",
};

export function roleWords(role: string): string {
  const known = ROLE_WORDS[role];
  if (known) return known;
  const words = role.replace(/-/g, " ");
  return `${words[0]?.toUpperCase() ?? ""}${words.slice(1)}`;
}

function sentence(text: string): string {
  return /[.!?…]["”')]?$/.test(text) ? text : `${text}.`;
}

export function valueText(value: DataValue | null): string {
  if (value === null) return "null";
  if (typeof value === "number") return numberText(value);
  return String(value);
}

export function refText(ref: RefEntry): string {
  const where = ref.line !== undefined ? `${ref.file}:${String(ref.line)}` : ref.file;
  return ref.symbol !== undefined ? `${where} (${ref.symbol})` : where;
}

function packetText(packet: PacketNote): string {
  return packet.label !== null ? `packet ${quote(packet.label)} (${packet.tone})` : `packet (${packet.tone})`;
}

function headline(item: SelectionItem, facts: ItemFacts): string {
  const parts = [`${facts.noun} ${quote(item.label)} (id ${item.id})`];
  if (item.sublabel !== undefined) parts.push(quote(item.sublabel));
  parts.push(...(facts.where ?? []));
  return parts.join(", ");
}

function stateSentences(item: SelectionItem): string[] {
  const out: string[] = [];
  const state = item.state;
  if (state.status !== "idle") out.push(`Status: ${state.status}.`);
  if (state.badge !== null) out.push(`Badge: ${quote(state.badge)}.`);
  if (state.mark !== null) out.push(`Marked as ${state.mark}.`);
  if (state.emphasis === "focused") out.push("In focus.");
  if (state.emphasis === "dimmed") out.push("Dimmed, out of focus.");
  return out;
}

function itemLines(item: SelectionItem, facts: ItemFacts, number: number): string[] {
  const lines = [[`${String(number)}. ${sentence(headline(item, facts))}`, ...(facts.lead ?? []).map(sentence), ...stateSentences(item), ...(facts.inline ?? []).map(sentence)].join(" ")];
  const add = (text: string) => lines.push(`   ${text}`);
  if (item.note !== undefined) add(`Note: ${sentence(item.note)}`);
  if (item.ref) add(`Code: ${item.ref.map(refText).join("; ")}.`);
  if (item.data) add(`Facts: ${Object.entries(item.data).map(([key, value]) => `${key} = ${valueText(value)}`).join("; ")}.`);
  for (const extra of facts.sentences ?? []) add(sentence(extra));
  const told = new Set(facts.told ?? []);
  const roles = new Map<string, string[]>();
  for (const relation of item.relations) {
    if (told.has(relation.role)) continue;
    const target = relation.viaLabel ? `${relation.label} (${relation.viaLabel})` : relation.label;
    roles.set(relation.role, [...(roles.get(relation.role) ?? []), target]);
  }
  for (const [role, targets] of roles) add(`${roleWords(role)}: ${targets.join(", ")}.`);
  if (item.state.packets.length > 0) add(`Moving here now: ${item.state.packets.map(packetText).join(", ")}.`);
  for (const callout of item.state.callouts) add(`Callout: ${quote(callout)}.`);
  for (const extra of facts.after ?? []) add(sentence(extra));
  return lines;
}

export const EXAMPLE_SENTENCE = "This picture is marked as an example: its names and numbers show how it works and were not measured.";

export function selectionText(payload: SelectionPayload, facts: readonly ItemFacts[], scope: Pick<SelectionScope, "sceneNumber" | "sceneCount" | "picture" | "source" | "step">): string {
  const label = (id: string) => scope.source.label(id, scope.source.state(scope.step, id));
  const where = [`in the picture ${quote(payload.sceneTitle)} (${scope.picture})`];
  if (scope.sceneCount > 1) where.push(`scene ${String(scope.sceneNumber)} of ${String(scope.sceneCount)}`);
  if (payload.step < 0) where.push("before the first step");
  else {
    where.push(`at step ${String(payload.step + 1)} of ${String(payload.stepCount)}`);
    if (payload.part !== null) where.push(`chapter ${quote(payload.part)}`);
  }
  const lines = [`The viewer selected ${plural(payload.items.length, "object")} ${where.join(", ")}.`];
  if (payload.illustrative === true) lines.push(EXAMPLE_SENTENCE);
  const lead = scope.source.lead?.(scope.step) ?? null;
  if (lead !== null) lines.push(lead);
  if (payload.openPath.length > 0) lines.push(`The picture is opened to show what is inside ${payload.openPath.map((id) => quote(label(id))).join(" › ")}.`);
  if (payload.stepTitle !== null) lines.push(`Title at this step: ${quote(payload.stepTitle)}.`);
  payload.items.forEach((item, i) => {
    const own = facts[i];
    if (own) lines.push(...itemLines(item, own, i + 1));
  });
  if (payload.say !== null) lines.push(`Narration at this step: ${quote(payload.say)}`);
  return lines.join("\n");
}

export function payloadKey(payload: SelectionPayload | null): string {
  return payload === null ? "null" : JSON.stringify(payload);
}
