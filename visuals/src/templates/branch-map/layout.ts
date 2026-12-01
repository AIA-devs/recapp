import type { FontSpec, Measure } from "../../core/template.js";
import { TEXT } from "../../render/fonts.js";
import { BM_TEXT, BOX, U, type BmLayout, type BracketBox, type CellBox, type Column, type DotBox, type LaneBox, type LinkBox } from "./box.js";
import { midpointOf, permutations, rectAt, segsOf, type Point, type Rect, type Seg } from "./geometry.js";
import type { BmModel } from "./model.js";
import { runText } from "./numbers.js";
import { placeLabel, routeLinks, type Topology } from "./routes.js";
import type { BmState } from "./state.js";
import type { BmBracket } from "./types.js";

export { BM_TEXT, BOX, SPEC_MEASURE, U } from "./box.js";
export type { BmLayout, BracketBox, CellBox, Column, DotBox, LaneBox, LinkBox } from "./box.js";

interface Item {
  key: string;
  yEnter: number;
  yExit: number;
  enter: "left" | "right";
  exit: "left" | "right";
}

function widest(texts: readonly string[], font: FontSpec, measure: Measure): number {
  return Math.max(0, ...texts.map((text) => measure.width(text, font)));
}

function span(item: Item): [number, number] {
  return [Math.min(item.yEnter, item.yExit), Math.max(item.yEnter, item.yExit)];
}

function inside(value: number, range: [number, number]): boolean {
  return value > range[0] + 1e-6 && value < range[1] - 1e-6;
}

function crossings(left: Item, right: Item): number {
  const l = span(left);
  const r = span(right);
  let count = 0;
  if (left.enter === "right" && inside(left.yEnter, r)) count++;
  if (left.exit === "right" && inside(left.yExit, r)) count++;
  if (right.enter === "left" && inside(right.yEnter, l)) count++;
  if (right.exit === "left" && inside(right.yExit, l)) count++;
  return count;
}

function crossingsOf<T extends Item>(order: readonly T[]): number {
  let count = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) count += crossings(order[i] as T, order[j] as T);
  return count;
}

export function orderItems<T extends Item>(items: readonly T[]): T[] {
  if (items.length < 2) return [...items];
  if (items.length > 6) {
    const out: T[] = [];
    for (const item of items) {
      let at = 0;
      let fewest = Infinity;
      for (let i = 0; i <= out.length; i++) {
        const count = crossingsOf([...out.slice(0, i), item, ...out.slice(i)]);
        if (count < fewest) {
          fewest = count;
          at = i;
        }
      }
      out.splice(at, 0, item);
    }
    return out;
  }
  let best: T[] = [...items];
  let bestCount = Infinity;
  for (const order of permutations(items)) {
    const count = crossingsOf(order);
    if (count < bestCount) {
      bestCount = count;
      best = order;
    }
  }
  return best;
}

function commitLabels(model: BmModel, id: string): string[] {
  const commit = model.commitOf(id);
  const out = model.variants(id, "label");
  if (commit?.count !== undefined && commit.label === undefined) out.push(runText(commit.count));
  return out;
}

interface Metrics {
  most: number;
  columns: Column[];
  counterWidth: number;
  chipWidths: Map<string, number>;
  headWidth: number;
}

function metrics(model: BmModel, states: readonly BmState[], measure: Measure): Metrics {
  const badge = (text: string) => measure.width(text, TEXT.badge) + BOX.chipPad;
  let most = 0;
  for (const branch of model.branches) {
    most = Math.max(most, widest(model.variants(branch.id, "label"), BM_TEXT.name, measure), widest(model.variants(branch.id, "sublabel"), BM_TEXT.sub, measure), Math.max(0, ...model.variants(branch.id, "badge").map(badge)));
  }
  const text = new Array<number>(model.columnCount).fill(BOX.minColumn);
  for (const id of model.commitIds()) {
    const column = model.columnOfCommit(id);
    const sha = model.shaOf(id);
    text[column] = Math.max(text[column] ?? 0, sha === null ? 0 : measure.width(sha, BM_TEXT.sha), widest(commitLabels(model, id), BM_TEXT.label, measure));
  }
  const columns: Column[] = [];
  let x = BOX.pad + BOX.glyph + most + BOX.right + BOX.gap;
  for (const wide of text) {
    columns.push({ x, text: wide, width: wide + BOX.gutter, centre: x + wide / 2 });
    x += wide + BOX.gutter;
  }
  let counterWidth = 0;
  for (const state of states) for (const counters of state.moment.counters.values()) if (counters) counterWidth = Math.max(counterWidth, measure.width(counters.text, BM_TEXT.counters));
  const chipWidths = new Map<string, number>();
  let chipWidth = 0;
  for (const chip of model.chips) {
    const width = widest(model.variants(chip.id, "label"), BM_TEXT.chip, measure) + 2 * BOX.chipPad + (chip.tone === "unsure" ? BOX.chipGlyph : 0);
    chipWidths.set(chip.id, width);
    chipWidth = Math.max(chipWidth, width);
  }
  return { most, columns, counterWidth, chipWidths, headWidth: BOX.head + Math.max(counterWidth, chipWidth) };
}

