import type { Measure } from "../../core/template.js";
import type { Point, Rect } from "../../layout/geometry.js";
import { badgeWidthFor, BADGE } from "../../render/facts.js";
import { isCodeLike, TEXT, type TextStyle } from "../../render/fonts.js";
import { ARROW } from "../../render/line.js";
import { boundsOf, dedupe, exitIndex, grow, overlaps, pathLength, pointAtLength, polylineHitsRect, polylineNear, roundedPath, roundedSamples } from "./geometry.js";
import type { StatesModel, TransitionKind } from "./model.js";
import type { Direction } from "./types.js";

export const SIZE = {
  padX: 16,
  padY: 8,
  subGap: 1,
  gap: 16,
  halo: 16,
  band: 34,
  after: 16,
  lastAfter: 8,
  spacing: 13,
  arcMargin: 5,
  glyphClear: 13,
  loopWidth: 20,
  loopHeight: 24,
  level: 9,
  levelStep: 6,
  edge: 20,
  channel: 8,
  margin: 14,
  entry: 28,
  entryDot: 3.6,
  track: 20,
  trackStep: 8,
  corner: 8,
  travelCorner: 10,
  callout: 216,
  grow: 24,
} as const;

export const TOKEN = { height: 22, padX: 10, gap: 4, dot: 16, halo: 3 } as const;
export const PLATE = { padX: 6, height: 19, empty: 12, markRoom: 15, off: 4, statusOff: 12, clear: 4 } as const;
export const TAG_FONT = { size: TEXT.packet.size, weight: 400, family: "sans" } as const;

type Side = "before" | "back" | "forward";

interface UV {
  u: number;
  v: number;
}

export interface StateBox {
  id: string;
  width: number;
  height: number;
  radius: number;
  textWidth: number;
  subStyle: TextStyle;
  hasSub: boolean;
  badge: number;
}

export interface StateGeo extends StateBox {
  layer: number;
  rect: Rect;
  token: Rect;
  halo: Rect;
  signs: Rect[];
}

export interface PlateGeo {
  rect: Rect;
  point: Point;
  width: number;
  height: number;
  textWidth: number;
  markRoom: number;
  empty: boolean;
  fallback: boolean;
}

export interface LineGeo {
  id: string;
  from: string;
  to: string;
  kind: TransitionKind;
  corners: Point[];
  samples: Point[];
  d: string;
  arrow: string;
  quarter: Point;
  plate: PlateGeo;
  travel: Point[];
}

export interface EntryGeo {
  dot: Point;
  tip: Point;
  d: string;
  arrow: string;
  rect: Rect;
}

export interface TokenBox {
  width: number;
  height: number;
  itemWidth: number;
}

export interface StatesLayout {
  direction: Direction;
  states: Map<string, StateGeo>;
  lines: Map<string, LineGeo>;
  entry: EntryGeo | null;
  token: TokenBox;
  bounds: Rect;
  callout: Rect | null;
  misses: string[];
}

function subStyleFor(model: StatesModel, id: string): TextStyle {
  const subs = model.variants(id, "sublabel");
  return subs.length > 0 && subs.every(isCodeLike) ? TEXT.sublabelMono : TEXT.sublabel;
}

export function tokenText(item: string | undefined, tag: string | null, measure: Measure): { width: number; itemWidth: number; tagWidth: number } {
  const itemWidth = item !== undefined ? measure.width(item, TEXT.packet) : 0;
  const tagWidth = tag !== null ? measure.width(tag, TAG_FONT) : 0;
  const both = item !== undefined && tag !== null ? TOKEN.gap : 0;
  if (item === undefined && tag === null) return { width: TOKEN.dot, itemWidth: 0, tagWidth: 0 };
  return { width: Math.ceil(itemWidth + both + tagWidth) + 2 * TOKEN.padX, itemWidth, tagWidth };
}

export function tokenBox(model: StatesModel, measure: Measure): TokenBox {
  const item = model.scene.item;
  const tags = model.tags();
  let width = tokenText(item, null, measure).width;
  for (const tag of tags) width = Math.max(width, tokenText(item, tag, measure).width);
  return { width, height: TOKEN.height, itemWidth: item !== undefined ? measure.width(item, TEXT.packet) : 0 };
}

export function stateBox(model: StatesModel, id: string, measure: Measure): StateBox {
  const subStyle = subStyleFor(model, id);
  const labels = model.variants(id, "label");
  const subs = model.variants(id, "sublabel");
  const textWidth = Math.ceil(Math.max(0, ...labels.map((text) => measure.width(text, TEXT.label)), ...subs.map((text) => measure.width(text, subStyle))));
  const hasSub = subs.length > 0;
  const badges = model.variants(id, "badge");
  const badge = badges.length > 0 ? Math.max(...badges.map((text) => badgeWidthFor(text, measure))) : 0;
  let height = 2 * SIZE.padY + TEXT.label.line + (hasSub ? SIZE.subGap + subStyle.line : 0);
  const ends = model.sideEnds(id);
  const loops = model.leaving(id).filter((t) => model.kind(t) === "loop").length;
  const arcNeed = (n: number, extra = 0) => (n > 1 ? SIZE.spacing * (n - 1) + extra + 2 * SIZE.arcMargin : 0);
  const loopExtra = loops * (SIZE.loopWidth - SIZE.spacing);
  if (model.direction === "right") height = Math.max(height, arcNeed(ends.back), arcNeed(ends.forward));
  else height = Math.max(height, arcNeed(ends.before, loopExtra));
  const radius = height / 2;
  const straight = (n: number, top: boolean, extra = 0) => {
    if (n === 0 && !(top && badge > 0)) return 0;
    const right = top && badge > 0 ? badge - BADGE.overhang + SIZE.arcMargin : 2;
    return 2 * radius + SIZE.glyphClear + right + SIZE.spacing * Math.max(0, n - 1) + extra;
  };
  let width = textWidth + 2 * SIZE.padX;
  if (model.direction === "right") width = Math.max(width, straight(ends.before, true, loopExtra));
  else width = Math.max(width, straight(ends.back, true), straight(ends.forward, false));
  if (height > width) width = height;
  return { id, width: Math.ceil(width), height, radius, textWidth, subStyle, hasSub, badge };
}

