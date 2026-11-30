import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import { VALUE_STATUSES } from "./schema.js";
import type { ChartCategory, ChartPlot, ChartScene, ChartSeries, ChartThreshold, ChartTile } from "./types.js";

export type ChartType = "tile" | "plot" | "series" | "category" | "value" | "threshold";

export const CHART_TYPES: readonly ObjectType[] = [
  { name: "tile", line: false, hideable: true, noun: "tile", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "plot", line: false, hideable: true, noun: "plot", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "series", line: false, hideable: true, noun: "series", patch: { status: null, badge: false, label: true, sublabel: false } },
  { name: "category", line: false, hideable: true, noun: "category", patch: { status: null, badge: false, label: true, sublabel: false } },
  { name: "value", line: false, hideable: false, noun: "value", patch: { status: VALUE_STATUSES, badge: false, label: false, sublabel: false } },
  { name: "threshold", line: false, hideable: true, noun: "threshold", patch: { status: null, badge: false, label: true, sublabel: false } },
];

export type Look = "dark" | "light" | "accent";

export interface ChartObject extends SceneObject {
  type: ChartType;
  series: string | null;
  category: string | null;
}

export interface ValueInfo {
  id: string;
  series: string;
  category: string;
  defined: number | null;
}

export function valueId(series: string, category: string): string {
  return `${series}.${category}`;
}

export function assignLooks(series: readonly Pick<ChartSeries, "id" | "role">[]): Map<string, Look> {
  const looks = new Map<string, Look>();
  const taken = new Set<Look>();
  const after = series.findIndex((entry) => entry.role === "after");
  const before = series.findIndex((entry) => entry.role === "before");
  if (after >= 0) {
    looks.set((series[after] as ChartSeries).id, "accent");
    taken.add("accent");
  }
  if (before >= 0) {
    looks.set((series[before] as ChartSeries).id, "light");
    taken.add("light");
  }
  if (after >= 0 && !taken.has("light")) {
    for (const index of [after - 1, after + 1]) {
      const neighbour = series[index];
      if (neighbour && neighbour.role === undefined && !looks.has(neighbour.id)) {
        looks.set(neighbour.id, "light");
        taken.add("light");
        break;
      }
    }
  }
  for (const entry of series) {
    if (looks.has(entry.id)) continue;
    const look = (["dark", "light", "accent"] as const).find((candidate) => !taken.has(candidate)) ?? "dark";
    looks.set(entry.id, look);
    taken.add(look);
  }
  return looks;
}

export class ChartModel {
  readonly index = new ObjectIndex<ChartObject>(CHART_TYPES);
  readonly tiles: ChartTile[] = [];
  readonly plot: ChartPlot | null;
  readonly series: ChartSeries[] = [];
  readonly categories: ChartCategory[] = [];
  readonly thresholds: ChartThreshold[] = [];
  readonly values: ValueInfo[] = [];
  readonly valueOf = new Map<string, ValueInfo>();
  readonly tileOf = new Map<string, ChartTile>();
  readonly looks: Map<string, Look>;
  private order = 0;