function bracketExtent(model: BmModel, columns: readonly Column[], bracket: BmBracket): { x1: number; x2: number } {
  const half = (id: string) => (model.isRun(id) ? BOX.runHalf : BOX.dot);
  const first = columns[model.columnOfCommit(bracket.from)]?.centre ?? 0;
  const last = columns[model.columnOfCommit(bracket.to)]?.centre ?? 0;
  return { x1: first - half(bracket.from), x2: last + half(bracket.to) };
}

function within(centre: number, width: number, low: number, high: number): number {
  return width >= high - low ? (low + high) / 2 : Math.min(high - width / 2, Math.max(low + width / 2, centre));
}

interface Rows {
  lanes: LaneBox[];
  rowOf: Map<string, number>;
  widthOf: Map<string, number>;
}

function placeLanes(model: BmModel, columns: readonly Column[], headX: number, measure: Measure): Rows {
  const lanes: LaneBox[] = [];
  const rowOf = new Map<string, number>();
  const widthOf = new Map<string, number>();
  let top = BOX.pad;
  model.branches.forEach((branch, index) => {
    const placed: { left: number; right: number; row: number }[] = [];
    for (const bracket of model.brackets.filter((entry) => model.laneOf(entry.branch) === index)) {
      const { x1, x2 } = bracketExtent(model, columns, bracket);
      const width = widest(model.variants(bracket.id, "label"), BM_TEXT.bracket, measure);
      widthOf.set(bracket.id, width);
      const centre = within((x1 + x2) / 2, width, BOX.pad, headX);
      const left = Math.min(x1, centre - width / 2) - BOX.gap / 2;
      const right = Math.max(x2, centre + width / 2) + BOX.gap / 2;
      let row = 0;
      while (placed.some((other) => other.row === row && left < other.right && other.left < right)) row++;
      placed.push({ left, right, row });
      rowOf.set(bracket.id, row);
    }
    const rows = placed.length === 0 ? 0 : Math.max(...placed.map((entry) => entry.row)) + 1;
    const chips = model.chips.filter((chip) => chip.branch === branch.id).length;
    const height = 2 * BOX.line + Math.max(BOX.line + BOX.bracketRow * rows, BOX.line * chips) + BOX.trail;
    lanes.push({ id: branch.id, index, top, height, labelY: top + BOX.line / 2, dotY: top + 1.5 * BOX.line, shaY: top + 2.5 * BOX.line, bracketTop: top + 3 * BOX.line, rows });
    top += height + BOX.between;
  });
  return { lanes, rowOf, widthOf };
}

function placeCell(model: BmModel, lane: LaneBox, most: number, measure: Measure): CellBox | undefined {
  const branch = model.branches[lane.index];
  if (!branch) return undefined;
  const textX = BOX.pad + BOX.glyph;
  const badgeWidth = Math.max(0, ...model.variants(branch.id, "badge").map((badge) => measure.width(badge, TEXT.badge) + BOX.chipPad));
  return {
    rect: { x: BOX.pad, y: lane.top, width: BOX.glyph + most + BOX.right / 2, height: 3 * BOX.line },
    markX: BOX.pad,
    markY: lane.labelY,
    statusX: BOX.pad + 7,
    textX,
    badgeY: lane.labelY,
    nameY: lane.dotY,
    subY: lane.shaY,
    name: { x: textX, y: lane.dotY - BM_TEXT.name.size / 2 - 1.5, width: widest(model.variants(branch.id, "label"), BM_TEXT.name, measure), height: BM_TEXT.name.size + 3 },
    sub: { x: textX, y: lane.shaY - BM_TEXT.sub.size / 2 - 1.5, width: widest(model.variants(branch.id, "sublabel"), BM_TEXT.sub, measure), height: BM_TEXT.sub.size + 3 },
    badge: { x: textX, y: lane.labelY - BOX.line / 2, width: badgeWidth, height: BOX.line },
  };
}