interface Slot {
  id: string;
  box: StateBox;
  layer: number;
  index: number;
  band: number;
  after: number;
  du: number;
  dv: number;
  pos: number;
}

interface Placed {
  slot: Slot;
  u0: number;
  v0: number;
  uc: number;
  vc: number;
}

interface Plan {
  model: StatesModel;
  dir: Direction;
  token: TokenBox;
  slots: Map<string, Slot>;
  layers: Slot[][];
  offsets: number[];
}

function xy(dir: Direction, p: UV): Point {
  return dir === "right" ? { x: p.u, y: p.v } : { x: p.v, y: p.u };
}

function rectXY(dir: Direction, u0: number, v0: number, du: number, dv: number): Rect {
  return dir === "right" ? { x: u0, y: v0, width: du, height: dv } : { x: v0, y: u0, width: dv, height: du };
}

function plateSize(model: StatesModel, measure: Measure, id: string): { width: number; height: number; textWidth: number; markRoom: number; empty: boolean } {
  const labels = model.variants(id, "label");
  if (labels.length === 0) return { width: PLATE.empty, height: PLATE.empty, textWidth: 0, markRoom: 0, empty: true };
  const textWidth = Math.ceil(Math.max(...labels.map((text) => measure.width(text, TEXT.edgeLabel))));
  const markRoom = model.marked(id) ? PLATE.markRoom : 0;
  return { width: textWidth + 2 * PLATE.padX + markRoom, height: PLATE.height, textWidth, markRoom, empty: false };
}

function bandOf(model: StatesModel, measure: Measure, id: string, extra: number): number {
  const ends = model.sideEnds(id);
  if (ends.before === 0) return 0;
  const leaving = model.leaving(id).filter((t) => model.kind(t) === "backward").length;
  const entering = model.entering(id).filter((t) => model.kind(t) === "backward").length;
  const levels = Math.max(leaving, entering);
  const runs = levels > 0 ? SIZE.level + SIZE.levelStep * (levels - 1) + 10 : 0;
  const loops = model.leaving(id).filter((t) => model.kind(t) === "loop");
  let loopNeed = 0;
  if (loops.length > 0 && model.direction === "right") loopNeed = SIZE.loopHeight + PLATE.off + Math.max(...loops.map((t) => plateSize(model, measure, t).height)) + 4;
  return Math.max(SIZE.band, runs, loopNeed) + extra;
}

function plan(model: StatesModel, measure: Measure, token: TokenBox, bandExtra: ReadonlyMap<string, number>): Plan {
  const dir = model.direction;
  const slots = new Map<string, Slot>();
  const layers: Slot[][] = model.layers.map((layer, l) =>
    layer.map((id, index) => {
      const box = stateBox(model, id, measure);
      const slot: Slot = { id, box, layer: l, index, band: bandOf(model, measure, id, bandExtra.get(id) ?? 0), after: 0, du: dir === "right" ? box.width : box.height, dv: dir === "right" ? box.height : box.width, pos: 0 };
      slots.set(id, slot);
      return slot;
    }),
  );
  const tokenDv = dir === "right" ? token.height : token.width;
  for (const layer of layers) {
    let pos = 0;
    layer.forEach((slot, i) => {
      const next = layer[i + 1];
      slot.after = next ? Math.max(SIZE.after, 2 * SIZE.gap + 2 - next.band) : SIZE.lastAfter;
      slot.pos = pos;
      pos += slot.band + slot.dv + SIZE.gap + tokenDv + slot.after;
    });
  }
  const heights = layers.map((layer) => {
    const last = layer[layer.length - 1];
    return last ? last.pos + last.band + last.dv + SIZE.gap + tokenDv + last.after : 0;
  });
  const tallest = Math.max(0, ...heights);
  const offsets = heights.map((h) => Math.round((tallest - h) / 2));
  const centre = (slot: Slot) => (offsets[slot.layer] ?? 0) + slot.pos + slot.band + slot.dv / 2;
  const neighbours = new Map<string, string[]>();
  for (const id of model.transitions) {
    const def = model.transition(id);
    if (!def || def.from === def.to || !slots.has(def.from) || !slots.has(def.to)) continue;
    const kind = model.kind(id);
    if (kind !== "forward") continue;
    neighbours.set(def.from, [...(neighbours.get(def.from) ?? []), def.to]);
    neighbours.set(def.to, [...(neighbours.get(def.to) ?? []), def.from]);
  }
  const median = (values: number[]): number | null => {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor((sorted.length - 1) / 2);
    return sorted[mid] as number;
  };
  const settle = (l: number) => {
    const layer = layers[l] ?? [];
    const height = heights[l] ?? 0;
    const wanted: number[] = [];
    for (const slot of layer) {
      for (const other of neighbours.get(slot.id) ?? []) {
        const target = slots.get(other);
        if (!target || target.layer === l) continue;
        wanted.push(centre(target) - (slot.pos + slot.band + slot.dv / 2));
      }
    }
    const best = median(wanted);
    if (best === null) return;
    offsets[l] = Math.round(Math.max(0, Math.min(tallest - height, best)));
  };
  const widest = heights.indexOf(tallest);
  for (let pass = 0; pass < 3; pass++) {
    for (let l = 0; l < layers.length; l++) if (l !== widest) settle(l);
    for (let l = layers.length - 1; l >= 0; l--) if (l !== widest) settle(l);
  }
  return { model, dir, token, slots, layers, offsets };
}

interface EndPlan {
  forward: Map<string, string[]>;
  back: Map<string, string[]>;
  before: Map<string, string[]>;
}

