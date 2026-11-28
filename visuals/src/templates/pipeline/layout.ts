import { PICTURE } from "../../core/picture.js";
import type { Measure } from "../../core/template.js";
import { Polyline, union, type Point, type Rect } from "../../layout/geometry.js";
import { BADGE, badgeWidthFor } from "../../render/facts.js";
import { isCodeLike, TEXT, type TextStyle } from "../../render/fonts.js";
import { titleInset } from "../../render/hud-layout.js";
import { prefetch, prefetchWraps, widest, wrap } from "../../render/measure.js";
import type { PipelineModel } from "./model.js";

export const STAGE = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 } as const;
export const GRID = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 } as const;
export const TOKEN = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 } as const;
export const LANE = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 } as const;
export const CONNECTOR = { turn: 20, radius: 8 } as const;
export const FOLD = { keep: 0.8, tie: 1.02 } as const;
export const SMALLEST_LABEL = Math.min(TEXT.label.size, TEXT.groupLabel.size, TEXT.packet.size);
export const READABLE_ZOOM = PICTURE.minText / SMALLEST_LABEL;
export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export function fitZoom(width: number, height: number, aspect: number, top = 0): number {
  const h = PICTURE.height - 2 * PICTURE.pad - top;
  const w = PICTURE.height * aspect - 2 * PICTURE.pad;
  return Math.min(PICTURE.maxScale, w / Math.max(1, width), h / Math.max(1, height));
}

export interface StageBox {
  id: string;
  width: number;
  height: number;
  textWidth: number;
  subStyle: TextStyle;
}

export interface TokenBox {
  width: number;
  height: number;
  lines: string[];
}

export interface LanePart {
  rect: Rect;
  title: number;
}

export interface Connector {
  from: string;
  to: string;
  points: Point[];
}

export interface PipelineLayout {
  aspect: number;
  mode: Mode;
  columns: number;
  rows: number;
  turns: number;
  split: number;
  boxes: Map<string, StageBox>;
  stages: Map<string, Rect>;
  lanes: Map<string, LanePart[]>;
  laneTitles: Map<string, { width: number; lines: number }>;
  connectors: Connector[];
  token: TokenBox;
  places: Point[];
  legs: Point[][];
  bounds: Rect;
}

interface Context {
  model: PipelineModel;
  measure: Measure;
  boxes: Map<string, StageBox>;
  stageHeight: number;
  token: TokenBox;
  titles: Map<string, { width: number; lines: number; height: number; marked: boolean }>;
  badges: Map<string, number>;
  stageBadges: Map<string, number>;
  hasEnd: boolean;
  traversed: Set<number>;
}

export function subStyleFor(model: PipelineModel, id: string): TextStyle {
  const subs = model.variants(id, "sublabel");
  return subs.length > 0 && subs.every(isCodeLike) ? TEXT.sublabelMono : TEXT.sublabel;
}

export function stageTextHeight(labelLines: number, subLines: number, sub: TextStyle): number {
  return labelLines * TEXT.label.line + (subLines > 0 ? STAGE.subGap + subLines * sub.line : 0);
}

function sizeStage(model: PipelineModel, id: string, measure: Measure): StageBox {
  const sub = subStyleFor(model, id);
  let textWidth = 0;
  let labelLines = 1;
  let subLines = 0;
  for (const label of model.variants(id, "label")) {
    const lines = wrap(label, TEXT.label, STAGE.maxText, measure);
    labelLines = Math.max(labelLines, lines.length);
    textWidth = Math.max(textWidth, widest(lines, TEXT.label, measure));
  }
  for (const text of model.variants(id, "sublabel")) {
    const lines = wrap(text, sub, STAGE.maxText, measure);
    subLines = Math.max(subLines, lines.length);
    textWidth = Math.max(textWidth, widest(lines, sub, measure));
  }
  textWidth = Math.ceil(textWidth);
  const width = Math.ceil(Math.max(STAGE.minWidth, 2 * STAGE.padX + textWidth) / 2) * 2;
  const height = Math.ceil(Math.max(STAGE.minHeight, 2 * STAGE.padY + stageTextHeight(labelLines, subLines, sub)) / 2) * 2;
  return { id, width, height, textWidth, subStyle: sub };
}

