import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import type { Status } from "../../core/schema.js";
import type { Direction, StateDef, StatesScene, TransitionDef } from "./types.js";

export const STATE_STATUSES: readonly Status[] = ["idle", "busy", "ok", "error", "off"];
export const TRANSITION_STATUSES: readonly Status[] = ["idle", "error", "off"];

export const STATES_TYPES: readonly ObjectType[] = [
  { name: "state", line: false, hideable: true, patch: { status: STATE_STATUSES, badge: true, label: true, sublabel: true } },
  { name: "transition", line: true, hideable: true, noun: "transition", patch: { status: TRANSITION_STATUSES, badge: false, label: true, sublabel: false } },
];

export type TransitionKind = "forward" | "within" | "loop" | "backward";

export type Side = "before" | "back" | "forward";

export const SIDE_WORDS: Readonly<Record<Direction, Record<Side, string>>> = {
  right: { before: "top", back: "left", forward: "right" },
  down: { before: "left", back: "top", forward: "bottom" },
};

export interface StatesObject extends SceneObject {
  type: "state" | "transition";
}

export class StatesModel {
  readonly index = new ObjectIndex<StatesObject>(STATES_TYPES);
  readonly states: string[] = [];
  readonly transitions: string[] = [];
  readonly direction: Direction;
  readonly root: string | null;
  readonly layers: string[][] = [];
  readonly unreachable: string[] = [];
  private readonly stateDefs = new Map<string, StateDef>();
  private readonly transitionDefs = new Map<string, TransitionDef>();
  private readonly layerOf = new Map<string, number>();
  private readonly parentOf = new Map<string, string>();
  private readonly outOf = new Map<string, string[]>();
  private readonly intoOf = new Map<string, string[]>();

  constructor(readonly scene: StatesScene) {
    this.direction = scene.direction;
    let order = 0;
    scene.states.forEach((state, i) => {
      const fresh = !this.index.get(state.id);
      this.index.add({ id: state.id, type: "state", order: order++, path: ["states", i], containers: [], ends: null, label: state.label, sublabel: state.sublabel ?? null, hidden: state.hidden === true, change: state.change ?? null });
      if (fresh) {
        this.states.push(state.id);
        this.stateDefs.set(state.id, state);
      }
    });
    scene.transitions.forEach((transition, i) => {
      const fresh = !this.index.get(transition.id);
      this.index.add({ id: transition.id, type: "transition", order: order++, path: ["transitions", i], containers: [], ends: [transition.from, transition.to], label: transition.label ?? null, sublabel: null, hidden: transition.hidden === true, change: transition.change ?? null });
      if (fresh) {
        this.transitions.push(transition.id);
        this.transitionDefs.set(transition.id, transition);
        if (this.stateDefs.has(transition.from) && this.stateDefs.has(transition.to)) {
          this.outOf.set(transition.from, [...(this.outOf.get(transition.from) ?? []), transition.id]);
          this.intoOf.set(transition.to, [...(this.intoOf.get(transition.to) ?? []), transition.id]);
        }
      }
    });
    this.index.seal();
    const start = scene.start;
    this.root = start !== undefined && this.stateDefs.has(start) ? start : (this.states[0] ?? null);
    this.layout();
  }

  private layout(): void {
    const root = this.root;
    if (root === null) return;
    this.layerOf.set(root, 0);
    let frontier = [root];
    while (frontier.length > 0) {
      this.layers.push(frontier);
      const next: string[] = [];
      for (const id of frontier) {
        for (const transition of this.outOf.get(id) ?? []) {
          const to = this.transitionDefs.get(transition)?.to;
          if (to === undefined || this.layerOf.has(to)) continue;
          this.layerOf.set(to, this.layers.length);
          this.parentOf.set(to, id);
          next.push(to);
        }
      }
      frontier = next;
    }
    for (const id of this.states) if (!this.layerOf.has(id)) this.unreachable.push(id);
    if (this.unreachable.length > 0) {
      const layer = this.layers.length;
      for (const id of this.unreachable) this.layerOf.set(id, layer);
      this.layers.push([...this.unreachable]);
    }
  }

  get(id: string): StatesObject | undefined {
    return this.index.get(id);
  }

  isState(id: string): boolean {
    return this.stateDefs.has(id);
  }

  isTransition(id: string): boolean {
    return this.transitionDefs.has(id);
  }

  state(id: string): StateDef | undefined {
    return this.stateDefs.get(id);
  }

  transition(id: string): TransitionDef | undefined {
    return this.transitionDefs.get(id);
  }

  layer(id: string): number {
    return this.layerOf.get(id) ?? 0;
  }

  parent(id: string): string | undefined {
    return this.parentOf.get(id);
  }

  leaving(state: string): readonly string[] {
    return this.outOf.get(state) ?? [];
  }

  entering(state: string): readonly string[] {
    return this.intoOf.get(state) ?? [];
  }

  between(from: string, to: string): string[] {
    return this.leaving(from).filter((id) => this.transitionDefs.get(id)?.to === to);
  }

  kind(transition: string): TransitionKind {
    const def = this.transitionDefs.get(transition);
    if (!def || def.from === def.to) return "loop";
    const a = this.layer(def.from);
    const b = this.layer(def.to);
    if (b === a) return "within";
    return b > a ? "forward" : "backward";
  }

  isFinal(state: string): boolean {
    return this.stateDefs.get(state)?.final === true;
  }

  variants(id: string, key: "label" | "sublabel" | "badge"): string[] {
    const object = this.index.get(id);
    const out = new Set<string>();
    const base = key === "badge" ? null : object?.[key];
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.[key];
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  statused(id: string): boolean {
    return this.scene.steps.some((step) => {
      const status = step.set?.[id]?.status;
      return typeof status === "string" && status !== "idle";
    });
  }

  marked(id: string): boolean {
    return this.index.get(id)?.change !== null || this.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  sideEnds(state: string): Record<Side, number> {
    const out: Record<Side, number> = { before: 0, back: 0, forward: 0 };
    for (const id of this.leaving(state)) {
      const kind = this.kind(id);
      if (kind === "loop") out.before += 2;
      else if (kind === "backward") out.before += 1;
      else out.forward += 1;
    }
    for (const id of this.entering(state)) {
      const kind = this.kind(id);
      if (kind === "backward") out.before += 1;
      else if (kind === "within") out.forward += 1;
      else if (kind === "forward") out.back += 1;
    }
    return out;
  }

  tags(): string[] {
    const out = new Set<string>();
    for (const step of this.scene.steps) if (typeof step.tag === "string") out.add(step.tag);
    return [...out];
  }

  hasCallouts(): boolean {
    return this.scene.steps.some((step) => (step.callout ?? []).length > 0);
  }
}