interface LineEnds {
  out: { side: Side; pos: number };
  in: { side: Side; pos: number };
}

class Router {
  readonly dir: Direction;
  readonly placed = new Map<string, Placed>();
  readonly ends = new Map<string, LineEnds>();
  readonly levels = new Map<string, { out: number; in: number }>();
  readonly gapStart: number[] = [];
  readonly gapWidth: number[] = [];
  readonly columns: { u0: number; width: number }[] = [];
  readonly channels = new Map<string, { left?: number; right?: number }>();
  readonly tracks = new Map<string, number>();
  private readonly model: StatesModel;

  constructor(
    readonly plan: Plan,
    readonly measure: Measure,
    readonly gapExtra: ReadonlyMap<number, number>,
    readonly trackExtra: number,
    readonly policy: Policy,
  ) {
    this.dir = plan.dir;
    this.model = plan.model;
  }

  private slot(id: string): Slot {
    return this.plan.slots.get(id) as Slot;
  }

  centreV(id: string): number {
    const slot = this.slot(id);
    return (this.plan.offsets[slot.layer] ?? 0) + slot.pos + slot.band + slot.dv / 2;
  }

  topV(id: string): number {
    const slot = this.slot(id);
    return (this.plan.offsets[slot.layer] ?? 0) + slot.pos + slot.band;
  }

  run(): void {
    this.orderEnds();
    this.planGaps();
    this.placeColumns();
    this.placeTracks();
  }

