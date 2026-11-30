import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import { applyFields, emptyLasting, fieldSeeds, type FormulaLasting, type Names } from "../formula/state.js";
import type { FormulaFields } from "../formula/types.js";
import type { GwModel } from "./model.js";
import type { GwStep } from "./types.js";
import { applyWalk, deriveHops, initialWalk, visibilityOf, waves, type Hop, type HopConflict, type Walk } from "./walk.js";

export interface GwLasting {
  walk: Walk;
  open: string | null;
  formula: FormulaLasting;
}

export interface GwMoment {
  hops: Hop[];
  conflicts: HopConflict[];
  waves: string[][];
  ended: string[];
}

export type GwState = StepState<GwLasting, GwMoment>;

export type Fill = "none" | "visited" | "current";

export interface Slot {
  column: "queue" | "visited";
  index: number;
}

export const GW_KINDS = ["visit", "hop", "chip", "value", "fail", "taint", "put", "strike"] as const;

export function formulaFields(step: GwStep): FormulaFields {
  return step as unknown as FormulaFields;
}

export function formulaNames(model: GwModel): Names {
  return { symbol: (id) => model.formulaSymbols.includes(id), term: (id) => model.formulaTerms.includes(id) };
}

export const LOSER_MS = 2100;
export const HOP_MS = 1200;
export const WAVE_MS = 400;

export function fillOf(walk: Walk, id: string): Fill {
  return walk.current.includes(id) ? "current" : walk.visited.includes(id) ? "visited" : "none";
}

export function slotOf(walk: Walk, id: string, hasVisited: boolean): Slot | null {
  const queued = walk.queue.indexOf(id);
  if (queued >= 0) return { column: "queue", index: queued };
  if (!hasVisited) return null;
  const visited = walk.visited.indexOf(id);
  return visited >= 0 ? { column: "visited", index: visited } : null;
}

export function sameSlot(a: Slot | null, b: Slot | null): boolean {
  return a === b || (a !== null && b !== null && a.column === b.column && a.index === b.index);
}

export function sameSet(a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>): boolean {
  if (a.size !== b.size) return false;
  for (const key of a.keys()) if (!b.has(key)) return false;
  return true;
}

export function chipAction(id: string): string {
  return `chip:${id}`;
}

export function valueAction(id: string): string {
  return `value:${id}`;
}

export function failAction(id: string): string {
  return `fail:${id}`;
}

function indexIn(list: readonly string[] | undefined, id: string): number {
  const at = list?.indexOf(id) ?? -1;
  return at < 0 ? Infinity : at;
}