export function sizeToken(item: string | undefined, measure: Measure): TokenBox {
  if (item === undefined) return { width: TOKEN.dotWidth, height: TOKEN.dotHeight, lines: [] };
  const lines = wrap(item, TEXT.packet, TOKEN.maxText, measure);
  return { width: Math.ceil(widest(lines, TEXT.packet, measure)) + 2 * TOKEN.padX, height: lines.length * TEXT.packet.line + 2 * TOKEN.padY, lines };
}

function context(model: PipelineModel, measure: Measure): Context {
  const boxes = new Map<string, StageBox>();
  let stageHeight: number = STAGE.minHeight;
  prefetchWraps(measure, [
    ...model.stages.flatMap((id) => [
      ...model.variants(id, "label").map((label) => [label, TEXT.label, STAGE.maxText] as const),
      ...model.variants(id, "sublabel").map((text) => [text, subStyleFor(model, id), STAGE.maxText] as const),
    ]),
    ...model.lanes.flatMap((id) => model.variants(id, "label").map((label) => [label, TEXT.groupLabel, LANE.maxText] as const)),
    ...(model.scene.item !== undefined ? [[model.scene.item, TEXT.packet, TOKEN.maxText] as const] : []),
  ]);
  prefetch(measure, model.lanes.flatMap((id) => model.variants(id, "badge").map((badge) => [badge, TEXT.badge] as const)));
  for (const id of model.stages) {
    const box = sizeStage(model, id, measure);
    boxes.set(id, box);
    stageHeight = Math.max(stageHeight, box.height);
  }
  for (const box of boxes.values()) box.height = stageHeight;
  const titles = new Map<string, { width: number; lines: number; height: number; marked: boolean }>();
  const badges = new Map<string, number>();
  for (const id of model.lanes) {
    let width = 0;
    let lines = 1;
    for (const label of model.variants(id, "label")) {
      const wrapped = wrap(label, TEXT.groupLabel, LANE.maxText, measure);
      lines = Math.max(lines, wrapped.length);
      width = Math.max(width, widest(wrapped, TEXT.groupLabel, measure));
    }
    titles.set(id, { width: Math.ceil(width), lines, height: Math.max(LANE.title, lines * TEXT.groupLabel.line + 2 * LANE.titleTop), marked: model.marked(id) });
    badges.set(id, Math.max(0, ...model.variants(id, "badge").map((badge) => badgeWidthFor(badge, measure))));
  }
  const positions = model.cursorPositions();
  const traversed = new Set<number>();
  for (let i = 1; i < positions.length; i++) {
    const from = positions[i - 1] ?? -1;
    const to = positions[i] ?? -1;
    for (let leg = from + 1; leg <= to; leg++) traversed.add(leg);
  }
  const stageBadges = new Map<string, number>();
  for (const id of model.stages) stageBadges.set(id, Math.max(0, ...model.variants(id, "badge").map((badge) => badgeWidthFor(badge, measure))));
  return { model, measure, boxes, stageHeight, token: sizeToken(model.scene.item, measure), titles, badges, stageBadges, hasEnd: positions.includes(model.count), traversed };
}

function stageRoom(ctx: Context, id: string): number {
  const box = ctx.boxes.get(id)?.width ?? 0;
  const badge = ctx.stageBadges.get(id) ?? 0;
  return Math.max(box, badge > 0 ? badge - BADGE.overhang + STAGE.glyph + STAGE.badgeClear : 0);
}

function columnFloor(ctx: Context): number {
  return Math.max(ctx.token.width - GRID.gap + 2 * TOKEN.spill, STAGE.minWidth);
}

interface Placement {
  stages: Map<string, Rect>;
  lanes: Map<string, LanePart[]>;
  connectors: Connector[];
  places: Point[];
  legs: Point[][];
  columns: number;
  rows: number;
  turns: number;
  mode: Mode;
}