  private sorted(ids: readonly string[], key: (id: string) => number): string[] {
    const order = new Map(this.model.transitions.map((id, i) => [id, i]));
    return [...ids].sort((a, b) => key(a) - key(b) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }

  private orderEnds(): void {
    const model = this.model;
    const plan: EndPlan = { forward: new Map(), back: new Map(), before: new Map() };
    for (const id of model.states) {
      const v = this.centreV(id);
      const forwardKey = (t: string): number => {
        const def = model.transition(t);
        if (!def) return 0;
        const kind = model.kind(t);
        if (kind === "within") {
          const other = def.from === id ? def.to : def.from;
          const below = this.centreV(other) > v;
          const span = Math.abs(this.centreV(other) - v);
          return below ? 1e6 + 1e5 - span : -1e6 - 1e5 + span;
        }
        return this.centreV(def.to);
      };
      const forward = [...model.leaving(id).filter((t) => model.kind(t) === "forward" || model.kind(t) === "within"), ...model.entering(id).filter((t) => model.kind(t) === "within")];
      plan.forward.set(id, this.sorted(forward, forwardKey));
      const back = model.entering(id).filter((t) => model.kind(t) === "forward");
      plan.back.set(id, this.sorted(back, (t) => this.centreV(model.transition(t)?.from ?? id) * 1000 + this.fanIndex(t)));
      const leaving = this.sorted(
        model.leaving(id).filter((t) => model.kind(t) === "backward"),
        (t) => -model.layer(model.transition(t)?.to ?? id),
      );
      const loops = model.leaving(id).filter((t) => model.kind(t) === "loop");
      const entering = this.sorted(
        model.entering(id).filter((t) => model.kind(t) === "backward"),
        (t) => -model.layer(model.transition(t)?.from ?? id),
      );
      plan.before.set(id, [...leaving, ...loops, ...entering]);
      leaving.forEach((t, k) => this.setLevel(t, "out", SIZE.level + SIZE.levelStep * k));
      entering.forEach((t, k) => this.setLevel(t, "in", SIZE.level + SIZE.levelStep * (entering.length - 1 - k)));
    }
    for (const id of model.states) {
      this.spread(id, "forward", plan.forward.get(id) ?? []);
      this.spread(id, "back", plan.back.get(id) ?? []);
      this.spread(id, "before", plan.before.get(id) ?? []);
    }
  }

  private fanIndex(t: string): number {
    const def = this.model.transition(t);
    if (!def) return 0;
    const out = this.model.leaving(def.from).filter((x) => this.model.kind(x) === "forward");
    const v = this.centreV(def.to);
    return out.filter((x) => this.centreV(this.model.transition(x)?.to ?? "") < v).length;
  }

  private setLevel(t: string, end: "out" | "in", value: number): void {
    const known = this.levels.get(t) ?? { out: 0, in: 0 };
    known[end] = value;
    this.levels.set(t, known);
  }

  private setEnd(t: string, end: "out" | "in", side: Side, pos: number): void {
    const known = this.ends.get(t) ?? { out: { side, pos }, in: { side, pos } };
    known[end] = { side, pos };
    this.ends.set(t, known);
  }

  private sideRange(id: string, side: Side): [number, number] {
    const slot = this.slot(id);
    const box = slot.box;
    const r = box.radius;
    const arc = (this.dir === "right") === (side !== "before");
    if (side === "before") {
      const span = slot.du;
      if (arc) return [SIZE.arcMargin, span - SIZE.arcMargin];
      const right = box.badge > 0 ? box.badge - BADGE.overhang + SIZE.arcMargin : 2;
      return [r + SIZE.glyphClear, span - r - right];
    }
    const span = slot.dv;
    if (arc) return [SIZE.arcMargin, span - SIZE.arcMargin];
    const top = side === "back";
    const right = top && box.badge > 0 ? box.badge - BADGE.overhang + SIZE.arcMargin : 2;
    return [r + SIZE.glyphClear, span - r - right];
  }

  private spread(id: string, side: Side, lines: readonly string[]): void {
    if (lines.length === 0) return;
    const model = this.model;
    const items: { t: string; end: "out" | "in"; gap: number }[] = [];
    for (const t of lines) {
      const def = model.transition(t);
      if (!def) continue;
      if (model.kind(t) === "loop") {
        items.push({ t, end: "out", gap: SIZE.spacing });
        items.push({ t, end: "in", gap: SIZE.loopWidth });
      } else items.push({ t, end: def.from === id ? "out" : "in", gap: SIZE.spacing });
    }
    let total = 0;
    items.forEach((item, i) => {
      if (i > 0) total += item.gap;
    });
    const [lo, hi] = this.sideRange(id, side);
    const centre = (lo + hi) / 2;
    let pos = Math.max(lo, Math.min(hi - total, centre - total / 2));
    if (hi - lo < total) pos = centre - total / 2;
    items.forEach((item, i) => {
      if (i > 0) pos += item.gap;
      this.setEnd(item.t, item.end, side, pos);
    });
  }

  private zPref(t: string, gapLines: readonly string[]): "entry" | "exit" {
    const def = this.model.transition(t);
    if (!def) return "entry";
    const into = gapLines.filter((x) => this.model.transition(x)?.to === def.to).length;
    const outOf = gapLines.filter((x) => this.model.transition(x)?.from === def.from).length;
    if (into <= 1) return "entry";
    return outOf <= 1 ? "exit" : "entry";
  }

  exitV(t: string): number {
    const def = this.model.transition(t);
    const end = this.ends.get(t);
    if (!def || !end) return 0;
    return this.vOf(def.from, end.out.side, end.out.pos);
  }

  entryV(t: string): number {
    const def = this.model.transition(t);
    const end = this.ends.get(t);
    if (!def || !end) return 0;
    return this.vOf(def.to, end.in.side, end.in.pos);
  }

  private vOf(id: string, side: Side, pos: number): number {
    if (side === "before") return this.topV(id);
    return this.topV(id) + pos;
  }

  levelV(t: string, end: "out" | "in"): number {
    const def = this.model.transition(t);
    const level = this.levels.get(t)?.[end] ?? SIZE.level;
    const state = end === "out" ? def?.from : def?.to;
    return this.topV(state ?? "") - level;
  }

  private planGaps(): void {
    const model = this.model;
    const count = this.plan.layers.length;
    const lefts: string[][] = Array.from({ length: count }, () => []);
    const rights: string[][] = Array.from({ length: count }, () => []);
    const brackets: string[][] = Array.from({ length: count }, () => []);
    const arrivals: string[][] = Array.from({ length: count }, () => []);
    const departures: string[][] = Array.from({ length: count }, () => []);
    const adjacent: string[][] = Array.from({ length: count }, () => []);
    const plates: number[] = Array.from({ length: count }, () => 0);
    const labelled: boolean[] = Array.from({ length: count }, () => false);
    const fwd: string[][] = Array.from({ length: count }, () => []);
    for (const t of model.transitions) {
      const def = model.transition(t);
      if (!def || !model.isState(def.from) || !model.isState(def.to)) continue;
      const kind = model.kind(t);
      const a = model.layer(def.from);
      const b = model.layer(def.to);
      const size = plateSize(model, this.measure, t);
      if (kind === "within") {
        brackets[a]?.push(t);
        plates[a] = Math.max(plates[a] ?? 0, size.width);
        if (!size.empty) labelled[a] = true;
      } else if (kind === "forward") {
        fwd[a]?.push(t);
        plates[a] = Math.max(plates[a] ?? 0, size.width);
        if (!size.empty) labelled[a] = true;
      } else if (kind === "backward") {
        if (a === b + 1) {
          if (Math.abs(this.levelV(t, "out") - this.levelV(t, "in")) > 0.5) adjacent[b]?.push(t);
        } else {
          departures[a - 1]?.push(t);
          arrivals[b]?.push(t);
        }
      }
    }
    for (let g = 0; g < count; g++) {
      const zs = (fwd[g] ?? []).filter((t) => Math.abs(this.exitV(t) - this.entryV(t)) > 0.5);
      const entryPref = zs.filter((t) => this.zPref(t, zs) === "entry");
      const exitPref = zs.filter((t) => this.zPref(t, zs) === "exit");
      const zKey = (t: string) => {
        const e = this.exitV(t);
        const i = this.entryV(t);
        return i > e ? -1e6 - e : 1e6 + e;
      };
      const bracketList = this.sorted(brackets[g] ?? [], (t) => Math.abs(this.exitV(t) - this.entryV(t)));
      const nearLeft = (adjacent[g] ?? []).filter((t) => this.policy === "left" || (this.policy === "cost" && this.adjacentCost(t, g, "left") <= this.adjacentCost(t, g, "right")));
      const nearRight = (adjacent[g] ?? []).filter((t) => !nearLeft.includes(t));
      const arrivalList = this.sorted([...(arrivals[g] ?? []), ...nearLeft], (t) => this.levelV(t, "in"));
      const left = [...bracketList, ...arrivalList, ...this.sorted(entryPref, zKey)];
      const departureList = this.sorted([...(departures[g] ?? []), ...nearRight], (t) => this.levelV(t, "out"));
      const right = [...departureList, ...this.sorted(exitPref, (t) => -zKey(t))];
      lefts[g] = left;
      rights[g] = right;
      const last = g === count - 1;
      const has = !last || (brackets[g] ?? []).length > 0;
      if (!has) {
        this.gapWidth[g] = 0;
        continue;
      }
      const room = this.dir === "right" ? Math.max(plates[g] ?? 0, 31) + 31 : labelled[g] ? 21 + 31 : 31;
      const channels = SIZE.channel * (Math.max(0, left.length - 1) + Math.max(0, right.length - 1));
      const middle = labelled[g] || (plates[g] ?? 0) > 0 ? (this.dir === "right" ? (plates[g] ?? 0) + 8 : left.length > 0 && right.length > 0 ? PLATE.height + 8 : 0) : 0;
      const needed = 2 * SIZE.edge + channels + middle;
      this.gapWidth[g] = Math.max(room, needed) + (this.gapExtra.get(g) ?? 0);
    }
    this.channelLists = { lefts, rights };
  }

  private channelLists: { lefts: string[][]; rights: string[][] } = { lefts: [], rights: [] };

  private adjacentCost(t: string, g: number, side: "left" | "right"): number {
    const lo = Math.min(this.levelV(t, "out"), this.levelV(t, "in"));
    const hi = Math.max(this.levelV(t, "out"), this.levelV(t, "in"));
    const layer = this.plan.layers[side === "left" ? g : g + 1] ?? [];
    let count = 0;
    for (const slot of layer) {
      for (const [other, ends] of this.ends) {
        if (other === t) continue;
        const def = this.model.transition(other);
        if (!def) continue;
        for (const end of ["out", "in"] as const) {
          const state = end === "out" ? def.from : def.to;
          const at = ends[end];
          if (state !== slot.id || at.side !== (side === "left" ? "forward" : "back")) continue;
          const v = this.topV(state) + at.pos;
          if (v > lo && v < hi) count++;
        }
      }
    }
    return count;
  }

  private placeColumns(): void {
    const model = this.model;
    const tokenDu = this.dir === "right" ? this.plan.token.width : this.plan.token.height;
    let u = SIZE.margin + (model.scene.start !== undefined && model.isState(model.scene.start) ? SIZE.entry : 0);
    this.plan.layers.forEach((layer, l) => {
      const width = Math.max(tokenDu, ...layer.map((slot) => slot.du));
      this.columns[l] = { u0: u, width };
      const uc = u + width / 2;
      for (const slot of layer) {
        const v0 = this.topV(slot.id);
        this.placed.set(slot.id, { slot, u0: uc - slot.du / 2, v0, uc, vc: v0 + slot.dv / 2 });
      }
      u += width;
      this.gapStart[l] = u;
      u += this.gapWidth[l] ?? 0;
    });
    const { lefts, rights } = this.channelLists;
    lefts.forEach((list, g) => {
      const g0 = this.gapStart[g] ?? 0;
      list.forEach((t, i) => this.addChannel(t, "left", g0 + SIZE.edge + SIZE.channel * i));
    });
    rights.forEach((list, g) => {
      const g1 = (this.gapStart[g] ?? 0) + (this.gapWidth[g] ?? 0);
      list.forEach((t, i) => this.addChannel(t, "right", g1 - SIZE.edge - SIZE.channel * i));
    });
  }

  private addChannel(t: string, role: "left" | "right", u: number): void {
    this.channels.set(t, { ...this.channels.get(t), [role]: u });
  }

  private placeTracks(): void {
    const model = this.model;
    const long = this.sorted(
      model.transitions.filter((t) => model.kind(t) === "backward" && model.layer(model.transition(t)?.from ?? "") - model.layer(model.transition(t)?.to ?? "") >= 2),
      (t) => model.layer(model.transition(t)?.from ?? "") - model.layer(model.transition(t)?.to ?? ""),
    );
    long.forEach((t, k) => {
      const def = model.transition(t);
      if (!def) return;
      const a = model.layer(def.from);
      const b = model.layer(def.to);
      let top = Infinity;
      for (let l = b + 1; l < a; l++) top = Math.min(top, this.plan.offsets[l] ?? 0);
      this.tracks.set(t, top - SIZE.track - this.trackExtra - SIZE.trackStep * k);
    });
  }

  point(id: string, side: Side, pos: number): UV {
    const p = this.placed.get(id) as Placed;
    const box = p.slot.box;
    const r = box.radius;
    const arc = (this.dir === "right") === (side !== "before");
    if (side === "before") {
      const u = p.u0 + pos;
      if (!arc) return { u, v: p.v0 };
      const d = u - p.uc;
      return { u, v: p.v0 + (r - Math.sqrt(Math.max(0, r * r - d * d))) };
    }
    const v = p.v0 + pos;
    const d = v - p.vc;
    const depth = arc ? r - Math.sqrt(Math.max(0, r * r - d * d)) : 0;
    return side === "forward" ? { u: p.u0 + p.slot.du - depth, v } : { u: p.u0 + depth, v };
  }

  route(t: string): UV[] {
    const model = this.model;
    const def = model.transition(t);
    const end = this.ends.get(t);
    if (!def || !end) return [];
    const kind = model.kind(t);
    const e = this.point(def.from, end.out.side, end.out.pos);
    const i = this.point(def.to, end.in.side, end.in.pos);
    const channels = this.channels.get(t) ?? {};
    if (kind === "loop") {
      const p = this.placed.get(def.from) as Placed;
      const apex = p.v0 - SIZE.loopHeight;
      return [e, { u: e.u, v: apex }, { u: i.u, v: apex }, i];
    }
    if (kind === "forward" || kind === "within") {
      const c = channels.left ?? channels.right;
      if (c === undefined || Math.abs(e.v - i.v) < 0.5) return [e, { u: i.u, v: e.v }];
      return [e, { u: c, v: e.v }, { u: c, v: i.v }, i];
    }
    const lf = this.levelV(t, "out");
    const lt = this.levelV(t, "in");
    const track = this.tracks.get(t);
    if (track === undefined) {
      const c = channels.left ?? channels.right;
      if (c === undefined) return [e, { u: e.u, v: lf }, { u: i.u, v: lf }, i];
      return [e, { u: e.u, v: lf }, { u: c, v: lf }, { u: c, v: lt }, { u: i.u, v: lt }, i];
    }
    const arrival = channels.left ?? i.u;
    const departure = channels.right ?? arrival;
    return [e, { u: e.u, v: lf }, { u: departure, v: lf }, { u: departure, v: track }, { u: arrival, v: track }, { u: arrival, v: lt }, { u: i.u, v: lt }, i];
  }
}

function arrowParts(points: readonly Point[]): { line: Point[]; arrow: string } {
  const end = points[points.length - 1] as Point;
  const before = points[points.length - 2] ?? end;
  const len = Math.hypot(end.x - before.x, end.y - before.y) || 1;
  const ux = (end.x - before.x) / len;
  const uy = (end.y - before.y) / len;
  const tip = { x: end.x - ux * ARROW.back, y: end.y - uy * ARROW.back };
  const base = { x: tip.x - ux * ARROW.length, y: tip.y - uy * ARROW.length };
  const nx = -uy * ARROW.half;
  const ny = ux * ARROW.half;
  const f = (n: number) => (Math.round(n * 100) / 100).toString();
  return { line: [...points.slice(0, -1), { x: base.x + ux, y: base.y + uy }], arrow: `M${f(tip.x)} ${f(tip.y)}L${f(base.x + nx)} ${f(base.y + ny)}L${f(base.x - nx)} ${f(base.y - ny)}Z` };
}

function ring(start: Point, target: Point, box: Rect, dir: Direction): Point[] {
  const r: Rect = dir === "right" ? { x: box.x, y: box.y, width: box.width, height: Math.max(box.height, start.y - box.y) } : { x: box.x, y: box.y, width: Math.max(box.width, start.x - box.x), height: box.height };
  const corners: Point[] =
    dir === "right"
      ? [
          { x: r.x + r.width, y: r.y + r.height },
          { x: r.x + r.width, y: r.y },
          { x: r.x, y: r.y },
          { x: r.x, y: r.y + r.height },
        ]
      : [
          { x: r.x + r.width, y: r.y },
          { x: r.x, y: r.y },
          { x: r.x, y: r.y + r.height },
          { x: r.x + r.width, y: r.y + r.height },
        ];
  const perimeter: Point[] = [start, ...corners, start];
  const lengths = [0];
  for (let i = 1; i < perimeter.length; i++) lengths.push((lengths[i - 1] ?? 0) + Math.hypot((perimeter[i] as Point).x - (perimeter[i - 1] as Point).x, (perimeter[i] as Point).y - (perimeter[i - 1] as Point).y));
  const total = lengths[lengths.length - 1] ?? 0;
  let best = { seg: 0, at: 0, d: Infinity };
  for (let i = 1; i < perimeter.length; i++) {
    const a = perimeter[i - 1] as Point;
    const b = perimeter[i] as Point;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len <= 0) continue;
    const k = Math.max(0, Math.min(1, ((target.x - a.x) * (b.x - a.x) + (target.y - a.y) * (b.y - a.y)) / (len * len)));
    const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    const d = Math.hypot(p.x - target.x, p.y - target.y);
    if (d < best.d) best = { seg: i, at: (lengths[i - 1] ?? 0) + len * k, d };
  }
  const forward = best.at <= total / 2;
  const out: Point[] = [start];
  if (forward) for (let i = 1; i < best.seg; i++) out.push(perimeter[i] as Point);
  else for (let i = perimeter.length - 2; i >= best.seg; i--) out.push(perimeter[i] as Point);
  out.push(target);
  return dedupe(out);
}

