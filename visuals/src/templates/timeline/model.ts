import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { computeAxis, type Axis } from "./axis.js";
import { parseClock } from "./numbers.js";
import type { TimelineScene, Unit } from "./types.js";

export const SPAN_STATUSES = ["idle", "busy", "ok", "error", "off"] as const;
export const EVENT_STATUSES = ["idle", "ok", "error", "off"] as const;

export const TIMELINE_TYPES: readonly ObjectType[] = [
  { name: "group", line: false, hideable: true, noun: "group", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "lane", line: false, hideable: false, noun: "lane", patch: { status: null, badge: true, label: true, sublabel: true } },
  { name: "span", line: false, hideable: true, noun: "span", patch: { status: SPAN_STATUSES, badge: true, label: true, sublabel: false } },
  { name: "event", line: false, hideable: true, noun: "event", patch: { status: EVENT_STATUSES, badge: false, label: true, sublabel: false } },
];

export type TimelineType = "group" | "lane" | "span" | "event";

export interface TimelineObject extends SceneObject {
  type: TimelineType;
  lane: string | null;
  group: string | null;
}

export interface SpanTime {
  start: number;
  end: number;
}

export interface TimelineLasting {
  spans: ReadonlyMap<string, SpanTime>;
  events: ReadonlyMap<string, number>;
  now: number | null;
  named: readonly string[];
}

export type Progress = "done" | "running" | "pending";

export function spanProgress(time: SpanTime, now: number | null): Progress | null {
  if (now === null) return null;
  if (time.end <= now) return "done";
  return time.start < now ? "running" : "pending";
}

export function eventProgress(time: number, now: number | null): Progress | null {
  if (now === null) return null;
  return time <= now ? "done" : "pending";
}

export class TimelineModel {
  readonly index = new ObjectIndex<TimelineObject>(TIMELINE_TYPES);
  readonly groups: string[] = [];
  readonly lanes: string[] = [];
  readonly spans: string[] = [];
  readonly events: string[] = [];
  readonly lastings: TimelineLasting[];
  readonly unit: Unit;
  readonly clock: number | null;
  readonly max: number;
  private axisCache: Axis | null = null;
  private readonly laneIds: Set<string>;
  private readonly groupIds: Set<string>;

  constructor(readonly scene: TimelineScene) {
    this.unit = scene.unit;
    this.clock = parseClock(scene.clock);
    this.groupIds = new Set(scene.groups.map((group) => group.id));
    this.laneIds = new Set(scene.lanes.map((lane) => lane.id));
    let order = 0;
    const add = (object: Omit<TimelineObject, "order" | "ends" | "sublabel" | "hidden" | "change"> & Partial<TimelineObject>, list: string[]) => {
      const fresh = !this.index.get(object.id);
      this.index.add({ ends: null, sublabel: null, hidden: false, change: null, ...object, order: order++ });
      if (fresh) list.push(object.id);
    };
    scene.groups.forEach((group, i) => add({ id: group.id, type: "group", path: ["groups", i], containers: [], label: group.label, hidden: group.hidden ?? false, change: group.change ?? null, lane: null, group: null }, this.groups));
    scene.lanes.forEach((lane, i) => {
      const group = lane.group !== undefined && this.groupIds.has(lane.group) ? lane.group : null;
      add({ id: lane.id, type: "lane", path: ["lanes", i], containers: group === null ? [] : [group], label: lane.label, sublabel: lane.sublabel ?? null, change: lane.change ?? null, lane: null, group }, this.lanes);
    });
    scene.spans.forEach((span, i) => {
      const lane = this.laneIds.has(span.lane) ? span.lane : null;
      add({ id: span.id, type: "span", path: ["spans", i], containers: lane === null ? [] : [lane], label: span.label, hidden: span.hidden ?? false, change: span.change ?? null, lane, group: null }, this.spans);
    });
    scene.events.forEach((event, i) => {
      const lane = event.lane !== undefined && this.laneIds.has(event.lane) ? event.lane : null;
      add({ id: event.id, type: "event", path: ["events", i], containers: lane === null ? [] : [lane], label: event.label, hidden: event.hidden ?? false, change: event.change ?? null, lane, group: null }, this.events);
    });
    this.index.seal();
    this.lastings = this.foldTimes();
    this.max = this.computeMax();
  }

  get(id: string): TimelineObject | undefined {
    return this.index.get(id);
  }

  typeOf(id: string): TimelineType | undefined {
    return this.index.get(id)?.type;
  }

  isTimed(id: string): boolean {
    const type = this.typeOf(id);
    return type === "span" || type === "event";
  }