export type Mode = "blocks" | "runs" | "whole" | "column";

interface Cell {
  id: string;
  row: number;
  column: number;
  dir: number;
}

interface Part {
  lane: string | null;
  rows: number[];
  gap: number;
}

interface Walk {
  cells: Cell[];
  parts: Part[];
}

function trackY(rect: Rect, token: TokenBox): number {
  return rect.y + rect.height + TOKEN.gap + token.height / 2;
}

function blockHeight(ctx: Context): number {
  return ctx.stageHeight + TOKEN.gap + ctx.token.height + TOKEN.below;
}

function maxBadge(ctx: Context): number {
  return Math.max(0, ...ctx.badges.values());
}

function maxTitleEnd(ctx: Context): number {
  let end = 0;
  for (const title of ctx.titles.values()) end = Math.max(end, LANE.labelPad + title.width + (title.marked ? LANE.markRoom : 0));
  return end;
}

function emptyLanes(model: PipelineModel): string[] {
  return model.hasLanes ? model.lanes.filter((lane) => model.stagesOf(lane).length === 0) : [];
}

function serpentine(model: PipelineModel, per: number): { id: string; block: number; column: number; dir: number }[] {
  return model.stages.map((id, i) => {
    const block = Math.floor(i / per);
    const k = i % per;
    const dir = block % 2 === 0 ? 1 : -1;
    return { id, block, column: dir > 0 ? k : per - 1 - k, dir };
  });
}

function blockWalk(model: PipelineModel, per: number): Walk {
  const blocks = Math.ceil(model.count / per);
  const placed = serpentine(model, per);
  const cells: Cell[] = [];
  const parts: Part[] = [];
  const empty = emptyLanes(model);
  let previous: (string | null)[] = [];
  for (let b = 0; b < blocks; b++) {
    const members = placed.filter((cell) => cell.block === b);
    let lanes: (string | null)[] = model.hasLanes ? model.lanes.filter((lane) => members.some((cell) => model.laneOf(cell.id) === lane) || (b === 0 && empty.includes(lane))) : [null];
    const first = members[0];
    const before = b > 0 ? model.laneOf(model.stages[b * per - 1] ?? "") : null;
    if (model.hasLanes && first && before !== null) {
      const above = previous.length - 1 - previous.indexOf(before);
      const lane = model.laneOf(first.id);
      const reversed = [...lanes].reverse();
      if (above + reversed.indexOf(lane) < above + lanes.indexOf(lane)) lanes = reversed;
    }
    lanes.forEach((lane, j) => {
      const row = parts.length;
      const own = members.filter((cell) => lane === null || model.laneOf(cell.id) === lane);
      for (const cell of own) cells.push({ id: cell.id, row, column: cell.column, dir: cell.dir });
      parts.push({ lane, rows: own.length > 0 || lane === null ? [row] : [], gap: lane === null ? GRID.rowGap : j === 0 && b > 0 ? LANE.blockGap : LANE.gap });
    });
    previous = lanes;
  }
  cells.sort((a, b) => model.position(a.id) - model.position(b.id));
  return { cells, parts };
}

function wholeWalk(model: PipelineModel, per: number, hasEnd: boolean): Walk {
  const placed = serpentine(model, per);
  const used = new Map<string, Set<number>[]>();
  const assigned = placed.map((cell, i) => {
    const lane = model.laneOf(cell.id) ?? "";
    const rows = used.get(lane) ?? [];
    const need = [cell.column];
    const after = cell.column + cell.dir;
    if (hasEnd && i === placed.length - 1 && after >= 0 && after < per) need.push(after);
    let sub = rows.findIndex((columns) => need.every((column) => !columns.has(column)));
    if (sub < 0) {
      rows.push(new Set());
      sub = rows.length - 1;
    }
    for (const column of need) rows[sub]?.add(column);
    used.set(lane, rows);
    return { ...cell, lane, sub };
  });
  const parts: Part[] = [];
  const rowOf = new Map<string, number>();
  let row = 0;
  for (const lane of model.lanes) {
    const rows: number[] = [];
    (used.get(lane) ?? []).forEach((_, sub) => {
      rowOf.set(`${lane}\u0000${String(sub)}`, row);
      rows.push(row++);
    });
    parts.push({ lane, rows, gap: LANE.gap });
  }
  return { cells: assigned.map((cell) => ({ id: cell.id, row: rowOf.get(`${cell.lane}\u0000${String(cell.sub)}`) ?? 0, column: cell.column, dir: cell.dir })), parts };
}