export function tokenCentre(geo: StateGeo): Point {
  return { x: geo.token.x + geo.token.width / 2, y: geo.token.y + geo.token.height / 2 };
}

function travelPath(line: Point[], from: StateGeo, to: StateGeo, dir: Direction): Point[] {
  const start = exitIndex(line, from.halo, true);
  const end = exitIndex(line, to.halo, false);
  if (start.index > end.index + 1) {
    const a = ring(tokenCentre(from), start.point, from.halo, dir);
    return roundedSamples(dedupe([...a, ...ring(tokenCentre(to), end.point, to.halo, dir).reverse()]), SIZE.travelCorner);
  }
  const middle = [start.point, ...line.slice(start.index, end.index + 1), end.point];
  const a = ring(tokenCentre(from), start.point, from.halo, dir);
  const b = ring(tokenCentre(to), end.point, to.halo, dir).reverse();
  return roundedSamples(dedupe([...a, ...middle.slice(1, -1), ...b]), SIZE.travelCorner);
}

interface Obstacle {
  rect: Rect;
  owner: string | null;
}

interface Miss {
  line: string;
  blockers: Set<string>;
}

interface Candidate {
  rect: Rect;
  point: Point;
  cost: number;
}

class PlatePlacer {
  readonly placed = new Map<string, PlateGeo>();
  readonly misses: Miss[] = [];