function placeDot(model: BmModel, id: string, lane: LaneBox, columns: readonly Column[], measure: Measure): DotBox | undefined {
  const info = model.commits.get(id);
  if (!info) return undefined;
  const column = model.columnOfCommit(id);
  const x = columns[column]?.centre ?? 0;
  const run = info.commit.count !== undefined;
  const half = run ? BOX.runHalf : BOX.dot;
  const sha = model.shaOf(id);
  return {
    id,
    lane: info.lane,
    column,
    x,
    y: lane.dotY,
    half,
    run,
    rect: { x: x - half, y: lane.dotY - BOX.dot, width: 2 * half, height: 2 * BOX.dot },
    label: rectAt(x, lane.labelY, widest(commitLabels(model, id), BM_TEXT.label, measure), BM_TEXT.label.size + 3),
    sha: sha === null ? null : rectAt(x, lane.shaY, measure.width(sha, BM_TEXT.sha), BM_TEXT.sha.size + 2),
  };
}

export function computeBmLayout(model: BmModel, states: readonly BmState[], measure: Measure): BmLayout {
  const m = metrics(model, states, measure);
  const columns = m.columns;
  const x0 = columns[0]?.x ?? BOX.pad;
  const lastColumn = columns[columns.length - 1];
  const headX = lastColumn ? lastColumn.x + lastColumn.width : x0;
  const { lanes, rowOf, widthOf } = placeLanes(model, columns, headX, measure);
  const lastLane = lanes[lanes.length - 1];
  const height = lastLane ? lastLane.top + lastLane.height : 2 * BOX.pad;
  const bounds: Rect = { x: 0, y: 0, width: headX + m.headWidth + BOX.pad, height };
  const texts: BmLayout["texts"] = [];
  const lines: { id: string; seg: Seg }[] = [];
  const cells = new Map<string, CellBox>();
  for (const lane of lanes) {
    const cell = placeCell(model, lane, m.most, measure);
    if (!cell) continue;
    cells.set(lane.id, cell);
    texts.push({ id: lane.id, rect: cell.name });
    if (cell.sub.width > 0) texts.push({ id: lane.id, rect: cell.sub });
    if (cell.badge.width > 0) texts.push({ id: lane.id, rect: cell.badge });
  }
  const dots = new Map<string, DotBox>();
  for (const id of model.commitIds()) {
    const lane = lanes[model.commits.get(id)?.lane ?? -1];
    const dot = lane ? placeDot(model, id, lane, columns, measure) : undefined;
    if (!dot) continue;
    dots.set(id, dot);
    if (dot.label.width > 0) texts.push({ id, rect: dot.label });
    if (dot.sha) texts.push({ id, rect: dot.sha });
  }
  const stretches = new Map<string, Seg>();
  for (const branch of model.branches) {
    branch.commits.forEach((commit, i) => {
      const a = dots.get(branch.commits[i - 1]?.id ?? "");
      const b = dots.get(commit.id);
      if (i === 0 || !a || !b) return;
      const seg = { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } };
      stretches.set(commit.id, seg);
      lines.push({ id: branch.id, seg });
    });
  }
  const counters = new Map<string, Rect>();
  const chips = new Map<string, Rect>();
  for (const lane of lanes.slice(1)) counters.set(lane.id, { x: headX + BOX.head, y: lane.dotY - BM_TEXT.counters.size / 2 - 1.5, width: m.counterWidth, height: BM_TEXT.counters.size + 3 });
  for (const lane of lanes) {
    model.chips.filter((chip) => chip.branch === lane.id).forEach((chip, i) => {
      const rect = { x: headX + BOX.head, y: lane.shaY + i * BOX.line - BOX.chipHeight / 2, width: m.chipWidths.get(chip.id) ?? 0, height: BOX.chipHeight };
      chips.set(chip.id, rect);
      texts.push({ id: chip.id, rect });
    });
  }
  for (const [id, rect] of counters) if (rect.width > 0) texts.push({ id, rect, part: "counters" });

  const connectors = model.connectors();
  const gutterX = (g: number) => (g < 0 ? x0 - BOX.gutter : (columns[g]?.x ?? x0) + (columns[g]?.text ?? 0));
  const centreOf = (g: number) => gutterX(g) + BOX.gutter / 2;
  const items = new Map<number, Item[]>();
  const push = (g: number, item: Item) => items.set(g, [...(items.get(g) ?? []), item]);
  const laneY = (lane: number) => lanes[lane]?.dotY ?? 0;
  const keyOf = (connector: { kind: string; id: string }) => `${connector.kind}:${connector.id}`;
  const fixed: Seg[] = lines.map((entry) => entry.seg);
  for (const connector of connectors) {
    push(connector.gutter, { key: keyOf(connector), yEnter: laneY(connector.fromLane), yExit: laneY(connector.toLane), enter: "left", exit: "right" });
    const x = centreOf(connector.gutter);
    fixed.push({ a: { x, y: laneY(connector.fromLane) }, b: { x, y: laneY(connector.toLane) } });
  }
  const provisional: Rect[] = [];
  for (const bracket of model.brackets) {
    const lane = lanes[model.laneOf(bracket.branch)];
    if (!lane) continue;
    const { x1, x2 } = bracketExtent(model, columns, bracket);
    const rowTop = lane.bracketTop + (rowOf.get(bracket.id) ?? 0) * BOX.bracketRow;
    provisional.push(rectAt(within((x1 + x2) / 2, widthOf.get(bracket.id) ?? 0, BOX.pad, headX), rowTop + 0.6 * U + BOX.bracketRow / 2 - 0.3 * U, widthOf.get(bracket.id) ?? 0, BM_TEXT.bracket.size + 3));
  }
  const topologies = routeLinks(model.links, { lanes, height, dots, centre: centreOf, gutters: columns.length, reserved: [...texts.map((entry) => entry.rect), ...provisional], fixed });
  for (const link of model.links) {
    const topology = topologies.get(link.id);
    const a = dots.get(link.from);
    const b = dots.get(link.to);
    if (!topology || !a || !b) continue;
    const { ga, gb, yc, oa, ob } = topology;
    const enter = ga === a.column ? "left" : "right";
    const arrive = gb === b.column ? "left" : "right";
    if (yc === null) push(ga, { key: `link:${link.id}:a`, yEnter: a.y + oa, yExit: b.y + ob, enter, exit: arrive });
    else {
      push(ga, { key: `link:${link.id}:a`, yEnter: a.y + oa, yExit: yc, enter, exit: gb > ga ? "right" : "left" });
      push(gb, { key: `link:${link.id}:b`, yEnter: yc, yExit: b.y + ob, enter: ga < gb ? "left" : "right", exit: arrive });
    }
  }
  const track = new Map<string, number>();
  for (const [g, list] of items) orderItems(list).forEach((item, i, ordered) => track.set(item.key, gutterX(g) + ((i + 0.5) / ordered.length) * BOX.gutter));
  const verticals: { x: number; y0: number; y1: number }[] = [];
  const keep = (id: string, points: readonly Point[]) => {
    for (const seg of segsOf(points)) {
      lines.push({ id, seg });
      if (Math.abs(seg.a.x - seg.b.x) < 1e-6) verticals.push({ x: seg.a.x, y0: Math.min(seg.a.y, seg.b.y), y1: Math.max(seg.a.y, seg.b.y) });
    }
  };
  const forks = new Map<string, Point[]>();
  const merges = new Map<string, Point[]>();
  for (const connector of connectors) {
    const x = track.get(keyOf(connector)) ?? centreOf(connector.gutter);
    const fork = connector.kind === "fork";
    const branch = fork ? model.branchOf(connector.id) : model.branchOf(model.commitOf(connector.id)?.merge ?? "");
    const from = dots.get(fork ? (branch?.base ?? "") : (branch ? (model.lastOf(branch)?.id ?? "") : ""));
    const to = dots.get(fork ? (branch?.commits[0]?.id ?? "") : connector.id);
    if (!from || !to) continue;
    const points = [{ x: from.x, y: from.y }, { x, y: from.y }, { x, y: to.y }, { x: to.x, y: to.y }];
    (fork ? forks : merges).set(connector.id, points);
    if (fork) {
      keep(lanes[from.lane]?.id ?? connector.id, points.slice(0, 2));
      keep(connector.id, points.slice(1));
    } else keep(connector.id, points);
  }
  const links = new Map<string, LinkBox>();
  for (const link of model.links) {
    const box = routeBox(link.id, topologies.get(link.id), dots.get(link.from), dots.get(link.to), track, centreOf);
    if (!box) continue;
    links.set(link.id, box);
    keep(link.id, box.points);
  }
  const brackets = new Map<string, BracketBox>();
  for (const bracket of model.brackets) {
    const lane = lanes[model.laneOf(bracket.branch)];
    if (!lane) continue;
    const taken = [...brackets.values()].filter((other) => other.lane === lane.index && other.row === (rowOf.get(bracket.id) ?? 0)).map((other) => other.label);
    const box = placeBracket(bracket, lane, columns, model, rowOf.get(bracket.id) ?? 0, widthOf.get(bracket.id) ?? 0, { verticals, taken, low: BOX.pad, high: headX });
    brackets.set(bracket.id, box);
    texts.push({ id: bracket.id, rect: box.label });
    lines.push({ id: bracket.id, seg: { a: { x: box.x1, y: box.lineY }, b: { x: box.x2, y: box.lineY } } });
  }
  const placed = texts.map((entry) => entry.rect);
  for (const link of model.links) {
    const box = links.get(link.id);
    const text = widest(model.variants(link.id, "label"), BM_TEXT.link, measure);
    if (!box || text <= 0) continue;
    box.label = placeLabel(box.points, text, BM_TEXT.link.size + 3, placed, dots, lines.filter((entry) => entry.id !== link.id).map((entry) => entry.seg));
    placed.push(box.label);
    texts.push({ id: link.id, rect: box.label });
  }
  return { bounds, x0, headX, columns, lanes, cells, dots, stretches, forks, merges, brackets, chips, counters, links, labelColumn: BOX.glyph + m.most + BOX.right, headColumn: m.headWidth, texts, lines };
}

