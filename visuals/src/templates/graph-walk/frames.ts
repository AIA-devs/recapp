import type { StepMachine } from "../../core/machine.js";
import { AnFacts } from "../anatomy/facts.js";
import { ESTIMATE_METRICS } from "../anatomy/metrics.js";
import { skeletonOf as anatomySkeleton } from "../anatomy/sizes.js";
import type { GwModel, GwObject } from "./model.js";
import { planOf } from "./plan.js";
import { skeletonOf, U } from "./sizes.js";
import { ESTIMATE } from "./sizes.js";
import type { GwLasting, GwMoment } from "./state.js";
import type { GwStep } from "./types.js";

export interface OpenedFrame {
  id: string;
  kind: "node" | "edge";
  width: number;
  height: number;
}

type Machine = StepMachine<GwObject, GwStep, GwLasting, GwMoment>;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function openedFrames(model: GwModel, machine: Machine): OpenedFrame[] {
  if (model.anatomies.size === 0) return [];
  const plan = planOf(model, machine);
  const scene = model.scene;
  const skeleton = skeletonOf(plan, model.layers().layers, scene.direction, scene.queue.label, ESTIMATE);
  const band = skeleton.band;
  const out: OpenedFrame[] = [];
  for (const [id, instance] of model.anatomies) {
    const sk = anatomySkeleton(instance, new AnFacts(instance.model, scene.steps), ESTIMATE_METRICS);
    const wi = sk.picture.w;
    const hi = sk.picture.h;
    const edge = model.edge(id);
    const right = scene.direction === "right";
    if (edge) {
      const a = skeleton.columns.get(edge.from);
      const b = skeleton.columns.get(edge.to);
      const sw = (column: typeof a) => Math.max(column?.body.w ?? 0, column?.plate.w ?? 0);
      const sh = (column: typeof a) => (column?.body.h ?? 0) + (column?.plate.h ?? 0);
      if (right) out.push({ id, kind: "edge", width: round(wi + (sw(a) + U.gap) + (sw(b) + U.gap) + U.side), height: round(Math.max(hi, sh(a), sh(b)) + U.title + U.vertical + band) });
      else out.push({ id, kind: "edge", width: round(Math.max(wi, sw(a), sw(b)) + U.side), height: round(hi + sh(a) + sh(b) + 2 * U.gap + U.title + U.vertical + band) });
      continue;
    }
    const edges = model.edgesAt(id);
    const stubs = edges.map((edgeId) => {
      const other = model.other(edgeId, id) ?? "";
      const def = model.edge(edgeId);
      const label = def?.label ?? (def !== undefined && def.count > 1 ? `×${String(def.count)}` : "");
      return `${label}${label !== "" ? "  " : ""}${model.label(other)}`.length;
    });
    if (edges.length === 0) out.push({ id, kind: "node", width: round(wi + U.side), height: round(hi + U.title + U.vertical + band) });
    else if (right) out.push({ id, kind: "node", width: round(wi + 2 * (3.6 + 0.55 * Math.max(...stubs)) + U.side), height: round(Math.max(hi, 2.6 * edges.length + 1.2) + U.title + U.vertical + band) });
    else out.push({ id, kind: "node", width: round(Math.max(wi, 1.2 + stubs.reduce((a, n) => a + 0.55 * n + 1.2, 0)) + U.side), height: round(hi + U.title + 2 * 3.9 + U.vertical + band) });
  }
  return out;
}