  constructor(
    private readonly model: StatesModel,
    private readonly measure: Measure,
    private readonly dir: Direction,
    private readonly lines: Map<string, { samples: Point[]; corners: Point[]; box: Rect }>,
    private readonly fixed: Obstacle[],
    private readonly states: ReadonlyMap<string, StateGeo>,
  ) {}

  private loopCandidates(t: string, corners: readonly Point[], size: { width: number; height: number }, off: number): Candidate[] {
    const out: Candidate[] = [];
    const a = corners[1] as Point;
    const b = corners[2] as Point;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (this.dir === "right") {
      [0, -0.25, 0.25, -0.5, 0.5].forEach((shift, k) => out.push({ rect: { x: mid.x - size.width / 2 + shift * size.width, y: mid.y - off - size.height, width: size.width, height: size.height }, point: mid, cost: k }));
      return out;
    }
    const top = a.y < b.y ? a : b;
    const bottom = a.y < b.y ? b : a;
    const state = this.states.get(this.model.transition(t)?.from ?? "");
    const above = Math.min(top.y, state ? state.rect.y : top.y) - off - size.height;
    const below = Math.max(bottom.y, state ? state.rect.y + state.rect.height : bottom.y) + off;
    [0, -0.25, 0.25, -0.45].forEach((shift, k) => {
      out.push({ rect: { x: top.x - size.width / 2 + shift * size.width, y: above, width: size.width, height: size.height }, point: top, cost: k * 2 });
      out.push({ rect: { x: bottom.x - size.width / 2 + shift * size.width, y: below, width: size.width, height: size.height }, point: bottom, cost: k * 2 + 1 });
    });
    out.push({ rect: { x: mid.x - off - size.width, y: mid.y - size.height / 2, width: size.width, height: size.height }, point: mid, cost: 8 });
    return out;
  }