function routeBox(id: string, topology: Topology | undefined, a: DotBox | undefined, b: DotBox | undefined, track: ReadonlyMap<string, number>, centreOf: (g: number) => number): LinkBox | undefined {
  if (!topology || !a || !b) return undefined;
  const { ga, gb, yc, oa, ob } = topology;
  const xa = track.get(`link:${id}:a`) ?? centreOf(ga);
  const xb = yc === null ? xa : (track.get(`link:${id}:b`) ?? centreOf(gb));
  const points: Point[] =
    yc === null
      ? [{ x: a.x, y: a.y + oa }, { x: xa, y: a.y + oa }, { x: xa, y: b.y + ob }, { x: b.x, y: b.y + ob }]
      : [{ x: a.x, y: a.y + oa }, { x: xa, y: a.y + oa }, { x: xa, y: yc }, { x: xb, y: yc }, { x: xb, y: b.y + ob }, { x: b.x, y: b.y + ob }];
  const side = b.x >= (points[points.length - 2] as Point).x ? 1 : -1;
  const level = (points[points.length - 1] as Point).y;
  const edge = b.half - BOX.dot + Math.sqrt(Math.max(0, BOX.dot * BOX.dot - (level - b.y) ** 2));
  const end = { x: b.x - side * (edge + 1.5), y: level };
  const drawn = [...points.slice(0, -1), end];
  return { id, points: drawn, label: null, mid: midpointOf(drawn).at, tip: { at: end, dx: side } };
}

