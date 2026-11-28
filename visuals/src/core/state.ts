import type { Mark, MarkValue, Status } from "./schema.js";

export interface ObjectState {
  hidden: boolean;
  status: Status;
  badge: string | null;
  label: string | null;
  sublabel: string | null;
  mark: Mark | null;
}

export interface Patch {
  status?: Status | null | undefined;
  badge?: string | null | undefined;
  label?: string | null | undefined;
  sublabel?: string | null | undefined;
}

export interface Definition {
  label: string | null;
  sublabel: string | null;
  hidden: boolean;
  change: Mark | null;
}

export interface Callout {
  at: string;
  text: string;
}

export type Emphasis = "focused" | "dimmed" | "normal";

export function initialObjectState(definition: Definition): ObjectState {
  return {
    hidden: definition.hidden,
    status: "idle",
    badge: null,
    label: definition.label,
    sublabel: definition.sublabel,
    mark: definition.change,
  };
}

export function cloneStates(states: ReadonlyMap<string, ObjectState>): Map<string, ObjectState> {
  const out = new Map<string, ObjectState>();
  for (const [id, state] of states) out.set(id, { ...state });
  return out;
}

export function applyShowHide(states: Map<string, ObjectState>, show: readonly string[] | undefined, hide: readonly string[] | undefined): void {
  for (const id of show ?? []) {
    const state = states.get(id);
    if (state) state.hidden = false;
  }
  for (const id of hide ?? []) {
    const state = states.get(id);
    if (state) state.hidden = true;
  }
}

export function applyMarks(states: Map<string, ObjectState>, mark: Readonly<Record<string, MarkValue>> | undefined): void {
  if (!mark) return;
  for (const [id, value] of Object.entries(mark)) {
    const state = states.get(id);
    if (state) state.mark = value === "none" ? null : value;
  }
}

export interface FocusGraph {
  ids(): Iterable<string>;
  containers(id: string): readonly string[];
  ends(id: string): readonly [string, string] | undefined;
  parts(id: string): readonly string[];
}

export function ancestorsOf(id: string, graph: FocusGraph): string[] {
  const out: string[] = [];
  const seen = new Set<string>([id]);
  const queue = [...graph.containers(id)];
  while (queue.length > 0) {
    const next = queue.shift() as string;
    if (seen.has(next)) continue;
    seen.add(next);
    out.push(next);
    queue.push(...graph.containers(next));
  }
  return out;
}

export function computeEmphasis(focus: readonly string[] | null, graph: FocusGraph, visible: ReadonlySet<string>): Map<string, Emphasis> {
  const out = new Map<string, Emphasis>();
  if (focus === null) {
    for (const id of graph.ids()) out.set(id, "normal");
    return out;
  }
  const listed = new Set(focus);
  const strong = new Set<string>();
  for (const id of graph.ids()) {
    if (listed.has(id) || ancestorsOf(id, graph).some((a) => listed.has(a))) strong.add(id);
  }
  const bright = new Set(strong);
  for (const id of listed) {
    const ends = graph.ends(id);
    if (ends) {
      bright.add(ends[0]);
      bright.add(ends[1]);
    }
  }
  for (const id of graph.ids()) {
    const ends = graph.ends(id);
    if (ends && strong.has(ends[0]) && strong.has(ends[1])) bright.add(id);
  }
  const lit = new Set<string>();
  for (const id of bright) {
    if (!visible.has(id)) continue;
    for (const ancestor of ancestorsOf(id, graph)) lit.add(ancestor);
  }
  for (const id of graph.ids()) out.set(id, bright.has(id) || lit.has(id) ? "focused" : "dimmed");
  return out;
}
