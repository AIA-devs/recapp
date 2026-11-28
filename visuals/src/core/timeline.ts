import { clamp01, type Motion } from "./frame.js";

export const COMMON_KINDS = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"] as const;
export const TABLE_KINDS = ["insert", "update", "delete", "addColumn", "removeColumn"] as const;

export type ActionKind = string;

export interface Action {
  id: string;
  kind: ActionKind;
  targets: string[];
  start: number;
  duration: number;
}

export type Timing =
  | { at: "lead" }
  | { at: "t0"; duration: number }
  | { at: "t1"; duration: number }
  | { at: "packet"; duration: number; withPrevious: boolean; arrives: string | null }
  | { at: "message"; duration: number; arrives?: string | null }
  | { at: "mover"; segments: readonly { duration: number; arrives: readonly string[] }[]; self: string | null };

export interface ActionSeed {
  id: string;
  kind: ActionKind;
  targets: string[];
  stepOrder: number;
  sceneOrder: number;
  timing: Timing;
  waitFor?: string;
}

export const TIMING = {
  lead: 800,
  main: 800,
  short: 300,
  message: 500,
  packetPerEdge: 2000,
  wait: 300,
  pause: 1500,
  reduced: 200,
  leave: 300,
  loop: 1200,
} as const;

export interface StepTimeline {
  motion: Motion;
  actions: Action[];
  byId: Map<string, Action>;
  runEnd: number;
  t0: number;
  t1: number;
  waiting: Set<string>;
  packetSpan: { p0: number; p1: number } | null;
}

export type Retiming = ReadonlyMap<string, number>;

export function kindOrder(extra: readonly string[] = []): Map<string, number> {
  const order = new Map<string, number>();
  let i = 0;
  for (const kind of COMMON_KINDS) order.set(kind, i++);
  for (const kind of extra) if (!order.has(kind)) order.set(kind, i++);
  for (const kind of TABLE_KINDS) order.set(kind, i);
  i++;
  order.set("scene", i);
  return order;
}

const DEFAULT_ORDER = kindOrder();

interface Placed {
  seed: ActionSeed;
  start: number;
  duration: number;
}

export interface ScheduleOptions {
  retiming?: Retiming;
  motion?: Motion;
  kinds?: ReadonlyMap<string, number>;
}

