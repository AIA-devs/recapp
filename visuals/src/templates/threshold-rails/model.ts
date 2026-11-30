import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import type { TrGhost, TrIteration, TrRail, TrScene } from "./types.js";

export type TrType = "iteration" | "rail" | "ghost";

export const TR_TYPES: readonly ObjectType[] = [
  { name: "iteration", line: false, hideable: false, noun: "iteration", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "rail", line: false, hideable: true, noun: "rail", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "ghost", line: false, hideable: true, noun: "ghost", patch: { status: null, badge: false, label: true, sublabel: true } },
];

export interface TrObject extends SceneObject {
  type: TrType;
  of: string | null;
}

export class TrModel {
  readonly index = new ObjectIndex<TrObject>(TR_TYPES);
  readonly rails: TrRail[] = [];
  readonly iterations: TrIteration[] = [];
  readonly ghosts: TrGhost[] = [];
  readonly enter: TrRail | undefined;
  readonly stay: TrRail | undefined;
  private readonly position = new Map<string, number>();
  private order = 0;

  constructor(readonly scene: TrScene) {
    const seen = new Set<string>();
    const fresh = (id: string) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    };
    scene.rails.forEach((rail, i) => {
      this.add(rail.id, "rail", ["rails", i], rail, rail.hidden ?? false, null);
      if (fresh(rail.id)) this.rails.push(rail);
    });
    scene.iterations.forEach((iteration, i) => {
      this.add(iteration.id, "iteration", ["iterations", i], iteration, false, null);
      if (fresh(iteration.id)) {
        this.position.set(iteration.id, this.iterations.length);
        this.iterations.push(iteration);
      }
    });
    scene.ghosts.forEach((ghost, i) => {
      this.add(ghost.id, "ghost", ["ghosts", i], ghost, ghost.hidden ?? false, ghost.of);
      if (fresh(ghost.id)) this.ghosts.push(ghost);
    });
    this.enter = this.rails.find((rail) => rail.role === "enter");
    this.stay = this.rails.find((rail) => rail.role === "stay");
    this.index.seal();
  }

  private add(id: string, type: TrType, path: PathPart[], def: { label: string; sublabel?: string; change?: TrRail["change"] }, hidden: boolean, of: string | null): void {
    this.index.add({ id, type, order: this.order++, path, containers: [], ends: null, label: def.label, sublabel: def.sublabel ?? null, hidden, change: def.change ?? null, of });
  }

  typeOf(id: string): TrType | undefined {
    return this.index.get(id)?.type;
  }

  positionOf(id: string): number {
    return this.position.get(id) ?? -1;
  }

  iterationById(id: string): TrIteration | undefined {
    return this.iterations[this.positionOf(id)];
  }

  railById(id: string): TrRail | undefined {
    return this.rails.find((rail) => rail.id === id);
  }

  ghostById(id: string): TrGhost | undefined {
    return this.ghosts.find((ghost) => ghost.id === id);
  }

  get unit(): string | null {
    return this.scene.y.unit ?? null;
  }

  get failing(): boolean {
    return this.iterations.some((iteration) => iteration.value === undefined);
  }

  definitionOf(id: string): TrIteration | TrRail | TrGhost | undefined {
    const type = this.typeOf(id);
    if (type === "iteration") return this.iterationById(id);
    if (type === "rail") return this.railById(id);
    if (type === "ghost") return this.ghostById(id);
    return undefined;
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

  hasCallouts(): boolean {
    return this.scene.steps.some((step) => (step.callout ?? []).length > 0);
  }
}
