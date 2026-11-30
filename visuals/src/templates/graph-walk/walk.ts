import { valueText, type GwModel } from "./model.js";
import type { GwStep, WriteEntry } from "./types.js";

export type TaintSource = "rule" | "author";

export interface Walk {
  current: readonly string[];
  queue: readonly string[];
  visited: readonly string[];
  values: ReadonlyMap<string, string>;
  failures: ReadonlyMap<string, string>;
  taint: ReadonlyMap<string, TaintSource>;
}

export interface Visibility {
  node(id: string): boolean;
  edge(id: string): boolean;
}

export function visibilityOf(model: GwModel, hidden: (id: string) => boolean): Visibility {
  return {
    node: (id) => model.node(id) !== undefined && !hidden(id),
    edge: (id) => {
      const def = model.edge(id);
      return def !== undefined && !hidden(id) && !hidden(def.from) && !hidden(def.to) && model.node(def.from) !== undefined && model.node(def.to) !== undefined;
    },
  };
}

export function initialValues(model: GwModel): Map<string, string> {
  const out = new Map<string, string>();
  for (const id of model.nodes) {
    const value = model.node(id)?.value;
    if (value !== undefined) out.set(id, valueText(value));
  }
  return out;
}

export function initialWalk(model: GwModel): Walk {
  return { current: [], queue: [], visited: [], values: initialValues(model), failures: new Map(), taint: new Map() };
}

export function writtenValue(entry: WriteEntry | undefined): string | null | undefined {
  if (entry === undefined) return undefined;
  if (entry === null) return null;
  if (typeof entry === "object") return valueText(entry.value);
  return valueText(entry);
}

export function usable(model: GwModel, vis: Visibility, failures: ReadonlyMap<string, string>, edge: string, a: string, b: string): boolean {
  const def = model.edge(edge);
  if (!def || !vis.edge(edge) || failures.has(edge)) return false;
  if (model.directed) return def.from === a && def.to === b;
  return (def.from === a && def.to === b) || (def.from === b && def.to === a);
}