function runWalk(model: PipelineModel, per: number): Walk {
  const cells: Cell[] = [];
  const parts: Part[] = [];
  let row = 0;
  let column = 0;
  let dir = 1;
  model.stages.forEach((id, i) => {
    const lane = model.laneOf(id);
    const previous = i > 0 ? model.stages[i - 1] : undefined;
    const fresh = previous === undefined || model.laneOf(previous) !== lane;
    if (previous !== undefined) {
      const next = column + dir;
      if (next >= 0 && next < per) {
        column = next;
        if (fresh) row++;
      } else {
        row++;
        dir = -dir;
      }
    }
    if (fresh) parts.push({ lane, rows: [], gap: LANE.gap });
    const part = parts[parts.length - 1] as Part;
    if (!part.rows.includes(row)) part.rows.push(row);
    cells.push({ id, row, column, dir });
  });
  for (const lane of emptyLanes(model)) parts.push({ lane, rows: [], gap: LANE.gap });
  return { cells, parts };
}

function gridPlacement(ctx: Context, per: number, mode: "blocks" | "runs" | "whole"): Placement {
  const { model, token } = ctx;
  const lanes = model.hasLanes;
  const { cells, parts } = mode === "runs" ? runWalk(model, per) : mode === "whole" ? wholeWalk(model, per, ctx.hasEnd) : blockWalk(model, per);
  const colW = new Array<number>(per).fill(columnFloor(ctx));
  for (const cell of cells) colW[cell.column] = Math.max(colW[cell.column] ?? 0, stageRoom(ctx, cell.id));
  const slotW = token.width + TOKEN.slot;
  const bandLeft = -LANE.padX;
  if (lanes && per >= 2) {
    const need = bandLeft + maxTitleEnd(ctx) + LANE.clear - (slotW + GRID.gap / 2);
    if (need > (colW[0] ?? 0)) colW[0] = Math.ceil(need);
  }
  const colX: number[] = [];
  let x = slotW;
  for (let c = 0; c < per; c++) {
    colX.push(x);
    x += (colW[c] ?? 0) + GRID.gap;
  }
  const gridRight = x - GRID.gap;
  const last = cells[cells.length - 1];
  const lastCol = (c: number) => (colX[c] ?? 0) + (colW[c] ?? 0);
  let contentRight = gridRight;
  if (ctx.hasEnd && last && last.dir > 0 && last.column === per - 1) contentRight = gridRight + TOKEN.slot + token.width;
  let bandRight = contentRight + LANE.padX;
  if (lanes) {
    const lastCrossing = per >= 2 ? (colX[per - 1] ?? 0) - GRID.gap / 2 : (colX[0] ?? 0) + (colW[0] ?? 0) / 2;
    bandRight = Math.max(bandRight, lastCrossing + LANE.clear + LANE.badgeEnd + maxBadge(ctx));
    bandRight = Math.max(bandRight, bandLeft + maxTitleEnd(ctx) + LANE.clear + LANE.badgeEnd + maxBadge(ctx));
  }

  const rowTop = new Map<number, number>();
  const laneParts = new Map<string, LanePart[]>();
  let y = 0;
  parts.forEach((part, i) => {
    if (i > 0) y += part.gap;
    if (part.lane === null) {
      for (const row of part.rows) {
        rowTop.set(row, y + GRID.top);
        y += GRID.top + blockHeight(ctx);
      }
      return;
    }
    const title = ctx.titles.get(part.lane)?.height ?? LANE.title;
    let cursor = y + title;
    for (const row of part.rows) {
      rowTop.set(row, cursor + LANE.top);
      cursor += LANE.top + blockHeight(ctx);
    }
    if (part.rows.length === 0) cursor += LANE.top + ctx.stageHeight / 2;
    const bottom = cursor + LANE.bottom;
    laneParts.set(part.lane, [...(laneParts.get(part.lane) ?? []), { rect: { x: bandLeft, y, width: bandRight - bandLeft, height: bottom - y }, title }]);
    y = bottom;
  });
  const stages = new Map<string, Rect>();
  for (const cell of cells) stages.set(cell.id, { x: colX[cell.column] ?? 0, y: rowTop.get(cell.row) ?? 0, width: colW[cell.column] ?? 0, height: ctx.stageHeight });

  const rectOf = (id: string) => stages.get(id) ?? { x: 0, y: 0, width: 0, height: 0 };
  const placeOf = (id: string): Point => {
    const r = rectOf(id);
    return { x: r.x + r.width / 2, y: trackY(r, token) };
  };
  const first = cells[0];
  const places: Point[] = [{ x: (colX[0] ?? 0) - TOKEN.slot - token.width / 2, y: first ? placeOf(first.id).y : 0 }];
  for (const id of model.stages) places.push(placeOf(id));
  if (last) {
    const r = rectOf(last.id);
    places.push({ x: last.dir > 0 ? r.x + r.width + TOKEN.slot + token.width / 2 : r.x - TOKEN.slot - token.width / 2, y: placeOf(last.id).y });
  }

  const legs: Point[][] = [];
  const connectors: Connector[] = [];
  const outerLeft = lanes ? bandLeft : (colX[0] ?? 0);
  const outerRight = lanes ? bandRight : gridRight;
  const bodies = [...stages.values()];
  const free = (x: number, y1: number, y2: number) => {
    const sweep = { x: x - token.width / 2 - TOKEN.halo, y: Math.min(y1, y2) - token.height / 2 - TOKEN.halo, width: token.width + 2 * TOKEN.halo, height: Math.abs(y2 - y1) + token.height + 2 * TOKEN.halo };
    return !bodies.some((r) => sweep.x < r.x + r.width && r.x < sweep.x + sweep.width && sweep.y < r.y + r.height && r.y < sweep.y + sweep.height);
  };
  const swingRight = lastCol(per - 1) + TOKEN.swing + token.width / 2;
  const swingLeft = (colX[0] ?? 0) - TOKEN.swing - token.width / 2;
  const route = (pa: Point, pb: Point): Point[] => {
    const down = pb.y > pa.y;
    const tries: Point[][] = down ? [[pa, { x: pa.x, y: pb.y }, pb], [pa, { x: pb.x, y: pa.y }, pb]] : [[pa, { x: pb.x, y: pa.y }, pb], [pa, { x: pa.x, y: pb.y }, pb]];
    for (const path of tries) {
      const corner = path[1] as Point;
      if (free(corner.x, pa.y, pb.y)) return path;
    }
    const xd = Math.abs(swingRight - (pa.x + pb.x) / 2) < Math.abs(swingLeft - (pa.x + pb.x) / 2) ? swingRight : swingLeft;
    return [pa, { x: xd, y: pa.y }, { x: xd, y: pb.y }, pb];
  };
  let turns = 0;
  legs.push([places[0] as Point, places[1] as Point]);
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1];
    const b = cells[i];
    if (!a || !b) continue;
    const pa = placeOf(a.id);
    const pb = placeOf(b.id);
    const ra = rectOf(a.id);
    const rb = rectOf(b.id);
    const ya = ra.y + ra.height / 2;
    const yb = rb.y + rb.height / 2;
    if (a.column !== b.column) {
      legs.push(pa.y === pb.y ? [pa, pb] : route(pa, pb));
      const exit = a.dir > 0 ? ra.x + ra.width : ra.x;
      const entry = a.dir > 0 ? rb.x : rb.x + rb.width;
      const xg = (exit + entry) / 2;
      connectors.push({ from: a.id, to: b.id, points: ya === yb ? [{ x: exit, y: ya }, { x: entry, y: yb }] : [{ x: exit, y: ya }, { x: xg, y: ya }, { x: xg, y: yb }, { x: entry, y: yb }] });
      continue;
    }
    turns++;
    const side = a.dir;
    const xd = side > 0 ? lastCol(a.column) + TOKEN.swing + token.width / 2 : (colX[a.column] ?? 0) - TOKEN.swing - token.width / 2;
    legs.push([pa, { x: xd, y: pa.y }, { x: xd, y: pb.y }, pb]);
    const exit = side > 0 ? ra.x + ra.width : ra.x;
    const entry = side > 0 ? rb.x + rb.width : rb.x;
    const xu = side > 0 ? outerRight + CONNECTOR.turn : outerLeft - CONNECTOR.turn;
    connectors.push({ from: a.id, to: b.id, points: [{ x: exit, y: ya }, { x: xu, y: ya }, { x: xu, y: yb }, { x: entry, y: yb }] });
  }
  if (last) legs.push([placeOf(last.id), places[places.length - 1] as Point]);
  const rows = new Set(cells.map((cell) => cell.row)).size;
  return { stages, lanes: laneParts, connectors, places, legs, columns: per, rows, turns, mode };
}

