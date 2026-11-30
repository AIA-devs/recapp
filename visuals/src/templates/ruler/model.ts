import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import type { PlacePatch, RulerDerived, RulerGap, RulerPin, RulerRate, RulerReference, RulerScene, RulerWindow } from "./types.js";

export type RulerType = "scale" | "rate" | "window" | "pin" | "gap";

const WINDOW_STATUSES = STATUSES.filter((status) => status !== "active");
const PIN_STATUSES = STATUSES.filter((status) => status !== "active" && status !== "busy");

export const RULER_TYPES: readonly ObjectType[] = [
  { name: "scale", line: false, hideable: false, noun: "scale", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "rate", line: false, hideable: false, noun: "rate", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "window", line: false, hideable: true, noun: "window", patch: { status: WINDOW_STATUSES, badge: true, label: true, sublabel: false } },
  { name: "pin", line: false, hideable: true, noun: "pin", patch: { status: PIN_STATUSES, badge: true, label: true, sublabel: false } },
  { name: "gap", line: true, hideable: true, noun: "gap", patch: { status: ["idle", "active", "error", "off"], badge: false, label: true, sublabel: false } },
];

export interface RulerObject extends SceneObject {
  type: RulerType;
  scale: string | null;
}

export interface Pos {
  from: number;
  to: number;
}

export interface RulerLasting {
  rate: string;
  windows: ReadonlyMap<string, Pos>;
  pins: ReadonlyMap<string, number>;
  named: readonly string[];
}

export interface Mapping {
  k: number;
  r0: number;
  d0: number;
}

export function toRef(m: Mapping, d: number): number {
  return m.r0 + (d - m.d0) / m.k;
}

export function toDer(m: Mapping, r: number): number {
  return m.d0 + (r - m.r0) * m.k;
}

export class RulerModel {
  readonly index = new ObjectIndex<RulerObject>(RULER_TYPES);
  readonly reference: RulerReference;
  readonly derived: RulerDerived;
  readonly rates: string[] = [];
  readonly windows: string[] = [];
  readonly pins: string[] = [];
  readonly gaps: string[] = [];
  readonly lastings: RulerLasting[];
  private readonly rateById = new Map<string, RulerRate>();
  private readonly windowById = new Map<string, RulerWindow>();
  private readonly pinById = new Map<string, RulerPin>();
  private readonly gapById = new Map<string, RulerGap>();
  private readonly mappings = new Map<string, Mapping>();

  constructor(readonly scene: RulerScene) {
    this.reference = scene.reference;
    this.derived = scene.derived;
    let order = 0;
    const scales = new Set([scene.reference.id, scene.derived.id]);
    const add = (object: Omit<RulerObject, "order" | "ends" | "sublabel" | "hidden" | "change"> & Partial<RulerObject>, list: string[] | null) => {
      const fresh = !this.index.get(object.id);
      this.index.add({ ends: null, sublabel: null, hidden: false, change: null, ...object, order: order++ });
      if (fresh && list) list.push(object.id);
    };
    const path = (field: string, i: number | null): PathPart[] => (i === null ? [field] : [field, i]);
    const holder = (id: string) => (scales.has(id) ? [id] : []);
    add({ id: scene.reference.id, type: "scale", path: path("reference", null), containers: [], label: scene.reference.label, change: scene.reference.change ?? null, scale: null }, null);
    add({ id: scene.derived.id, type: "scale", path: path("derived", null), containers: [], label: scene.derived.label, change: scene.derived.change ?? null, scale: null }, null);
    scene.rates.forEach((rate, i) => {
      if (!this.rateById.has(rate.id)) this.rateById.set(rate.id, rate);
      add({ id: rate.id, type: "rate", path: path("rates", i), containers: [], label: rate.label, change: rate.change ?? null, scale: null }, this.rates);
    });
    scene.windows.forEach((window, i) => {
      if (!this.windowById.has(window.id)) this.windowById.set(window.id, window);
      add({ id: window.id, type: "window", path: path("windows", i), containers: holder(window.scale), label: window.label, hidden: window.hidden ?? false, change: window.change ?? null, scale: window.scale }, this.windows);
    });
    scene.pins.forEach((pin, i) => {
      if (!this.pinById.has(pin.id)) this.pinById.set(pin.id, pin);
      add({ id: pin.id, type: "pin", path: path("pins", i), containers: holder(pin.scale), label: pin.label, hidden: pin.hidden ?? false, change: pin.change ?? null, scale: pin.scale }, this.pins);
    });
    scene.gaps.forEach((gap, i) => {
      if (!this.gapById.has(gap.id)) this.gapById.set(gap.id, gap);
      add({ id: gap.id, type: "gap", path: path("gaps", i), containers: [], ends: [gap.from, gap.to], label: gap.label ?? null, hidden: gap.hidden ?? false, change: gap.change ?? null, scale: null }, this.gaps);
    });
    this.index.seal();
    this.lastings = this.fold();
  }