export function gwHooks(model: GwModel): TemplateHooks<GwStep, GwLasting, GwMoment> {
  const hasVisited = model.scene.queue.visited !== false;
  const names = formulaNames(model);
  return {
    kinds: GW_KINDS,
    initial: () => ({ walk: initialWalk(model), open: null, formula: emptyLasting() }),
    lasting: (previous, step, objects) => {
      const hidden = (id: string): boolean => {
        if (step.show?.includes(id)) return false;
        if (step.hide?.includes(id)) return true;
        return objects.get(id)?.hidden === true;
      };
      const walk = applyWalk(model, previous.walk, step, visibilityOf(model, hidden));
      const open = step.open === undefined ? previous.open : step.open;
      const formula = model.formulas.size > 0 ? applyFields(names, previous.formula, formulaFields(step)) : previous.formula;
      return walk === previous.walk && open === previous.open && formula === previous.formula ? previous : { walk, open, formula };
    },
    moment: (step, context) => {
      const previous = context.previous?.lasting.walk ?? initialWalk(model);
      if (!step) return { hops: [], conflicts: [], waves: [], ended: [] };
      const vis = visibilityOf(model, (id) => context.objects.get(id)?.hidden === true);
      const now = context.lasting.walk;
      const { list, conflicts } = deriveHops(model, step, previous, now, vis);
      const grouped = waves(model, previous.taint, now.taint, now.failures, vis);
      const ended = model.nodes.filter((id) => previous.taint.has(id) && !now.taint.has(id));
      return { hops: list, conflicts, waves: grouped, ended };
    },
    gate: (id, lasting) => {
      const object = model.get(id);
      return object?.kind !== "inner" || lasting.open === object.holder;
    },
    drawn: (id, lasting, visible) => {
      const object = model.get(id);
      if (!object) return false;
      if (lasting.open !== null) return id === lasting.open || (object.kind === "inner" && object.holder === lasting.open);
      if (object.kind === "inner") return false;
      if (object.kind === "queue") return model.queueDrawn;
      if (object.kind === "ghost") return object.of !== null && visible.has(object.of);
      return true;
    },
    region: (camera, lasting) => (camera === "all" && lasting.open !== null ? { kind: "open", id: lasting.open } : null),
    resetsCamera: (previous, next) => previous.open !== next.open,
    gateReason: (id, state) => {
      const object = model.get(id);
      if (object?.kind === "inner" && object.holder !== null && state.lasting.open !== object.holder) return `it is inside ${quote(object.holder)}, which is not open`;
      return undefined;
    },
    gateHint: (id) => {
      const holder = model.get(id)?.holder;
      return holder ? `open ${quote(holder)} with "open"` : undefined;
    },
    drawnReason: (_id, state) => (state.lasting.open === null ? undefined : `while ${quote(state.lasting.open)} is open, only it and what is inside it are drawn`),
    nameable: (id, field) => {
      const kind = model.kindOf(id);
      if (kind === "queue" && (field === "show" || field === "hide")) return { message: "The queue cannot be hidden.", hint: "The queue panel is drawn while a step visits or queues a node. Leave it out of \"show\" and \"hide\"." };
      if (kind === "ghost" && field === "mark") return { message: `${quote(id)} is a ghost, which cannot be marked.`, hint: "Mark the real object; the ghost is what did not happen." };
      return undefined;
    },
    seeds: (context, step): ActionSeed[] => {
      const { prev, cur } = context;
      const seeds: ActionSeed[] = [];
      const before = prev.lasting.walk;
      const after = cur.lasting.walk;
      if (prev.lasting.open !== cur.lasting.open) {
        const closing = prev.lasting.open !== null ? [prev.lasting.open] : [];
        const opening = cur.lasting.open !== null ? [cur.lasting.open] : [];
        seeds.push({ id: "open", kind: "open", targets: [...closing, ...opening], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      const changed = model.nodes.filter((id) => fillOf(before, id) !== fillOf(after, id));
      if (changed.length > 0) {
        const targets = [...after.current.filter((id) => changed.includes(id)), ...changed.filter((id) => !after.current.includes(id))];
        seeds.push({ id: "visit", kind: "visit", targets, stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: TIMING.main } });
      }
      const reached = new Set<string>();
      for (const hop of cur.moment.hops) {
        const loser = hop.kind === "loser";
        if (hop.to !== null) reached.add(hop.to);
        seeds.push({
          id: hop.id,
          kind: "hop",
          targets: hop.to === null ? [hop.edge] : [hop.edge, hop.to],
          stepOrder: hop.index,
          sceneOrder: 0,
          timing: { at: "mover", segments: [{ duration: loser ? LOSER_MS : HOP_MS, arrives: [hop.to ?? hop.edge] }], self: null },
        });
      }
      const named = [...(typeof step.visit === "string" ? [step.visit] : Array.isArray(step.visit) ? step.visit : []), ...(step.enqueue ?? [])];
      for (const id of model.nodes) {
        const was = slotOf(before, id, hasVisited);
        const is = slotOf(after, id, hasVisited);
        if (sameSlot(was, is)) continue;
        const entering = was === null && is?.column === "queue";
        seeds.push({
          id: chipAction(id),
          kind: "chip",
          targets: [id],
          stepOrder: indexIn(named, id),
          sceneOrder: model.index.order(id),
          timing: { at: "mover", segments: [{ duration: TIMING.main, arrives: [] }], self: null },
          ...(entering && reached.has(id) ? { waitFor: id } : {}),
        });
      }
      const carriedValue = new Set(cur.moment.hops.filter((hop) => hop.kind !== "loser" && hop.carries.includes("value") && hop.to !== null).map((hop) => hop.to as string));
      const written = Object.keys(step.write ?? {});
      for (const id of model.nodes) {
        if (before.values.get(id) === after.values.get(id) || carriedValue.has(id)) continue;
        seeds.push({ id: valueAction(id), kind: "value", targets: [id], stepOrder: indexIn(written, id), sceneOrder: model.index.order(id), timing: { at: "t1", duration: TIMING.main } });
      }
      const carriedFailure = new Set(cur.moment.hops.filter((hop) => hop.kind === "fail").map((hop) => hop.edge));
      const failed = Object.keys(step.fail ?? {});
      for (const id of model.edges) {
        if (before.failures.get(id) === after.failures.get(id) || carriedFailure.has(id)) continue;
        seeds.push({ id: failAction(id), kind: "fail", targets: [id], stepOrder: indexIn(failed, id), sceneOrder: model.index.order(id), timing: { at: "t1", duration: TIMING.main } });
      }
      if (model.formulas.size > 0) seeds.push(...fieldSeeds(names, formulaFields(step), (id) => model.index.order(id)));
      if (!sameSet(before.taint, after.taint)) {
        const becoming = cur.moment.waves.flat();
        seeds.push({
          id: "taint",
          kind: "taint",
          targets: [...becoming, ...cur.moment.ended],
          stepOrder: 0,
          sceneOrder: 0,
          timing: { at: "t1", duration: Math.max(1, cur.moment.waves.length) * WAVE_MS },
        });
      }
      return seeds;
    },
  };
}