function columnPlacement(ctx: Context): Placement {
  const { model, token } = ctx;
  const lanes = model.hasLanes;
  const slotW = token.width + TOKEN.slot;
  let colW = Math.max(columnFloor(ctx), ...model.stages.map((id) => stageRoom(ctx, id)));
  const bandLeft = -LANE.padX;
  if (lanes) {
    const need = 2 * (bandLeft + maxTitleEnd(ctx) + LANE.clear - slotW);
    if (need > colW) colW = Math.ceil(need / 2) * 2;
  }
  const colX = slotW;
  const cx = colX + colW / 2;
  const right = colX + colW;
  let bandRight = right + LANE.padX;
  if (lanes) {
    bandRight = Math.max(bandRight, cx + LANE.clear + LANE.badgeEnd + maxBadge(ctx));
    bandRight = Math.max(bandRight, bandLeft + maxTitleEnd(ctx) + LANE.clear + LANE.badgeEnd + maxBadge(ctx));
    if (ctx.hasEnd) bandRight = Math.max(bandRight, right + TOKEN.slot + token.width + LANE.padX);
  }
  const stages = new Map<string, Rect>();
  const laneParts = new Map<string, LanePart[]>();
  let y = 0;
  const put = (id: string, top: number) => {
    stages.set(id, { x: colX, y: top, width: colW, height: ctx.stageHeight });
    return top + blockHeight(ctx);
  };
  if (!lanes) {
    for (const id of model.stages) y = put(id, y + GRID.top) + GRID.columnGap;
  } else {
    const runs: { lane: string; ids: string[] }[] = [];
    for (const id of model.stages) {
      const lane = model.laneOf(id) ?? "";
      const tail = runs[runs.length - 1];
      if (tail && tail.lane === lane) tail.ids.push(id);
      else runs.push({ lane, ids: [id] });
    }
    for (const lane of model.lanes) if (model.stagesOf(lane).length === 0) runs.push({ lane, ids: [] });
    for (const run of runs) {
      const title = ctx.titles.get(run.lane)?.height ?? LANE.title;
      let cursor = y + title;
      for (const id of run.ids) cursor = put(id, cursor + LANE.top);
      if (run.ids.length === 0) cursor += LANE.top + ctx.stageHeight / 2;
      const bottom = cursor + LANE.bottom;
      laneParts.set(run.lane, [...(laneParts.get(run.lane) ?? []), { rect: { x: bandLeft, y, width: bandRight - bandLeft, height: bottom - y }, title }]);
      y = bottom + LANE.gap;
    }
  }
  const placeOf = (id: string): Point => {
    const r = stages.get(id) ?? { x: 0, y: 0, width: 0, height: 0 };
    return { x: cx, y: trackY(r, token) };
  };
  const ids = model.stages;
  const firstPlace = placeOf(ids[0] ?? "");
  const lastPlace = placeOf(ids[ids.length - 1] ?? "");
  const places: Point[] = [{ x: colX - TOKEN.slot - token.width / 2, y: firstPlace.y }, ...ids.map(placeOf), { x: right + TOKEN.slot + token.width / 2, y: lastPlace.y }];
  const legs: Point[][] = [[places[0] as Point, firstPlace]];
  const connectors: Connector[] = [];
  const xd = colX - TOKEN.swing - token.width / 2;
  for (let i = 1; i < ids.length; i++) {
    const a = ids[i - 1] ?? "";
    const b = ids[i] ?? "";
    const pa = placeOf(a);
    const pb = placeOf(b);
    legs.push([pa, { x: xd, y: pa.y }, { x: xd, y: pb.y }, pb]);
    const ra = stages.get(a) ?? { x: 0, y: 0, width: 0, height: 0 };
    const rb = stages.get(b) ?? { x: 0, y: 0, width: 0, height: 0 };
    connectors.push({ from: a, to: b, points: [{ x: cx, y: ra.y + ra.height }, { x: cx, y: rb.y }] });
  }
  legs.push([lastPlace, places[places.length - 1] as Point]);
  return { stages, lanes: laneParts, connectors, places, legs, columns: 1, rows: ids.length, turns: 0, mode: "column" };
}

