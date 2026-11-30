import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import { BAND_STATUSES } from "./schema.js";
import type { RangeBand, RangeComparison, RangeGhost, RangePlot, RangeScene, RangeTile } from "./types.js";

export type RangeType = "tile" | "comparison" | "plot" | "band" | "ghost";
export type Place = "below" | "above" | "at";

export const RANGE_TYPES: readonly ObjectType[] = [
  { name: "tile", line: false, hideable: true, noun: "tile", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "comparison", line: false, hideable: true, noun: "comparison", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "plot", line: false, hideable: false, noun: "plot", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "band", line: false, hideable: true, noun: "band", patch: { status: BAND_STATUSES, badge: false, label: true, sublabel: false } },
  { name: "ghost", line: false, hideable: true, noun: "ghost", patch: { status: null, badge: false, label: true, sublabel: true } },
];

export interface RangeObject extends SceneObject {
  type: RangeType;
  of: string | null;
}

export function placeOf(band: Pick<RangeBand, "from" | "to">, at: number): Place {
  if (band.to <= at) return "below";
  if (band.from >= at) return "above";
  return "at";
}

export class RangeModel {
  readonly index = new ObjectIndex<RangeObject>(RANGE_TYPES);
  readonly plot: RangePlot;
  readonly bands: RangeBand[] = [];
  readonly tiles: RangeTile[] = [];
  readonly comparisons: RangeComparison[] = [];
  readonly ghosts: RangeGhost[] = [];
  readonly drainTargets = new Set<string>();
  private readonly defs = new Map<string, RangeBand | RangeTile | RangeComparison | RangeGhost | RangePlot>();

  constructor(readonly scene: RangeScene) {
    this.plot = scene.plot;
    let order = 0;
    const add = (id: string, type: RangeType, path: (string | number)[], def: { label?: string; sublabel?: string; hidden?: boolean; change?: RangeTile["change"] }, extra: Partial<RangeObject> = {}) => {
      const fresh = !this.index.get(id);
      this.index.add({ id, type, order: order++, path, containers: [], ends: null, label: def.label ?? null, sublabel: def.sublabel ?? null, hidden: def.hidden === true, change: def.change ?? null, of: null, ...extra });
      return fresh;
    };
    scene.tiles.forEach((tile, i) => {
      if (add(tile.id, "tile", ["tiles", i], tile)) {
        this.tiles.push(tile);
        this.defs.set(tile.id, tile);
      }
    });
    scene.comparisons.forEach((comparison, i) => {
      if (add(comparison.id, "comparison", ["comparisons", i], comparison)) {
        this.comparisons.push(comparison);
        this.defs.set(comparison.id, comparison);
      }
    });
    add(scene.plot.id, "plot", ["plot"], scene.plot);
    this.defs.set(scene.plot.id, scene.plot);
    scene.plot.bands.forEach((band, i) => {
      if (add(band.id, "band", ["plot", "bands", i], band, { containers: [scene.plot.id] })) {
        this.bands.push(band);
        this.defs.set(band.id, band);
      }
    });
    scene.ghosts.forEach((ghost, i) => {
      if (add(ghost.id, "ghost", ["ghosts", i], { ...ghost, hidden: ghost.hidden !== false }, { of: ghost.of })) {
        this.ghosts.push(ghost);
        this.defs.set(ghost.id, ghost);
      }
    });
    for (const step of scene.steps) for (const id of Object.values(step.drain ?? {})) if (id !== null && this.tileOf(id)) this.drainTargets.add(id);
    this.index.seal();
  }

  typeOf(id: string): RangeType | undefined {
    return this.index.get(id)?.type;
  }

  tileOf(id: string): RangeTile | undefined {
    return this.typeOf(id) === "tile" ? (this.defs.get(id) as RangeTile) : undefined;
  }

  bandOf(id: string): RangeBand | undefined {
    return this.typeOf(id) === "band" ? (this.defs.get(id) as RangeBand) : undefined;
  }

  comparisonOf(id: string): RangeComparison | undefined {
    return this.typeOf(id) === "comparison" ? (this.defs.get(id) as RangeComparison) : undefined;
  }

  ghostOf(id: string): RangeGhost | undefined {
    return this.typeOf(id) === "ghost" ? (this.defs.get(id) as RangeGhost) : undefined;
  }

  ghostFor(tile: string): RangeGhost | undefined {
    return this.ghosts.find((ghost) => ghost.of === tile);
  }

  definitionOf(id: string): RangeBand | RangeTile | RangeComparison | RangeGhost | RangePlot | undefined {
    return this.defs.get(id);
  }

  get cursorStart(): number | null {
    return this.plot.cursor?.at ?? null;
  }

  bandAt(at: number): RangeBand | null {
    return this.bands.find((band) => placeOf(band, at) === "at") ?? null;
  }

  activeValue(at: number): number {
    return this.bandAt(at)?.value ?? 0;
  }

  onSide(side: "below" | "above", at: number): RangeBand[] {
    return this.bands.filter((band) => placeOf(band, at) === side);
  }

  variants(id: string, key: "label" | "sublabel" | "badge"): string[] {
    const out = new Set<string>();
    const base = key === "badge" ? null : this.index.get(id)?.[key];
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.[key];
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  get hasCallout(): boolean {
    return this.scene.steps.some((step) => (step.callout?.length ?? 0) > 0);
  }
}
