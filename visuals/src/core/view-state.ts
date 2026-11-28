import type { CameraRegion } from "./frame.js";
import { computeVisible, graphFor, type StateHooks, type StepState } from "./fold.js";
import type { ObjectIndex, SceneObject } from "./objects.js";
import { computeEmphasis } from "./state.js";

export function restate<L, M>(index: ObjectIndex<SceneObject>, hooks: StateHooks<never, L, M>, state: StepState<L, M>, lasting: L): StepState<L, M> {
  if (lasting === state.lasting) return state;
  const gateHook = hooks.gate;
  const gate = gateHook ? (id: string) => gateHook(id, lasting) : null;
  const graph = graphFor(index, hooks as StateHooks<unknown, L, unknown>, lasting);
  const containersOf = (id: string) => graph.containers(id);
  const visible = computeVisible(index, state.objects, gate, containersOf);
  const placed = gate ? computeVisible(index, state.objects, null, containersOf) : visible;
  const drawnHook = hooks.drawn;
  const drawn = drawnHook ? new Set([...visible].filter((id) => drawnHook(id, lasting, visible))) : visible;
  const custom = hooks.region?.(state.camera, lasting) ?? null;
  const region: CameraRegion = custom ?? (state.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...state.camera] });
  return { ...state, visible, placed, drawn, graph, region, emphasis: computeEmphasis(state.focus, graph, visible), lasting };
}