function tokenRect(p: Point, token: TokenBox): Rect {
  return { x: p.x - token.width / 2 - TOKEN.halo, y: p.y - token.height / 2 - TOKEN.halo, width: token.width + 2 * TOKEN.halo, height: token.height + 2 * TOKEN.halo };
}

function finish(ctx: Context, placement: Placement, aspect: number): PipelineLayout {
  const { token } = ctx;
  const parts: Rect[] = [];
  for (const rect of placement.stages.values()) parts.push({ x: rect.x - STAGE.overhang, y: rect.y - STAGE.overhang, width: rect.width + 2 * STAGE.overhang, height: rect.height + 2 * STAGE.overhang });
  for (const list of placement.lanes.values()) for (const part of list) parts.push(part.rect);
  for (const connector of placement.connectors) for (const p of connector.points) parts.push({ x: p.x - 2, y: p.y - 2, width: 4, height: 4 });
  const used = new Set<number>([0, ...placement.places.map((_, i) => i).filter((i) => i > 0 && i <= ctx.model.count)]);
  if (ctx.hasEnd) used.add(ctx.model.count + 1);
  for (const i of used) {
    const p = placement.places[i];
    if (p) parts.push(tokenRect(p, token));
  }
  placement.legs.forEach((leg, i) => {
    if (!ctx.traversed.has(i)) return;
    for (const p of leg) parts.push(tokenRect(p, token));
  });
  const raw = union(parts);
  const dx = GRID.margin - raw.x;
  const dy = GRID.margin - raw.y;
  const move = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });
  const shift = (r: Rect): Rect => ({ x: r.x + dx, y: r.y + dy, width: r.width, height: r.height });
  const stages = new Map<string, Rect>();
  for (const [id, rect] of placement.stages) stages.set(id, shift(rect));
  const lanes = new Map<string, LanePart[]>();
  for (const [id, list] of placement.lanes) lanes.set(id, list.map((part) => ({ rect: shift(part.rect), title: part.title })));
  const laneTitles = new Map<string, { width: number; lines: number }>();
  for (const [id, title] of ctx.titles) laneTitles.set(id, { width: title.width, lines: title.lines });
  return {
    aspect,
    mode: placement.mode,
    columns: placement.columns,
    rows: placement.rows,
    turns: placement.turns,
    split: [...placement.lanes.values()].reduce((sum, list) => sum + Math.max(0, list.length - 1), 0),
    boxes: ctx.boxes,
    stages,
    lanes,
    laneTitles,
    connectors: placement.connectors.map((c) => ({ from: c.from, to: c.to, points: c.points.map(move) })),
    token,
    places: placement.places.map(move),
    legs: placement.legs.map((leg) => leg.map(move)),
    bounds: { x: 0, y: 0, width: raw.width + 2 * GRID.margin, height: raw.height + 2 * GRID.margin },
  };
}