  private candidates(t: string, size: { width: number; height: number }, off: number): Candidate[] {
    const line = this.lines.get(t);
    if (!line) return [];
    const corners = line.corners;
    if (this.model.kind(t) === "loop") return this.loopCandidates(t, corners, size, off);
    const out: Candidate[] = [];
    const total = pathLength(corners);
    let walked = 0;
    for (let i = 1; i < corners.length; i++) {
      const a = corners[i - 1] as Point;
      const b = corners[i] as Point;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 6) {
        walked += len;
        continue;
      }
      const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
      const extent = horizontal ? size.width : size.height;
      const overhang = Math.max(0, extent + 8 - len);
      [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92].forEach((f) => {
        const point = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        const along = walked + len * f;
        const base = Math.abs(along - total / 2) / 40 + Math.abs(f - 0.5) * 4 + overhang / 3 + (horizontal ? 0 : this.dir === "right" ? 6 : 2);
        if (horizontal) {
          out.push({ rect: { x: point.x - size.width / 2, y: point.y - off - size.height, width: size.width, height: size.height }, point, cost: base });
          out.push({ rect: { x: point.x - size.width / 2, y: point.y + off, width: size.width, height: size.height }, point, cost: base + 1 });
        } else {
          out.push({ rect: { x: point.x + off, y: point.y - size.height / 2, width: size.width, height: size.height }, point, cost: base });
          out.push({ rect: { x: point.x - off - size.width, y: point.y - size.height / 2, width: size.width, height: size.height }, point, cost: base + 1 });
        }
      });
      walked += len;
    }
    return out;
  }

  private faults(t: string, rect: Rect, off: number, blockers: Set<string> | null): number {
    let count = 0;
    for (const o of this.fixed) {
      if (!overlaps(rect, o.rect)) continue;
      count++;
      if (blockers && o.owner !== null) blockers.add(`state:${o.owner}`);
    }
    for (const [other, plate] of this.placed) {
      if (other === t || !overlaps(grow(rect, PLATE.clear), plate.rect)) continue;
      count++;
      blockers?.add(`plate:${other}`);
    }
    const own = this.lines.get(t);
    if (own && polylineHitsRect(own.corners, grow(rect, 1.5))) count++;
    const near = grow(rect, off + 1);
    for (const [other, line] of this.lines) {
      if (other === t || !overlaps(near, line.box)) continue;
      if (polylineNear(rect, line.corners, Math.max(2, off + 1))) {
        count++;
        blockers?.add(`line:${other}`);
      }
    }
    return count;
  }

  place(order: readonly string[]): void {
    for (const t of order) {
      const size = plateSize(this.model, this.measure, t);
      const off = this.model.statused(t) ? PLATE.statusOff : PLATE.off;
      const candidates = this.candidates(t, size, off).sort((a, b) => a.cost - b.cost);
      let best: (Candidate & { faults: number }) | null = null;
      for (const candidate of candidates) {
        const faults = this.faults(t, candidate.rect, off, null);
        if (!best || faults < best.faults || (faults === best.faults && candidate.cost < best.cost)) best = { ...candidate, faults };
        if (faults === 0) break;
      }
      if (!best) continue;
      if (best.faults > 0) {
        const blockers = new Set<string>();
        for (const candidate of candidates) if (this.faults(t, candidate.rect, off, null) <= best.faults + 1) this.faults(t, candidate.rect, off, blockers);
        this.misses.push({ line: t, blockers });
      }
      this.placed.set(t, { rect: best.rect, point: best.point, width: size.width, height: size.height, textWidth: size.textWidth, markRoom: size.markRoom, empty: size.empty, fallback: best.faults > 0 });
    }
  }
}

function signRects(geo: { rect: Rect; radius: number; badge: number }): Rect[] {
  const { rect, radius } = geo;
  const out: Rect[] = [
    { x: rect.x + radius - 9, y: rect.y - 9, width: 18, height: 18 },
    { x: rect.x + radius - 9, y: rect.y + rect.height - 9, width: 18, height: 18 },
  ];
  if (geo.badge > 0) out.push({ x: rect.x + rect.width - radius + BADGE.overhang - geo.badge, y: rect.y - BADGE.height / 2 - 1, width: geo.badge, height: BADGE.height + 2 });
  return out;
}

interface Extras {
  gaps: Map<number, number>;
  bands: Map<string, number>;
  track: number;
}

type Policy = "cost" | "left" | "right";