function placeBracket(bracket: BmBracket, lane: LaneBox, columns: readonly Column[], model: BmModel, row: number, width: number, around: { verticals: readonly { x: number; y0: number; y1: number }[]; taken: readonly Rect[]; low: number; high: number }): BracketBox {
  const { x1, x2 } = bracketExtent(model, columns, bracket);
  const rowTop = lane.bracketTop + row * BOX.bracketRow;
  const labelTop = rowTop + 0.6 * U;
  const height = BM_TEXT.bracket.size + 3;
  const near = around.verticals.filter((v) => v.y1 > labelTop && v.y0 < labelTop + height);
  const fits = (x: number) => !near.some((v) => v.x > x - width / 2 - 3 && v.x < x + width / 2 + 3) && !around.taken.some((rect) => x - width / 2 < rect.x + rect.width + 4 && rect.x < x + width / 2 + 4);
  const wanted = (x1 + x2) / 2;
  let centre = within(wanted, width, around.low, around.high);
  if (!fits(centre)) {
    const tries = [...near.flatMap((v) => [v.x - width / 2 - 4, v.x + width / 2 + 4]), ...around.taken.flatMap((rect) => [rect.x - width / 2 - 5, rect.x + rect.width + width / 2 + 5])].map((x) => within(x, width, around.low, around.high));
    const free = tries.filter((x) => fits(x) && x - width / 2 <= x2 + U && x + width / 2 >= x1 - U).sort((p, q) => Math.abs(p - wanted) - Math.abs(q - wanted));
    centre = free[0] ?? centre;
  }
  const label: Rect = { x: centre - width / 2, y: labelTop + (BM_TEXT.bracket.line - height) / 2, width, height };
  return { id: bracket.id, lane: lane.index, row, x1, x2, lineY: rowTop + 0.5 * U, tickTop: rowTop + 0.5 * U - BOX.bracketTick, label };
}