function placement(ctx: Context, per: number, mode: Mode): Placement {
  return per <= 1 || mode === "column" ? columnPlacement(ctx) : gridPlacement(ctx, per, mode);
}

export function layoutFor(model: PipelineModel, measure: Measure, aspect: number, columns: number, mode: Mode = "blocks"): PipelineLayout {
  const ctx = context(model, measure);
  return finish(ctx, placement(ctx, columns, mode), aspect);
}

export function foldCandidates(count: number): number[] {
  const out: number[] = [];
  for (let rows = 1; rows <= count; rows++) {
    const per = Math.ceil(count / rows);
    if (!out.includes(per)) out.push(per);
  }
  return out;
}

export interface Candidate {
  zoom: number;
  split: number;
  turns: number;
  columns: number;
}

function easier(a: Candidate, b: Candidate): number {
  return a.turns - b.turns || b.zoom - a.zoom || b.columns - a.columns;
}

export function chooseCandidate<C extends Candidate>(candidates: readonly C[]): C {
  const largest = (list: readonly C[]) => list.reduce((best, c) => (c.zoom > best.zoom ? c : best));
  const readable = candidates.filter((c) => c.zoom >= READABLE_ZOOM);
  if (readable.length > 0) {
    const split = Math.min(...readable.map((c) => c.split));
    const whole = readable.filter((c) => c.split === split);
    const floor = largest(whole).zoom * FOLD.keep;
    return [...whole.filter((c) => c.zoom >= floor)].sort(easier)[0] as C;
  }
  const best = largest(candidates);
  const near = candidates.filter((c) => c.zoom >= best.zoom / FOLD.tie);
  return [...near].sort((a, b) => a.split - b.split || easier(a, b))[0] ?? best;
}