function reach(model: GwModel, seeds: readonly string[], edges: readonly string[]): Set<string> {
  const seen = new Set(seeds);
  const queue = [...seeds];
  while (queue.length > 0) {
    const node = queue.shift() as string;
    for (const id of edges) {
      const def = model.edge(id);
      if (!def) continue;
      const next = def.from === node ? def.to : !model.directed && def.to === node ? def.from : null;
      if (next === null || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

export function ruleTaint(model: GwModel, vis: Visibility, failures: ReadonlyMap<string, string>): Set<string> {
  const seeds = model.seeds.filter((id) => vis.node(id));
  const visible = model.edges.filter((id) => vis.edge(id));
  const all = reach(model, seeds, visible);
  const sound = reach(model, seeds, visible.filter((id) => !failures.has(id)));
  return new Set([...all].filter((id) => !sound.has(id)));
}

function computeTaint(model: GwModel, vis: Visibility, failures: ReadonlyMap<string, string>, field: GwStep["taint"]): Map<string, TaintSource> {
  const out = new Map<string, TaintSource>();
  if (field === undefined || field === null) return out;
  if (Array.isArray(field)) {
    for (const id of field) out.set(id, "author");
    return out;
  }
  const rule = ruleTaint(model, vis, failures);
  if (typeof field === "object" && field.spread !== true) return out;
  for (const id of rule) out.set(id, "rule");
  if (typeof field === "object") {
    for (const id of field.add ?? []) if (!out.has(id)) out.set(id, "author");
    for (const id of field.except ?? []) out.delete(id);
  }
  return out;
}

export function applyWalk(model: GwModel, previous: Walk, step: GwStep, vis: Visibility): Walk {
  let walk: Walk = step.restart === true ? initialWalk(model) : previous;
  if (step.visit !== undefined) {
    const named = step.visit === null ? [] : Array.isArray(step.visit) ? step.visit : [step.visit];
    const visited = [...walk.visited];
    for (const id of named) if (!visited.includes(id)) visited.push(id);
    walk = { ...walk, current: [...named], queue: walk.queue.filter((id) => !named.includes(id)), visited };
  }
  if (step.enqueue !== undefined) {
    const queue = [...walk.queue];
    for (const id of step.enqueue) {
      if (queue.includes(id)) continue;
      if (model.queueOrder === "lifo") queue.unshift(id);
      else queue.push(id);
    }
    walk = { ...walk, queue };
  }
  const values = new Map(walk.values);
  let valuesChanged = false;
  for (const [id, entry] of Object.entries(step.write ?? {})) {
    const text = writtenValue(entry);
    const fallback = model.node(id)?.value;
    if (text === null || text === undefined) {
      if (fallback === undefined) values.delete(id);
      else values.set(id, valueText(fallback));
    } else values.set(id, text);
    valuesChanged = true;
  }
  if (step.race?.winner.value !== undefined) {
    values.set(step.race.to, valueText(step.race.winner.value));
    valuesChanged = true;
  }
  if (valuesChanged) walk = { ...walk, values };
  if (step.fail !== undefined) {
    const failures = new Map(walk.failures);
    for (const [id, text] of Object.entries(step.fail)) {
      if (text === null) failures.delete(id);
      else failures.set(id, text);
    }
    walk = { ...walk, failures };
  }
  if (step.taint !== undefined) walk = { ...walk, taint: computeTaint(model, vis, walk.failures, step.taint) };
  return walk;
}

export type Carry = "tab" | "value" | "failure";

export interface Hop {
  index: number;
  id: string;
  edge: string;
  kind: "queue" | "write" | "fail" | "winner" | "loser";
  from: string;
  to: string | null;
  carries: Carry[];
  value: string | null;
  failure: string | null;
}

export interface HopConflict {
  edge: string;
  first: Hop["kind"];
  second: Hop["kind"];
}

export interface Hops {
  list: Hop[];
  conflicts: HopConflict[];
}

export function hopId(edge: string): string {
  return `hop:${edge}`;
}

export function deriveHops(model: GwModel, step: GwStep, previous: Walk, now: Walk, vis: Visibility): Hops {
  const list: Hop[] = [];
  const conflicts: HopConflict[] = [];
  const byEdge = new Map<string, Hop>();
  const push = (hop: Omit<Hop, "index" | "id">): Hop | null => {
    const known = byEdge.get(hop.edge);
    if (known) {
      conflicts.push({ edge: hop.edge, first: known.kind, second: hop.kind });
      return null;
    }
    const made: Hop = { ...hop, index: list.length, id: hopId(hop.edge) };
    list.push(made);
    byEdge.set(hop.edge, made);
    return made;
  };
  const raceTo = step.race?.to ?? null;
  for (const id of step.enqueue ?? []) {
    if (id === raceTo) continue;
    for (const c of now.current) {
      const edge = model.edgesJoining(c, id).find((e) => usable(model, vis, now.failures, e, c, id));
      if (edge === undefined) continue;
      const entry = step.write?.[id];
      const short = entry !== undefined && entry !== null && typeof entry !== "object";
      push({ edge, kind: "queue", from: c, to: id, carries: short ? ["tab", "value"] : ["tab"], value: short ? valueText(entry) : null, failure: null });
      break;
    }
  }
  for (const [id, entry] of Object.entries(step.write ?? {})) {
    if (entry === null || typeof entry !== "object") continue;
    const from = model.other(entry.via, id);
    if (from === null || !usable(model, vis, now.failures, entry.via, from, id)) continue;
    const joined = byEdge.get(entry.via);
    if (joined && joined.kind === "queue" && joined.to === id && joined.from === from) {
      joined.carries = ["tab", "value"];
      joined.value = valueText(entry.value);
      continue;
    }
    push({ edge: entry.via, kind: "write", from, to: id, carries: ["value"], value: valueText(entry.value), failure: null });
  }
  for (const [edge, text] of Object.entries(step.fail ?? {})) {
    if (text === null || previous.failures.has(edge)) continue;
    const def = model.edge(edge);
    if (!def || !vis.edge(edge)) continue;
    const c = now.current.find((node) => (model.directed ? def.from === node : def.from === node || def.to === node));
    if (c === undefined) continue;
    push({ edge, kind: "fail", from: c, to: null, carries: ["failure"], value: null, failure: text });
  }
  if (step.race) {
    const to = step.race.to;
    const queued = (step.enqueue ?? []).includes(to);
    for (const [kind, side] of [["winner", step.race.winner], ["loser", step.race.loser]] as const) {
      const from = model.other(side.via, to);
      if (from === null || !usable(model, vis, now.failures, side.via, from, to)) continue;
      const carries: Carry[] = [];
      if (kind === "winner" && queued) carries.push("tab");
      if (side.value !== undefined) carries.push("value");
      push({ edge: side.via, kind, from, to, carries, value: side.value !== undefined ? valueText(side.value) : null, failure: null });
    }
  }
  return { list, conflicts };
}

export function waves(model: GwModel, previous: ReadonlyMap<string, TaintSource>, now: ReadonlyMap<string, TaintSource>, failures: ReadonlyMap<string, string>, vis: Visibility): string[][] {
  const becoming = model.nodes.filter((id) => now.has(id) && !previous.has(id));
  if (becoming.length === 0) return [];
  const joined = (a: string, b: string) => model.edgesJoining(a, b).some((e) => vis.edge(e));
  const stays = (id: string) => previous.has(id) && now.has(id);
  let first = becoming.filter((id) => model.edgesAt(id).some((e) => failures.has(e)) || model.nodes.some((other) => stays(other) && joined(id, other)));
  if (first.length === 0) first = [...becoming];
  const out: string[][] = [first];
  const done = new Set(first);
  let rest = becoming.filter((id) => !done.has(id));
  while (rest.length > 0) {
    const last = out[out.length - 1] as string[];
    const next = rest.filter((id) => last.some((other) => joined(id, other)));
    if (next.length === 0) {
      out.push(rest);
      break;
    }
    out.push(next);
    for (const id of next) done.add(id);
    rest = rest.filter((id) => !done.has(id));
  }
  return out;
}
