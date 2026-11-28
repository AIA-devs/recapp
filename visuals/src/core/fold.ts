import type { CameraRegion } from "./frame.js";
import type { ObjectIndex, SceneObject } from "./objects.js";
import type { MarkValue, Status } from "./schema.js";
import { applyMarks, applyShowHide, cloneStates, computeEmphasis, initialObjectState, type Callout, type Emphasis, type FocusGraph, type ObjectState, type Patch } from "./state.js";

export interface StepFields {
  title?: string | undefined;
  show?: string[] | undefined;
  hide?: string[] | undefined;
  set?: Record<string, Patch> | undefined;
  mark?: Record<string, MarkValue> | undefined;
  camera?: "all" | string[] | undefined;
  focus?: string[] | undefined;
  pulse?: string[] | undefined;
  callout?: Callout[] | undefined;
}

export type PatchKey = "status" | "badge" | "label" | "sublabel";
export const PATCH_KEYS: readonly PatchKey[] = ["status", "badge", "label", "sublabel"];

export interface Layer {
  status: Status;
  badge: string | null;
  label: string | null;
  sublabel: string | null;
}

export class StepGraph implements FocusGraph {
  private partsOf: Map<string, string[]> | null = null;

  constructor(
    private readonly index: ObjectIndex<SceneObject>,
    private readonly containersOf: (id: string) => readonly string[],
    readonly dynamic: boolean,
  ) {}

  ids(): Iterable<string> {
    return this.index.ids();
  }

  containers(id: string): readonly string[] {
    return this.containersOf(id);
  }

  ends(id: string): readonly [string, string] | undefined {
    return this.index.ends(id);
  }

  parts(id: string): readonly string[] {
    if (!this.dynamic) return this.index.parts(id);
    if (!this.partsOf) {
      this.partsOf = new Map();
      for (const object of this.index.objects.values()) {
        for (const container of this.containersOf(object.id)) this.partsOf.set(container, [...(this.partsOf.get(container) ?? []), object.id]);
      }
    }
    return this.partsOf.get(id) ?? [];
  }
}

export interface StepState<L, M> {
  index: number;
  objects: Map<string, ObjectState>;
  visible: Set<string>;
  placed: Set<string>;
  drawn: Set<string>;
  graph: StepGraph;
  set: ReadonlyMap<string, Readonly<Partial<Layer>>>;
  camera: "all" | string[];
  region: CameraRegion;
  focus: string[] | null;
  emphasis: Map<string, Emphasis>;
  title: string | null;
  pulse: string[];
  callouts: Callout[];
  lasting: L;
  moment: M;
}

export interface MomentContext<L, M> {
  index: number;
  lasting: L;
  visible: ReadonlySet<string>;
  drawn: ReadonlySet<string>;
  objects: ReadonlyMap<string, ObjectState>;
  previous: StepState<L, M> | null;
}

export interface StateHooks<S, L, M> {
  initial(): L;
  lasting(previous: L, step: S, objects: Map<string, ObjectState>, index: number): L;
  moment(step: S | null, context: MomentContext<L, M>): M;
  gate?(id: string, lasting: L): boolean;
  containers?(id: string, lasting: L): readonly string[] | undefined;
  drawn?(id: string, lasting: L, visible: ReadonlySet<string>): boolean;
  region?(camera: "all" | string[], lasting: L): CameraRegion | null;
  resetsCamera?(previous: L, next: L): boolean;
}

export function computeVisible<O extends SceneObject>(
  index: ObjectIndex<O>,
  objects: ReadonlyMap<string, ObjectState>,
  gate: ((id: string) => boolean) | null,
  containersOf: (id: string) => readonly string[] = (id) => index.containers(id),
): Set<string> {
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();
  const visit = (id: string): boolean => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const object = index.get(id);
    const state = objects.get(id);
    if (!object || !state || visiting.has(id)) return false;
    visiting.add(id);
    let result = !state.hidden;
    if (result && gate) result = gate(id);
    for (const container of containersOf(id)) {
      if (!result) break;
      if (index.get(container)) result = visit(container);
    }
    if (result && object.ends) result = visit(object.ends[0]) && visit(object.ends[1]);
    visiting.delete(id);
    memo.set(id, result);
    return result;
  };
  const out = new Set<string>();
  for (const id of index.ids()) if (visit(id)) out.add(id);
  return out;
}

export function graphFor<L>(index: ObjectIndex<SceneObject>, hooks: Pick<StateHooks<unknown, L, unknown>, "containers">, lasting: L): StepGraph {
  const hook = hooks.containers;
  if (!hook) return new StepGraph(index, (id) => index.containers(id), false);
  const cache = new Map<string, readonly string[]>();
  return new StepGraph(
    index,
    (id) => {
      let list = cache.get(id);
      if (!list) {
        list = hook(id, lasting) ?? index.containers(id);
        cache.set(id, list);
      }
      return list;
    },
    true,
  );
}