export function layoutCandidates(model: PipelineModel, measure: Measure, aspect: number): (Candidate & { layout: PipelineLayout })[] {
  const ctx = context(model, measure);
  const top = titleInset(model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.height * aspect, measure);
  const out: (Candidate & { layout: PipelineLayout })[] = [];
  const add = (per: number, mode: Mode) => {
    const layout = finish(ctx, placement(ctx, per, mode), aspect);
    out.push({ layout, zoom: fitZoom(layout.bounds.width, layout.bounds.height, aspect, top), split: layout.split, turns: layout.turns, columns: layout.columns });
  };
  for (const per of foldCandidates(model.count)) {
    if (per <= 1) continue;
    add(per, "blocks");
    if (model.hasLanes) {
      add(per, "runs");
      add(per, "whole");
    }
  }
  add(1, "column");
  return out;
}

export function computePipelineLayout(model: PipelineModel, measure: Measure, aspect: number): PipelineLayout {
  return chooseCandidate(layoutCandidates(model, measure, aspect)).layout;
}

export function pathBetween(layout: PipelineLayout, from: number, to: number): Point[] {
  const out: Point[] = [];
  for (let leg = from + 1; leg <= to; leg++) {
    const points = layout.legs[leg] ?? [];
    for (const p of points) {
      const tail = out[out.length - 1];
      if (!tail || Math.abs(tail.x - p.x) > 0.01 || Math.abs(tail.y - p.y) > 0.01) out.push(p);
    }
  }
  return out;
}

export function pointAt(layout: PipelineLayout, position: number): Point {
  const last = layout.places.length - 2;
  const clamped = Math.max(-1, Math.min(last, position));
  const k = Math.floor(clamped);
  if (clamped - k < 1e-9) return placeOf(layout, k);
  const leg = new Polyline(layout.legs[k + 1] ?? []);
  return leg.at(clamped - k).point;
}

export function placeOf(layout: PipelineLayout, position: number): Point {
  return layout.places[Math.max(0, Math.min(layout.places.length - 1, position + 1))] ?? { x: 0, y: 0 };
}