export function schedule(seeds: readonly ActionSeed[], options: ScheduleOptions = {}): StepTimeline {
  const retiming = options.retiming ?? new Map<string, number>();
  const motion = options.motion ?? "full";
  const kinds = options.kinds ?? DEFAULT_ORDER;
  const t0 = seeds.some((seed) => seed.timing.at === "lead") ? TIMING.lead : 0;
  const t1 = seeds.some((seed) => seed.kind === "appear") ? t0 + TIMING.main : t0;
  const placed = new Map<string, Placed>();

  let messageCursor = t1;
  let groupStart = t1;
  let groupEnd = t1;
  let firstPacket = true;
  for (const seed of seeds) {
    const timing = seed.timing;
    switch (timing.at) {
      case "lead":
        placed.set(seed.id, { seed, start: 0, duration: TIMING.lead });
        break;
      case "t0":
        placed.set(seed.id, { seed, start: t0, duration: timing.duration });
        break;
      case "t1":
        placed.set(seed.id, { seed, start: t1, duration: timing.duration });
        break;
      case "mover":
        placed.set(seed.id, { seed, start: t1, duration: timing.segments.reduce((sum, segment) => sum + segment.duration, 0) });
        break;
      case "message":
        placed.set(seed.id, { seed, start: messageCursor, duration: timing.duration });
        messageCursor += timing.duration;
        break;
      case "packet":
        if (!firstPacket && !timing.withPrevious) groupStart = groupEnd;
        firstPacket = false;
        placed.set(seed.id, { seed, start: groupStart, duration: timing.duration });
        groupEnd = Math.max(groupEnd, groupStart + timing.duration);
        break;
    }
  }

  for (const [id, start] of retiming) {
    const entry = placed.get(id);
    if (entry) entry.start = start;
  }

  const arrivals = new Map<string, number>();
  const arrive = (id: string | null, at: number) => {
    if (id !== null) arrivals.set(id, Math.min(arrivals.get(id) ?? Infinity, at));
  };
  for (const entry of placed.values()) {
    const timing = entry.seed.timing;
    if (timing.at === "packet" || timing.at === "message") arrive(timing.arrives ?? null, entry.start + entry.duration);
    if (timing.at === "mover") {
      let at = entry.start;
      for (const segment of timing.segments) {
        at += segment.duration;
        for (const id of segment.arrives) arrive(id, at);
      }
      arrive(timing.self, entry.start + entry.duration);
    }
  }
  const waiting = new Set<string>();
  for (const entry of placed.values()) {
    const target = entry.seed.waitFor;
    if (target === undefined) continue;
    const arrival = arrivals.get(target);
    if (arrival === undefined) continue;
    waiting.add(entry.seed.id);
    entry.duration = TIMING.wait;
    if (!retiming.has(entry.seed.id)) entry.start = arrival;
  }

  if (motion === "reduced") {
    for (const entry of placed.values()) {
      const moved = retiming.has(entry.seed.id);
      if (!moved && (entry.seed.timing.at === "message" || waiting.has(entry.seed.id))) entry.start = t0;
      entry.duration = TIMING.reduced;
    }
  }

  const rank = (seed: ActionSeed) => kinds.get(seed.kind) ?? 1000;
  const actions = [...placed.values()]
    .sort((a, b) => a.start - b.start || rank(a.seed) - rank(b.seed) || a.seed.stepOrder - b.seed.stepOrder || a.seed.sceneOrder - b.seed.sceneOrder || compare(a.seed.id, b.seed.id))
    .map<Action>((entry) => ({ id: entry.seed.id, kind: entry.seed.kind, targets: [...entry.seed.targets], start: entry.start, duration: entry.duration }));

  let runEnd = 0;
  let p0 = Infinity;
  let p1 = -Infinity;
  for (const action of actions) {
    runEnd = Math.max(runEnd, action.start + action.duration);
    if (placed.get(action.id)?.seed.timing.at === "packet") {
      p0 = Math.min(p0, action.start);
      p1 = Math.max(p1, action.start + action.duration);
    }
  }
  return {
    motion,
    actions,
    byId: new Map(actions.map((action) => [action.id, action])),
    runEnd,
    t0,
    t1,
    waiting,
    packetSpan: p0 === Infinity ? null : { p0, p1 },
  };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function actionProgress(action: Action | undefined, t: number): number {
  if (!action) return 1;
  if (action.duration <= 0) return t >= action.start ? 1 : 0;
  return clamp01((t - action.start) / action.duration);
}

export function packetClock(timeline: StepTimeline, action: Action, t: number): number | null {
  if (t < action.start) return null;
  const runEnd = timeline.runEnd;
  if (t < runEnd || timeline.packetSpan === null) return t - action.start;
  const { p0, p1 } = timeline.packetSpan;
  const first = runEnd + TIMING.pause;
  if (t < first) return t - action.start;
  const period = p1 - p0 + TIMING.pause;
  const k = Math.floor((t - first) / period);
  const offset = action.start - p0;
  const local = t - (first + k * period) - offset;
  if (local >= 0) return local;
  return k > 0 ? local + period : t - action.start;
}

export function packetProgress(timeline: StepTimeline, action: Action, t: number): number | null {
  const clock = packetClock(timeline, action, t);
  if (clock === null || clock >= action.duration) return null;
  return clock / action.duration;
}

/** When the momentary fields of step N−1 have left (3.8, What leaves). */
export function leaveEnd(motion: Motion): number {
  return motion === "reduced" ? TIMING.reduced : TIMING.leave;
}

export function leaveOpacity(t: number, motion: Motion): number {
  return 1 - clamp01(t / (motion === "reduced" ? TIMING.reduced : TIMING.leave));
}