  laneOf(id: string): string | null {
    return this.index.get(id)?.lane ?? null;
  }

  groupOf(lane: string): string | null {
    return this.index.get(lane)?.group ?? null;
  }

  lanesOf(group: string): string[] {
    return this.lanes.filter((id) => this.groupOf(id) === group);
  }

  spansOf(lane: string): string[] {
    return this.spans.filter((id) => this.laneOf(id) === lane);
  }

  eventsOf(lane: string | null): string[] {
    return this.events.filter((id) => this.laneOf(id) === lane);
  }

  lasting(step: number): TimelineLasting {
    const lasting = this.lastings[step + 1];
    if (!lasting) throw new RangeError(`No step ${String(step)} in this scene.`);
    return lasting;
  }

  get axis(): Axis {
    if (!this.axisCache) this.axisCache = computeAxis(this.max > 0 ? this.max : 1, this.unit, this.clock);
    return this.axisCache;
  }

  everNow(): boolean {
    return this.lastings.some((lasting) => lasting.now !== null) || this.scene.steps.some((step) => typeof step.now === "number");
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

  longest(id: string, key: "label" | "sublabel" | "badge"): string | null {
    let best: string | null = null;
    for (const text of this.variants(id, key)) if (best === null || [...text].length > [...best].length) best = text;
    return best;
  }

  marked(id: string): boolean {
    return this.index.get(id)?.change !== null || this.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  spanTimes(id: string): SpanTime[] {
    const out: SpanTime[] = [];
    for (const lasting of this.lastings) {
      const time = lasting.spans.get(id);
      if (time) out.push(time);
    }
    return out;
  }

  eventTimes(id: string): number[] {
    const out: number[] = [];
    for (const lasting of this.lastings) {
      const time = lasting.events.get(id);
      if (time !== undefined) out.push(time);
    }
    return out;
  }

  arrivals(now: number, lasting: TimelineLasting): string[] {
    const out: string[] = [];
    for (const [id, time] of lasting.spans) if (time.end === now) out.push(id);
    for (const [id, time] of lasting.events) if (time === now) out.push(id);
    return out;
  }

  private foldTimes(): TimelineLasting[] {
    const spans = new Map<string, SpanTime>();
    const events = new Map<string, number>();
    const definedSpans = new Map<string, SpanTime>();
    const definedEvents = new Map<string, number>();
    for (const span of this.scene.spans) {
      if (definedSpans.has(span.id) || this.index.get(span.id)?.type !== "span") continue;
      definedSpans.set(span.id, { start: span.start, end: span.end });
    }
    for (const event of this.scene.events) {
      if (definedEvents.has(event.id) || this.index.get(event.id)?.type !== "event") continue;
      definedEvents.set(event.id, event.time);
    }
    for (const [id, time] of definedSpans) spans.set(id, time);
    for (const [id, time] of definedEvents) events.set(id, time);
    let current: TimelineLasting = { spans: new Map(spans), events: new Map(events), now: null, named: [] };
    const out: TimelineLasting[] = [current];
    for (const step of this.scene.steps) {
      const nextSpans = new Map(current.spans);
      const nextEvents = new Map(current.events);
      const named: string[] = [];
      for (const [id, patch] of Object.entries(step.times ?? {})) {
        const type = this.typeOf(id);
        if (type === "span") {
          const before = nextSpans.get(id);
          const defined = definedSpans.get(id);
          if (!before || !defined) continue;
          nextSpans.set(id, patch === null ? defined : { start: typeof patch.start === "number" ? patch.start : before.start, end: typeof patch.end === "number" ? patch.end : before.end });
          named.push(id);
        } else if (type === "event") {
          const defined = definedEvents.get(id);
          if (defined === undefined) continue;
          nextEvents.set(id, patch === null ? defined : typeof patch.time === "number" ? patch.time : (nextEvents.get(id) ?? defined));
          named.push(id);
        }
      }
      const now = step.now === undefined ? current.now : typeof step.now === "number" && step.now >= 0 ? step.now : null;
      current = { spans: nextSpans, events: nextEvents, now, named };
      out.push(current);
    }
    return out;
  }

  private computeMax(): number {
    let max = 0;
    for (const lasting of this.lastings) {
      for (const time of lasting.spans.values()) if (Number.isFinite(time.end)) max = Math.max(max, time.end);
      for (const time of lasting.events.values()) if (Number.isFinite(time)) max = Math.max(max, time);
      if (lasting.now !== null) max = Math.max(max, lasting.now);
    }
    return max;
  }
}
