import { sameRegion } from "./frame.js";
import type { StepFields, StepState } from "./fold.js";
import type { ObjectIndex, SceneObject } from "./objects.js";
import { TIMING, type ActionSeed } from "./timeline.js";

export type VisibilityCarrier = { kind: "own"; id: string } | { kind: "template" };

export interface CarrierContext<L, M> {
  index: ObjectIndex<SceneObject>;
  prev: StepState<L, M>;
  cur: StepState<L, M>;
  gate: ((id: string, lasting: L) => boolean) | null;
  drawn?: ((id: string, lasting: L, visible: ReadonlySet<string>) => boolean) | null;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function levelCarrier<L, M>(ctx: CarrierContext<L, M>, id: string, depth: number): VisibilityCarrier {
  const object = ctx.index.get(id);
  if (!object || depth > 32) return { kind: "own", id };
  if (ctx.gate && ctx.gate(id, ctx.prev.lasting) !== ctx.gate(id, ctx.cur.lasting)) return { kind: "template" };
  const before = ctx.prev.graph.containers(id);
  const after = ctx.cur.graph.containers(id);
  if (!sameList(before, after)) return { kind: "template" };
  for (const container of after) {
    if (!ctx.index.get(container)) continue;
    if (ctx.prev.visible.has(container) !== ctx.cur.visible.has(container)) return levelCarrier(ctx, container, depth + 1);
  }
  return { kind: "own", id };
}

export function visibilityCarrier<L, M>(ctx: CarrierContext<L, M>, id: string, depth = 0): VisibilityCarrier {
  if (ctx.prev.visible.has(id) === ctx.cur.visible.has(id)) return { kind: "template" };
  const drawn = ctx.drawn;
  if (drawn && (!drawn(id, ctx.prev.lasting, ctx.prev.visible) || !drawn(id, ctx.cur.lasting, ctx.cur.visible))) return { kind: "template" };
  // A line that becomes visible or not because an end did goes with that end (3.8, appear): when the
  // template's action carries the end in or out of the picture, it carries the line too. An end drawn at
  // neither step (the far end of a stub) carries nothing.
  const ends = ctx.index.get(id)?.ends;
  if (ends && depth < 8) {
    for (const end of ends) {
      if (ctx.prev.visible.has(end) === ctx.cur.visible.has(end)) continue;
      if (!ctx.prev.drawn.has(end) && !ctx.cur.drawn.has(end)) continue;
      if (visibilityCarrier(ctx, end, depth + 1).kind === "template") return { kind: "template" };
    }
  }
  return levelCarrier(ctx, id, 0);
}

function indexIn(list: readonly string[] | undefined, id: string): number {
  const index = list?.indexOf(id) ?? -1;
  return index < 0 ? Infinity : index;
}

function unique(list: readonly string[] | undefined): string[] {
  return [...new Set(list ?? [])];
}

function dimmedChanged<L, M>(prev: StepState<L, M>, cur: StepState<L, M>): boolean {
  for (const [id, emphasis] of cur.emphasis) {
    if ((emphasis === "dimmed") !== (prev.emphasis.get(id) === "dimmed")) return true;
  }
  return false;
}

export function commonSeeds<L, M>(ctx: CarrierContext<L, M>, step: StepFields): ActionSeed[] {
  const { index, prev, cur } = ctx;
  const seeds: ActionSeed[] = [];
  const order = (id: string) => index.order(id);
  const main = { at: "t0", duration: TIMING.main } as const;
  const short = { at: "t0", duration: TIMING.short } as const;

  for (const object of index.objects.values()) {
    if (prev.drawn.has(object.id) === cur.drawn.has(object.id)) continue;
    const carrier = visibilityCarrier(ctx, object.id);
    if (carrier.kind !== "own" || carrier.id !== object.id) continue;
    const appearing = cur.drawn.has(object.id);
    const kind = appearing ? "appear" : "disappear";
    seeds.push({ id: `${kind}:${object.id}`, kind, targets: [object.id], stepOrder: indexIn(appearing ? step.show : step.hide, object.id), sceneOrder: object.order, timing: main });
  }
  Object.keys(step.set ?? {}).forEach((id, i) => seeds.push({ id: `set:${id}`, kind: "set", targets: [id], stepOrder: i, sceneOrder: order(id), timing: main, waitFor: id }));
  Object.keys(step.mark ?? {}).forEach((id, i) => seeds.push({ id: `mark:${id}`, kind: "mark", targets: [id], stepOrder: i, sceneOrder: order(id), timing: main, waitFor: id }));
  if (dimmedChanged(prev, cur)) seeds.push({ id: "focus", kind: "focus", targets: unique(step.focus), stepOrder: 0, sceneOrder: 0, timing: main });
  unique(step.pulse).forEach((id, i) => seeds.push({ id: `pulse:${id}`, kind: "pulse", targets: [id], stepOrder: i, sceneOrder: order(id), timing: short, waitFor: id }));
  (step.callout ?? []).forEach((callout, i) => seeds.push({ id: `callout:${String(i)}`, kind: "callout", targets: [callout.at], stepOrder: i, sceneOrder: order(callout.at), timing: short }));
  if (step.title !== undefined) seeds.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: short });
  if (!sameRegion(prev.region, cur.region)) {
    const region = cur.region;
    const targets = region.kind === "ids" ? unique(region.ids) : region.kind === "open" ? [region.id] : [];
    seeds.push({ id: "camera", kind: "camera", targets, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return seeds;
}