function regionOf<L>(camera: "all" | string[], lasting: L, hooks: StateHooks<unknown, L, unknown>): CameraRegion {
  const custom = hooks.region?.(camera, lasting) ?? null;
  if (custom) return custom;
  return camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...camera] };
}

function readLayer(state: ObjectState): Layer {
  return { status: state.status, badge: state.badge, label: state.label, sublabel: state.sublabel };
}

function writeLayer(state: ObjectState, layer: Layer): void {
  state.status = layer.status;
  state.badge = layer.badge;
  state.label = layer.label;
  state.sublabel = layer.sublabel;
}

export function foldStates<O extends SceneObject, S extends StepFields, L, M>(index: ObjectIndex<O>, steps: readonly S[], hooks: StateHooks<S, L, M>): StepState<L, M>[] {
  const generic = index as unknown as ObjectIndex<SceneObject>;
  const build = (stepIndex: number, objects: Map<string, ObjectState>, sets: Map<string, Partial<Layer>>, lasting: L, camera: "all" | string[], step: S | null, previous: StepState<L, M> | null): StepState<L, M> => {
    const gate = hooks.gate ? (id: string) => (hooks.gate as (id: string, lasting: L) => boolean)(id, lasting) : null;
    const graph = graphFor(generic, hooks as StateHooks<unknown, L, unknown>, lasting);
    const containersOf = (id: string) => graph.containers(id);
    const visible = computeVisible(index, objects, gate, containersOf);
    const placed = gate ? computeVisible(index, objects, null, containersOf) : visible;
    const drawnHook = hooks.drawn;
    const drawn = drawnHook ? new Set([...visible].filter((id) => drawnHook(id, lasting, visible))) : visible;
    const focus = step?.focus ? [...step.focus] : null;
    return {
      index: stepIndex,
      objects,
      visible,
      placed,
      drawn,
      graph,
      set: sets,
      camera,
      region: regionOf(camera, lasting, hooks as StateHooks<unknown, L, unknown>),
      focus,
      emphasis: computeEmphasis(focus, graph, visible),
      title: step?.title ?? null,
      pulse: [...new Set(step?.pulse ?? [])],
      callouts: (step?.callout ?? []).map((c) => ({ at: c.at, text: c.text })),
      lasting,
      moment: hooks.moment(step, { index: stepIndex, lasting, visible, drawn, objects, previous }),
    };
  };
  const initial = new Map<string, ObjectState>();
  for (const object of index.objects.values()) initial.set(object.id, initialObjectState(object));
  let base = new Map<string, Layer>();
  for (const [id, state] of initial) base.set(id, readLayer(state));
  let sets = new Map<string, Partial<Layer>>();
  let lasting = hooks.initial();
  let camera: "all" | string[] = "all";
  let objects = initial;
  const states: StepState<L, M>[] = [build(-1, initial, sets, lasting, camera, null, null)];
  steps.forEach((step, stepIndex) => {
    objects = cloneStates(objects);
    for (const [id, state] of objects) {
      const layer = base.get(id);
      if (layer) writeLayer(state, layer);
    }
    const previous = lasting;
    lasting = hooks.lasting(previous, step, objects, stepIndex);
    base = new Map();
    for (const [id, state] of objects) base.set(id, readLayer(state));
    applyShowHide(objects, step.show, step.hide);
    if (step.set) {
      sets = new Map([...sets].map(([id, layer]) => [id, { ...layer }]));
      for (const [id, patch] of Object.entries(step.set)) {
        const definition = index.get(id);
        if (!definition) continue;
        let layer: Partial<Layer> = sets.get(id) ?? {};
        for (const key of PATCH_KEYS) {
          const value = patch[key];
          if (value === undefined) continue;
          if (value === null) layer = Object.fromEntries(Object.entries(layer).filter(([k]) => k !== key)) as Partial<Layer>;
          else (layer as Record<PatchKey, unknown>)[key] = value;
        }
        if (Object.keys(layer).length > 0) sets.set(id, layer);
        else sets.delete(id);
      }
    }
    for (const [id, state] of objects) {
      const layer = sets.get(id);
      if (!layer) continue;
      if (layer.status !== undefined) state.status = layer.status;
      if (layer.badge !== undefined) state.badge = layer.badge;
      if (layer.label !== undefined) state.label = layer.label;
      if (layer.sublabel !== undefined) state.sublabel = layer.sublabel;
    }
    applyMarks(objects, step.mark);
    if (step.camera !== undefined) camera = step.camera === "all" ? "all" : [...step.camera];
    else if (hooks.resetsCamera?.(previous, lasting)) camera = "all";
    states.push(build(stepIndex, objects, sets, lasting, camera, step, states[states.length - 1] ?? null));
  });
  return states;
}