  get scales(): readonly [string, string] {
    return [this.reference.id, this.derived.id];
  }

  isScale(id: string): boolean {
    return id === this.reference.id || id === this.derived.id;
  }

  scaleDef(id: string): RulerReference | RulerDerived | undefined {
    return id === this.reference.id ? this.reference : id === this.derived.id ? this.derived : undefined;
  }

  otherScale(id: string): string {
    return id === this.reference.id ? this.derived.id : this.reference.id;
  }

  typeOf(id: string): RulerType | undefined {
    return this.index.get(id)?.type;
  }

  rateDef(id: string): RulerRate | undefined {
    return this.rateById.get(id);
  }

  windowDef(id: string): RulerWindow | undefined {
    return this.windowById.get(id);
  }

  pinDef(id: string): RulerPin | undefined {
    return this.pinById.get(id);
  }

  gapDef(id: string): RulerGap | undefined {
    return this.gapById.get(id);
  }

  scaleOf(id: string): string | null {
    return this.index.get(id)?.scale ?? null;
  }

  mapping(rate: string): Mapping {
    let known = this.mappings.get(rate);
    if (!known) {
      const def = this.rateById.get(rate) ?? this.scene.rates[0];
      known = { k: (def?.derived ?? 1) / (def?.reference ?? 1), r0: this.derived.align.reference, d0: this.derived.align.derived };
      this.mappings.set(rate, known);
    }
    return known;
  }

  lasting(step: number): RulerLasting {
    const lasting = this.lastings[step + 1];
    if (!lasting) throw new RangeError(`No step ${String(step)} in this scene.`);
    return lasting;
  }

  variants(id: string, key: "label" | "badge"): string[] {
    const out = new Set<string>();
    const base = key === "badge" ? null : this.index.get(id)?.label;
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.[key];
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  marked(id: string): boolean {
    return this.index.get(id)?.change !== null || this.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  private fold(): RulerLasting[] {
    const windows = new Map<string, Pos>();
    const pins = new Map<string, number>();
    for (const [id, window] of this.windowById) windows.set(id, { from: window.from, to: window.to });
    for (const [id, pin] of this.pinById) pins.set(id, pin.at);
    let current: RulerLasting = { rate: this.scene.rates[0]?.id ?? "", windows: new Map(windows), pins: new Map(pins), named: [] };
    const out: RulerLasting[] = [current];
    for (const step of this.scene.steps) {
      const nextWindows = new Map(current.windows);
      const nextPins = new Map(current.pins);
      const named: string[] = [];
      for (const [id, patch] of Object.entries(step.place ?? {})) {
        const window = this.windowById.get(id);
        const pin = this.pinById.get(id);
        if (window) {
          const before = nextWindows.get(id) ?? { from: window.from, to: window.to };
          nextWindows.set(id, patch === null ? { from: window.from, to: window.to } : { from: patch.from ?? before.from, to: patch.to ?? before.to });
          named.push(id);
        } else if (pin) {
          nextPins.set(id, patch === null ? pin.at : (patch.at ?? nextPins.get(id) ?? pin.at));
          named.push(id);
        }
      }
      const rate = step.rate !== undefined && this.rateById.has(step.rate) ? step.rate : current.rate;
      current = { rate, windows: nextWindows, pins: nextPins, named };
      out.push(current);
    }
    return out;
  }
}

export function placeKeys(patch: PlacePatch): string[] {
  return Object.keys(patch).filter((key) => (patch as Record<string, unknown>)[key] !== undefined);
}