function attempt(model: StatesModel, measure: Measure, token: TokenBox, extras: Extras, policy: Policy): { layout: StatesLayout; router: Router; misses: Miss[] } {
  const dir = model.direction;
  const p = plan(model, measure, token, extras.bands);
  const router = new Router(p, measure, extras.gaps, extras.track, policy);
  router.run();
  const states = new Map<string, StateGeo>();
  for (const id of model.states) {
    const placed = router.placed.get(id);
    if (!placed) continue;
    const slot = placed.slot;
    const rect = rectXY(dir, placed.u0, placed.v0, slot.du, slot.dv);
    const tokenDu = dir === "right" ? token.width : token.height;
    const tokenDv = dir === "right" ? token.height : token.width;
    const tokenRect = rectXY(dir, placed.uc - tokenDu / 2, placed.v0 + slot.dv + SIZE.gap, tokenDu, tokenDv);
    const geo = { ...slot.box, layer: slot.layer, rect, token: tokenRect, halo: grow(rect, SIZE.halo + 1), signs: [] as Rect[] };
    geo.signs = signRects(geo);
    states.set(id, geo);
  }
  let entry: EntryGeo | null = null;
  const start = model.scene.start;
  if (start !== undefined && states.has(start)) {
    const placed = router.placed.get(start) as Placed;
    const tipUV = router.point(start, "back", placed.slot.dv / 2);
    const tip = xy(dir, tipUV);
    const dot = xy(dir, { u: tipUV.u - SIZE.entry + 4, v: tipUV.v });
    const parts = arrowParts([dot, tip]);
    entry = { dot, tip, d: roundedPath(parts.line, 0), arrow: parts.arrow, rect: grow(boundsOf([dot, tip]), 5) };
  }
  const raw = new Map<string, { samples: Point[]; corners: Point[]; box: Rect }>();
  for (const t of model.transitions) {
    const def = model.transition(t);
    if (!def || !states.has(def.from) || !states.has(def.to)) continue;
    const corners = dedupe(router.route(t).map((q) => xy(dir, q)));
    if (corners.length < 2) continue;
    raw.set(t, { corners, samples: roundedSamples(corners, SIZE.corner), box: boundsOf(corners) });
  }
  const fixed: Obstacle[] = [];
  for (const [id, geo] of states) {
    fixed.push({ rect: grow(geo.rect, 3), owner: id });
    fixed.push({ rect: grow(geo.token, 3), owner: id });
    for (const sign of geo.signs) fixed.push({ rect: grow(sign, 1), owner: id });
  }
  if (entry) fixed.push({ rect: entry.rect, owner: null });
  const placer = new PlatePlacer(model, measure, dir, raw, fixed, states);
  const order = [...model.transitions.filter((t) => model.kind(t) === "loop"), ...model.transitions.filter((t) => model.kind(t) !== "loop" && (raw.get(t)?.corners.length ?? 0) === 2), ...model.transitions.filter((t) => model.kind(t) !== "loop" && (raw.get(t)?.corners.length ?? 0) > 2)];
  placer.place(order);
  const lines = new Map<string, LineGeo>();
  for (const t of model.transitions) {
    const def = model.transition(t);
    const line = raw.get(t);
    const plate = placer.placed.get(t);
    if (!def || !line || !plate) continue;
    const parts = arrowParts(line.corners);
    const from = states.get(def.from) as StateGeo;
    const to = states.get(def.to) as StateGeo;
    lines.set(t, {
      id: t,
      from: def.from,
      to: def.to,
      kind: model.kind(t),
      corners: line.corners,
      samples: line.samples,
      d: roundedPath(parts.line, SIZE.corner),
      arrow: parts.arrow,
      quarter: pointAtLength(line.samples, pathLength(line.samples) / 4).point,
      plate,
      travel: travelPath(line.samples, from, to, dir),
    });
  }
  const parts: Rect[] = [];
  for (const geo of states.values()) parts.push(geo.rect, geo.token, ...geo.signs);
  for (const line of lines.values()) parts.push(boundsOf(line.samples), line.plate.rect);
  if (entry) parts.push(entry.rect);
  const content = grow(boundsOf(parts.flatMap((r) => [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y + r.height }])), SIZE.margin);
  let bounds = content;
  let callout: Rect | null = null;
  if (model.hasCallouts()) {
    callout = { x: content.x + content.width, y: content.y, width: SIZE.callout, height: content.height };
    bounds = { ...content, width: content.width + SIZE.callout };
  }
  return { layout: { direction: dir, states, lines, entry, token, bounds, callout, misses: placer.misses.map((miss) => miss.line) }, router, misses: placer.misses };
}

type Attempt = ReturnType<typeof attempt>;

function repaired(model: StatesModel, measure: Measure, token: TokenBox, policy: Policy, first: Attempt): StatesLayout {
  const extras: Extras = { gaps: new Map(), bands: new Map(), track: 0 };
  let result = first;
  for (let round = 0; round < 5 && result.misses.length > 0; round++) {
    let track = false;
    for (const miss of result.misses) {
      const def = model.transition(miss.line);
      if (!def) continue;
      for (const blocker of miss.blockers) if (blocker.startsWith("line:") && result.router.tracks.has(blocker.slice(5))) track = true;
      if (model.kind(miss.line) === "loop") {
        extras.bands.set(def.from, (extras.bands.get(def.from) ?? 0) + SIZE.grow);
        continue;
      }
      const touched = new Set<number>();
      const along = (q: Point) => (model.direction === "right" ? q.x : q.y);
      for (const q of result.layout.lines.get(miss.line)?.corners ?? []) {
        const u = along(q);
        result.router.gapStart.forEach((g0, g) => {
          if (u >= g0 - 1 && u <= g0 + (result.router.gapWidth[g] ?? 0) + 1) touched.add(g);
        });
      }
      if (touched.size === 0) touched.add(Math.min(model.layer(def.from), model.layer(def.to)));
      for (const g of touched) extras.gaps.set(g, (extras.gaps.get(g) ?? 0) + SIZE.grow);
    }
    if (track) extras.track += SIZE.grow * 2;
    result = attempt(model, measure, token, extras, policy);
  }
  return result.layout;
}

export function computeStatesLayout(model: StatesModel, measure: Measure): StatesLayout {
  const token = tokenBox(model, measure);
  const adjacent = model.transitions.some((t) => model.kind(t) === "backward" && model.layer(model.transition(t)?.from ?? "") === model.layer(model.transition(t)?.to ?? "") + 1);
  const policies: Policy[] = adjacent ? ["cost", "left", "right"] : ["cost"];
  const firsts = policies.map((policy) => ({ policy, first: attempt(model, measure, token, { gaps: new Map(), bands: new Map(), track: 0 }, policy) }));
  const ranked = [...firsts].sort((a, b) => a.first.misses.length - b.first.misses.length);
  let best: StatesLayout | null = null;
  for (const { policy, first } of ranked) {
    const layout = repaired(model, measure, token, policy, first);
    if (!best || layout.misses.length < best.misses.length) best = layout;
    if (best.misses.length === 0) break;
  }
  return best as StatesLayout;
}