  constructor(readonly scene: ChartScene) {
    const seen = new Set<string>();
    const fresh = (id: string) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    };
    scene.tiles.forEach((tile, i) => {
      this.add(tile.id, "tile", ["tiles", i], tile, {});
      if (fresh(tile.id)) {
        this.tiles.push(tile);
        this.tileOf.set(tile.id, tile);
      }
    });
    const plot = scene.plot;
    this.plot = plot ?? null;
    if (plot) {
      this.add(plot.id, "plot", ["plot"], plot, {});
      fresh(plot.id);
      plot.series.forEach((entry, i) => {
        this.add(entry.id, "series", ["plot", "series", i], entry, { containers: [plot.id] });
        if (fresh(entry.id)) this.series.push(entry);
      });
      plot.categories.forEach((entry, i) => {
        this.add(entry.id, "category", ["plot", "categories", i], entry, { containers: [plot.id] });
        if (fresh(entry.id)) this.categories.push(entry);
      });
      plot.series.forEach((entry, i) => {
        if (!this.series.includes(entry)) return;
        for (const category of this.categories) {
          const id = valueId(entry.id, category.id);
          const raw = entry.values[category.id];
          const info: ValueInfo = { id, series: entry.id, category: category.id, defined: typeof raw === "number" ? raw : null };
          this.values.push(info);
          this.valueOf.set(id, info);
          this.index.add({ id, type: "value", order: this.order++, path: ["plot", "series", i, "values"], containers: [entry.id, category.id], ends: null, label: null, sublabel: null, hidden: false, change: null, series: entry.id, category: category.id });
        }
      });
      plot.thresholds.forEach((entry, i) => {
        this.add(entry.id, "threshold", ["plot", "thresholds", i], entry, { containers: [plot.id] });
        if (fresh(entry.id)) this.thresholds.push(entry);
      });
    }
    this.looks = assignLooks(this.series);
    this.index.seal();
  }

  private add(id: string, type: ChartType, path: PathPart[], def: { label: string; sublabel?: string; hidden?: boolean; change?: ChartTile["change"] }, extra: Partial<ChartObject>): void {
    this.index.add({ id, type, order: this.order++, path, containers: [], ends: null, label: def.label, sublabel: def.sublabel ?? null, hidden: def.hidden ?? false, change: def.change ?? null, series: null, category: null, ...extra });
  }

  get(id: string): ChartObject | undefined {
    return this.index.get(id);
  }

  typeOf(id: string): ChartType | undefined {
    return this.index.get(id)?.type;
  }

  get stacked(): boolean {
    return this.plot?.kind === "bar" && this.plot.stacked;
  }

  get horizontal(): boolean {
    return this.plot?.kind === "bar" && this.plot.horizontal;
  }

  get kind(): "bar" | "line" | null {
    return this.plot?.kind ?? null;
  }

  get unit(): string | null {
    return this.plot?.unit ?? null;
  }

  get delta(): { before: string; after: string } | null {
    const plot = this.plot;
    if (!plot || !plot.delta || plot.kind !== "bar" || plot.stacked) return null;
    const before = this.series.find((entry) => entry.role === "before");
    const after = this.series.find((entry) => entry.role === "after");
    return before && after ? { before: before.id, after: after.id } : null;
  }

  seriesById(id: string): ChartSeries | undefined {
    return this.series.find((entry) => entry.id === id);
  }

  categoryById(id: string): ChartCategory | undefined {
    return this.categories.find((entry) => entry.id === id);
  }

  thresholdById(id: string): ChartThreshold | undefined {
    return this.thresholds.find((entry) => entry.id === id);
  }

  definitionOf(id: string): ChartTile | ChartPlot | ChartSeries | ChartCategory | ChartThreshold | undefined {
    const type = this.typeOf(id);
    if (type === "tile") return this.tileOf.get(id);
    if (type === "plot") return this.plot ?? undefined;
    if (type === "series") return this.seriesById(id);
    if (type === "category") return this.categoryById(id);
    if (type === "threshold") return this.thresholdById(id);
    return undefined;
  }

  valuesOfSeries(series: string): ValueInfo[] {
    return this.values.filter((value) => value.series === series);
  }

  valuesOfCategory(category: string): ValueInfo[] {
    return this.series.map((entry) => this.valueOf.get(valueId(entry.id, category))).filter((value): value is ValueInfo => value !== undefined);
  }

  initialNumbers(): Map<string, number | null> {
    const out = new Map<string, number | null>();
    for (const tile of this.tiles) out.set(tile.id, tile.value);
    for (const value of this.values) out.set(value.id, value.defined);
    return out;
  }

  definedNumber(id: string): number | null {
    const tile = this.tileOf.get(id);
    if (tile) return tile.value;
    return this.valueOf.get(id)?.defined ?? null;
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
}
