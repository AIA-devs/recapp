import type { Issue } from "./types.js";
import { isRecord } from "./util.js";

interface Limit {
  soft: number;
  hard: number;
}

interface Range extends Limit {
  min: number;
}

const TEXT: Record<string, Limit> = {
  label: { soft: 28, hard: 60 },
  sublabel: { soft: 32, hard: 60 },
  badge: { soft: 12, hard: 24 },
  note: { soft: 200, hard: 400 },
};
const SCENE_TITLE: Limit = { soft: 60, hard: 120 };
const SUMMARY: Limit = { soft: 200, hard: 400 };
const ITEM: Limit = { soft: 28, hard: 60 };
const VALUE: Limit = { soft: 24, hard: 60 };
const DATA_ENTRIES: Limit = { soft: 6, hard: 12 };
const REF_ENTRIES: Limit = { soft: 3, hard: 8 };
const SAY: Limit = { soft: 320, hard: 600 };
const STEP_TITLE: Limit = { soft: 60, hard: 100 };
const PART: Limit = { soft: 32, hard: 60 };
const CALLOUT_TEXT: Limit = { soft: 90, hard: 160 };
const PACKET_LABEL: Limit = { soft: 18, hard: 32 };
const CALLOUTS: Limit = { soft: 3, hard: 6 };
const PACKETS: Limit = { soft: 4, hard: 8 };
const SENTENCES = 3;

const COUNTS: Record<string, Record<string, Limit>> = {
  sequence: { participants: { soft: 6, hard: 10 }, messages: { soft: 14, hard: 40 } },
  pipeline: { stages: { soft: 8, hard: 16 }, lanes: { soft: 3, hard: 5 } },
  table: { tables: { soft: 2, hard: 3 } },
};

export interface LimitReport {
  hard: Issue[];
  soft: Issue[];
}

export function sentences(text: string): number {
  const ends = text.trim().match(/[.!?]+(?=\s+["'(]?[A-Z0-9]|\s*$)/g);
  return Math.max(1, ends ? ends.length : 0);
}

function valueText(value: unknown): string {
  return value === null ? "null" : String(value);
}

class Meter {
  readonly report: LimitReport = { hard: [], soft: [] };

  constructor(readonly text: Record<string, Limit> = TEXT) {}

  length(path: string, value: unknown, limit: Limit, what: string): void {
    if (typeof value !== "string") return;
    if (value.length > limit.hard) this.report.hard.push({ path, message: `${what} is ${value.length} characters; the limit is ${limit.hard}.`, hint: `Shorten it to ${limit.soft} characters or fewer.` });
    else if (value.length > limit.soft) this.report.soft.push({ path, message: `${what} is ${value.length} characters; up to ${limit.soft} reads best.`, hint: "Shorten it, or move the detail into a note." });
  }

  count(path: string, count: number, limit: Limit, what: string): void {
    if (count > limit.hard) this.report.hard.push({ path, message: `${count} ${what}; the limit is ${limit.hard}.`, hint: `Keep it to ${limit.soft} or fewer.` });
    else if (count > limit.soft) this.report.soft.push({ path, message: `${count} ${what}; up to ${limit.soft} reads best.`, hint: "Leave out what the story does not need, merge, or split the story." });
  }

  range(path: string, count: number, limit: Range, what: string): void {
    if (count > limit.hard) this.count(path, count, limit, what);
    else if (count < limit.min) this.report.soft.push({ path, message: `${count} ${what}; ${limit.min} to ${limit.soft} reads best.`, hint: "A picture with this few is often better told by another template or folded into another visual." });
    else this.count(path, count, limit, what);
  }

  object(value: Record<string, unknown>, path: string): void {
    for (const [key, limit] of Object.entries(this.text)) this.length(`${path}.${key}`, value[key], limit, `The ${key}`);
    if (isRecord(value.data)) {
      this.count(`${path}.data`, Object.keys(value.data).length, DATA_ENTRIES, "entries in data");
      for (const [key, item] of Object.entries(value.data)) this.length(`${path}.data.${key}`, valueText(item), VALUE, "A data value");
    }
    if (Array.isArray(value.ref)) this.count(`${path}.ref`, value.ref.length, REF_ENTRIES, "entries in ref");
    if (isRecord(value.cells)) for (const [key, item] of Object.entries(value.cells)) this.length(`${path}.cells.${key}`, valueText(item), VALUE, "A cell value");
  }
}

function walkObjects(value: unknown, path: string, meter: Meter): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkObjects(item, `${path}[${index}]`, meter));
    return;
  }
  if (!isRecord(value)) return;
  if (path !== "" && ("id" in value || "from" in value)) meter.object(value, path);
  for (const [key, item] of Object.entries(value)) {
    if (path === "" && ["steps", "title", "summary", "item"].includes(key)) continue;
    if (Array.isArray(item) || (["inside", "plot", "screen"].includes(key) && isRecord(item))) walkObjects(item, path ? `${path}.${key}` : key, meter);
  }
}

function flowLevel(level: Record<string, unknown>, path: string, depth: number, meter: Meter, total: { nodes: number; depth: number }): void {
  const nodes = Array.isArray(level.nodes) ? level.nodes : [];
  const edges = Array.isArray(level.edges) ? level.edges : [];
  const groups = Array.isArray(level.groups) ? level.groups : [];
  meter.count(`${path}nodes`, nodes.length, { soft: 12, hard: 30 }, "nodes on one level");
  meter.count(`${path}edges`, edges.length, { soft: 16, hard: 60 }, "edges on one level");
  meter.count(`${path}groups`, groups.length, { soft: 4, hard: 8 }, "groups on one level");
  total.nodes += nodes.length;
  total.depth = Math.max(total.depth, depth);
  nodes.forEach((node, index) => {
    if (isRecord(node) && isRecord(node.inside)) flowLevel(node.inside, `${path}nodes[${index}].inside.`, depth + 1, meter, total);
  });
}

function tableSizes(scene: Record<string, unknown>, meter: Meter): void {
  const tables = Array.isArray(scene.tables) ? scene.tables : [];
  const steps = Array.isArray(scene.steps) ? scene.steps : [];
  tables.forEach((table, index) => {
    if (!isRecord(table) || typeof table.id !== "string") return;
    let rows = Array.isArray(table.rows) ? table.rows.length : 0;
    let columns = Array.isArray(table.columns) ? table.columns.length : 0;
    for (const step of steps) {
      if (!isRecord(step) || !Array.isArray(step.apply)) continue;
      for (const entry of step.apply) {
        if (!isRecord(entry) || entry.table !== table.id) continue;
        if (entry.insert !== undefined) rows++;
        if (entry.addColumn !== undefined) columns++;
      }
    }
    meter.count(`tables[${index}].rows`, rows, { soft: 8, hard: 30 }, "rows, counting inserted ones");
    meter.count(`tables[${index}].columns`, columns, { soft: 6, hard: 12 }, "columns, counting added ones");
  });
}

function stepLimits(step: Record<string, unknown>, path: string, meter: Meter): void {
  meter.length(`${path}.say`, step.say, SAY, "The narration");
  if (typeof step.say === "string" && sentences(step.say) > SENTENCES) {
    meter.report.soft.push({ path: `${path}.say`, message: `The narration has ${sentences(step.say)} sentences; one to three can be spoken in one beat.`, hint: "Split the step, or move the detail into a callout or a note." });
  }
  meter.length(`${path}.title`, step.title, STEP_TITLE, "The step title");
  meter.length(`${path}.part`, step.part, PART, "The chapter title");
  if (Array.isArray(step.callout)) {
    meter.count(`${path}.callout`, step.callout.length, CALLOUTS, "callouts in one step");
    step.callout.forEach((callout, index) => {
      if (isRecord(callout)) meter.length(`${path}.callout[${index}].text`, callout.text, CALLOUT_TEXT, "A callout");
    });
  }
  if (Array.isArray(step.send)) {
    meter.count(`${path}.send`, step.send.length, PACKETS, "packets in one step");
    step.send.forEach((packet, index) => {
      if (isRecord(packet)) meter.length(`${path}.send[${index}].label`, packet.label, PACKET_LABEL, "A packet label");
    });
  }
  if (isRecord(step.set)) {
    for (const [id, patch] of Object.entries(step.set)) {
      if (!isRecord(patch)) continue;
      for (const [key, limit] of Object.entries(meter.text)) if (key !== "note") meter.length(`${path}.set.${id}.${key}`, patch[key], limit, `The ${key}`);
    }
  }
  if (Array.isArray(step.apply)) {
    step.apply.forEach((entry, index) => {
      if (!isRecord(entry)) return;
      const cells = isRecord(entry.cells) ? entry.cells : isRecord(entry.insert) && isRecord(entry.insert.cells) ? entry.insert.cells : null;
      if (cells) for (const [key, item] of Object.entries(cells)) meter.length(`${path}.apply[${index}].cells.${key}`, valueText(item), VALUE, "A cell value");
      if (isRecord(entry.addColumn)) meter.object(entry.addColumn, `${path}.apply[${index}].addColumn`);
      if (entry.fill !== undefined) meter.length(`${path}.apply[${index}].fill`, valueText(entry.fill), VALUE, "A cell value");
    });
  }
}

const STATES_TEXT = { label: { soft: 16, hard: 60 }, sublabel: { soft: 20, hard: 60 }, item: { soft: 16, hard: 60 }, tag: { soft: 12, hard: 24 } };
const TREE_LOOK_TEXT = { label: { soft: 20, hard: 60 }, sublabel: { soft: 20, hard: 60 } };

function textLimits(template: string, scene: Record<string, unknown>): Record<string, Limit> {
  if (template === "states") return { ...TEXT, label: STATES_TEXT.label, sublabel: STATES_TEXT.sublabel };
  if (template === "tree" && scene.look === "tree") return { ...TEXT, ...TREE_LOOK_TEXT };
  return TEXT;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stepsOf(scene: Record<string, unknown>): [Record<string, unknown>, string][] {
  return list(scene.steps).flatMap((step, index): [Record<string, unknown>, string][] => (isRecord(step) ? [[step, `steps[${index}]`]] : []));
}

function perStep(scene: Record<string, unknown>, meter: Meter, field: string, limit: Limit, what: string, size: (value: unknown) => number): void {
  for (const [step, path] of stepsOf(scene)) if (step[field] !== undefined && step[field] !== null) meter.count(`${path}.${field}`, size(step[field]), limit, what);
}

function keys(value: unknown): number {
  return isRecord(value) ? Object.keys(value).length : 0;
}

function length(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function expandTabs(line: string): number {
  let column = 0;
  for (const char of line) column = char === "\t" ? column + 4 - (column % 4) : column + 1;
  return column;
}

function codePane(pane: Record<string, unknown>, path: string, meter: Meter): void {
  let lines = 0;
  let blocks = 0;
  let folds = 0;
  const walk = (entries: unknown, entriesPath: string, depth: number): number => {
    let count = 0;
    list(entries).forEach((entry, index) => {
      const entryPath = `${entriesPath}[${index}]`;
      if (typeof entry === "string" || (isRecord(entry) && typeof entry.text === "string")) {
        const text = typeof entry === "string" ? entry : String((entry as Record<string, unknown>).text);
        count++;
        const width = expandTabs(text);
        if (width > 120) meter.report.hard.push({ path: entryPath, message: `A line of code is ${width} characters wide; the limit is 120.`, hint: "Break the line as the code would, or fold what the story does not need." });
        else if (width > 80) meter.report.soft.push({ path: entryPath, message: `A line of code is ${width} characters wide; up to 80 reads best.`, hint: "Break the line as the code would, or shorten what the story does not need with a fold." });
      } else if (isRecord(entry) && Array.isArray(entry.lines)) {
        blocks++;
        if (depth >= 2) meter.report.hard.push({ path: entryPath, message: "Blocks are nested more than two deep; the limit is 2.", hint: "A block inside a block holds no block." });
        const inner = walk(entry.lines, `${entryPath}.lines`, depth + 1);
        meter.count(`${entryPath}.lines`, inner, { soft: 12, hard: 40 }, "lines in one block, inner blocks included");
        count += inner;
      } else if (isRecord(entry) && entry.skip !== undefined) {
        folds++;
      }
    });
    return count;
  };
  lines = walk(pane.lines, `${path}.lines`, 0);
  meter.count(`${path}.lines`, lines, { soft: 30, hard: 80 }, "lines in one pane, folds not counted");
  meter.count(`${path}.lines`, blocks, { soft: 4, hard: 12 }, "blocks in one pane");
  meter.count(`${path}.lines`, folds, { soft: 2, hard: 6 }, "folds in one pane");
}

interface Contents {
  place: Map<string, string>;
  lists: Map<string, string[]>;
}

function bucketContents(scene: Record<string, unknown>): { states: Contents[]; capacity: Map<string, number>[] } {
  const lists = new Map<string, string[]>();
  const capacity = new Map<string, number>();
  const definition = new Map<string, number>();
  for (const bucket of list(scene.buckets)) {
    if (!isRecord(bucket) || typeof bucket.id !== "string") continue;
    lists.set(bucket.id, list(bucket.holds).filter((item): item is string => typeof item === "string"));
    if (typeof bucket.capacity === "number") {
      capacity.set(bucket.id, bucket.capacity);
      definition.set(bucket.id, bucket.capacity);
    }
  }
  const snapshot = (): Contents => {
    const place = new Map<string, string>();
    for (const [bucket, items] of lists) items.forEach((item, index) => place.set(item, `${bucket}#${index}`));
    return { place, lists: new Map([...lists].map(([bucket, items]) => [bucket, [...items]])) };
  };
  const states = [snapshot()];
  const capacities = [new Map(capacity)];
  for (const [step] of stepsOf(scene)) {
    if (isRecord(step.holds)) {
      const named = new Set(Object.values(step.holds).flatMap((items) => list(items).filter((item): item is string => typeof item === "string")));
      for (const [bucket, items] of lists) if (!(bucket in step.holds)) lists.set(bucket, items.filter((item) => !named.has(item)));
      for (const [bucket, items] of Object.entries(step.holds)) lists.set(bucket, list(items).filter((item): item is string => typeof item === "string"));
    }
    if (isRecord(step.capacity)) {
      for (const [bucket, value] of Object.entries(step.capacity)) {
        if (typeof value === "number") capacity.set(bucket, value);
        else if (definition.has(bucket)) capacity.set(bucket, definition.get(bucket) as number);
        else capacity.delete(bucket);
      }
    }
    states.push(snapshot());
    capacities.push(new Map(capacity));
  }
  return { states, capacity: capacities };
}

function treeNodes(scene: Record<string, unknown>, meter: Meter): void {
  let total = 0;
  const perDepth = new Map<number, number>();
  const walk = (nodes: unknown, path: string, depth: number): void => {
    const items = list(nodes);
    if (depth > 0) meter.count(path, items.length, { soft: 8, hard: 24 }, "children of one node");
    items.forEach((node, index) => {
      if (!isRecord(node)) return;
      total++;
      perDepth.set(depth, (perDepth.get(depth) ?? 0) + 1);
      if (depth > 8) meter.report.hard.push({ path: `${path}[${index}]`, message: `A node at depth ${depth}; the limit is 8.` });
      else if (depth > 4) meter.report.soft.push({ path: `${path}[${index}]`, message: `A node at depth ${depth}; up to 4 reads best.`, hint: "Start the tree lower down, or fold the deep part into its parent." });
      walk(node.children, `${path}[${index}].children`, depth + 1);
    });
  };
  meter.count("nodes", list(scene.nodes).length, { soft: 3, hard: 10 }, "roots");
  walk(scene.nodes, "nodes", 0);
  meter.count("nodes", total, { soft: 30, hard: 80 }, "nodes in the tree, all depths, hidden ones included");
  if (scene.look === "tree") for (const [depth, count] of perDepth) meter.count("nodes", count, { soft: 5, hard: 16 }, `nodes at depth ${depth} in the tree look`);
}

function layoutRegions(scene: Record<string, unknown>, meter: Meter): void {
  let total = 0;
  let modals = 0;
  const walk = (region: Record<string, unknown>, path: string, depth: number): void => {
    total++;
    if (region.kind === "modal") modals++;
    if (depth > 6) meter.report.hard.push({ path, message: `A region at depth ${depth}; the limit is 6.` });
    else if (depth > 4) meter.report.soft.push({ path, message: `A region at depth ${depth}; up to 4 reads best.`, hint: "Draw the part of the screen the work is about, not the whole page." });
    const children = list(region.children);
    meter.count(`${path}.children`, children.length, region.arrange === "stack" ? { soft: 3, hard: 6 } : { soft: 6, hard: 12 }, region.arrange === "stack" ? "children of one stack" : "children of one region");
    children.forEach((child, index) => {
      if (isRecord(child)) walk(child, `${path}.children[${index}]`, depth + 1);
    });
  };
  if (isRecord(scene.screen)) walk(scene.screen, "screen", 0);
  meter.count("screen", total, { soft: 24, hard: 60 }, "regions, all depths, hidden ones included");
  meter.count("screen", modals, { soft: 2, hard: 4 }, "modals");
}

function tickStep(unit: unknown, top: number): number {
  const target = top / 8;
  const fixed = unit === "min" ? [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720] : unit === "h" ? [0.25, 0.5, 1, 2, 3, 6, 12] : [];
  const base = unit === "min" ? 1440 : unit === "h" ? 24 : 1;
  for (const step of fixed) if (step >= target - 1e-12) return step;
  const scaled = target / base;
  const exponent = Math.floor(Math.log10(scaled));
  for (let k = fixed.length > 0 ? Math.max(0, exponent - 1) : exponent - 1; ; k++) {
    for (const m of [1, 2, 5]) {
      const step = base * m * 10 ** k;
      if (step >= target * (1 - 1e-12)) return step;
    }
  }
}

function timelineSpans(scene: Record<string, unknown>, meter: Meter): void {
  type Times = Record<string, number>;
  const definition = new Map<string, Times>();
  for (const span of list(scene.spans)) if (isRecord(span) && typeof span.id === "string" && typeof span.start === "number" && typeof span.end === "number") definition.set(span.id, { start: span.start, end: span.end });
  for (const event of list(scene.events)) if (isRecord(event) && typeof event.id === "string" && typeof event.time === "number") definition.set(event.id, { time: event.time });
  const current = new Map([...definition].map(([id, times]) => [id, { ...times }]));
  const states: Map<string, Times>[] = [new Map([...current].map(([id, times]) => [id, { ...times }]))];
  let top = 0;
  for (const [step] of stepsOf(scene)) {
    if (typeof step.now === "number") top = Math.max(top, step.now);
    if (isRecord(step.times)) {
      for (const [id, patch] of Object.entries(step.times)) {
        const before = definition.get(id);
        if (!before) continue;
        if (patch === null) current.set(id, { ...before });
        else if (isRecord(patch)) current.set(id, { ...(current.get(id) ?? before), ...Object.fromEntries(Object.entries(patch).filter((entry): entry is [string, number] => typeof entry[1] === "number")) });
      }
    }
    states.push(new Map([...current].map(([id, times]) => [id, { ...times }])));
  }
  for (const state of states) for (const times of state.values()) top = Math.max(top, times.end ?? times.time ?? 0);
  if (top <= 0) return;
  const step = tickStep(scene.unit, top);
  const axis = Math.ceil(top / step - 1e-9) * step;
  const short = new Map<string, number>();
  states.forEach((state, index) => {
    for (const [id, times] of state) {
      if (times.start === undefined || times.end === undefined || short.has(id)) continue;
      if (times.end - times.start < axis / 100) short.set(id, index - 1);
    }
  });
  for (const [id, at] of short) meter.report.soft.push({ path: "spans", message: `Span "${id}" is shorter than a hundredth of the axis (${axis} ${String(scene.unit)}) at step ${at}, and will be hard to see.`, hint: "Leave the span out, merge it with its neighbour, or tell its time in a note or a badge." });
}

function stateLayers(scene: Record<string, unknown>, meter: Meter): void {
  const states = list(scene.states).flatMap((state) => (isRecord(state) && typeof state.id === "string" ? [state.id] : []));
  if (states.length === 0) return;
  const root = typeof scene.start === "string" && states.includes(scene.start) ? scene.start : (states[0] as string);
  const next = new Map<string, string[]>();
  for (const transition of list(scene.transitions)) {
    if (!isRecord(transition) || typeof transition.from !== "string" || typeof transition.to !== "string") continue;
    next.set(transition.from, [...(next.get(transition.from) ?? []), transition.to]);
  }
  const layer = new Map<string, number>([[root, 0]]);
  const queue = [root];
  for (let index = 0; index < queue.length; index++) {
    const state = queue[index] as string;
    for (const to of next.get(state) ?? []) {
      if (!layer.has(to) && states.includes(to)) {
        layer.set(to, (layer.get(state) ?? 0) + 1);
        queue.push(to);
      }
    }
  }
  const reached = Math.max(...layer.values()) + 1;
  const unreached = states.filter((state) => !layer.has(state));
  const sizes = Array.from({ length: reached }, (_, index) => [...layer.values()].filter((value) => value === index).length);
  if (unreached.length > 0) sizes.push(unreached.length);
  const down = scene.direction === "down";
  const reads = down ? "reads down" : "reads to the right";
  const most = down ? { layers: 6, states: 3 } : { layers: 4, states: 5 };
  if (sizes.length > most.layers) meter.report.soft.push({ path: "states", message: `${sizes.length} layers of states, counted in transitions from the start, in a picture that ${reads}; up to ${most.layers} reads best.`, hint: down ? "Leave out states the story does not need." : 'Leave out states the story does not need, or let the picture read down with "direction": "down".' });
  sizes.forEach((count, index) => {
    if (count > most.states) meter.report.soft.push({ path: "states", message: `${count} states in layer ${index + 1}, at the same number of transitions from the start, in a picture that ${reads}; up to ${most.states} reads best.`, hint: down ? 'Leave out states the story does not need, or let the picture read to the right with "direction": "right".' : "Leave out states the story does not need." });
  });
}

const TEMPLATE_LIMITS: Record<string, (scene: Record<string, unknown>, meter: Meter) => void> = {
  states(scene, meter) {
    stateLayers(scene, meter);
    meter.range("states", list(scene.states).length, { min: 3, soft: 8, hard: 20 }, "states");
    meter.count("transitions", list(scene.transitions).length, { soft: 14, hard: 40 }, "transitions");
    perStep(scene, meter, "via", { soft: 4, hard: 8 }, "transitions in one via", length);
    for (const [step, path] of stepsOf(scene)) meter.length(`${path}.tag`, step.tag, STATES_TEXT.tag, "The tag");
  },
  timeline(scene, meter) {
    meter.count("lanes", list(scene.lanes).length, { soft: 8, hard: 16 }, "lanes");
    meter.count("groups", list(scene.groups).length, { soft: 3, hard: 4 }, "groups");
    meter.count("spans", list(scene.spans).length, { soft: 16, hard: 40 }, "spans");
    meter.count("events", list(scene.events).length, { soft: 6, hard: 16 }, "events");
    const perLane = new Map<string, number>();
    for (const span of list(scene.spans)) if (isRecord(span) && typeof span.lane === "string") perLane.set(span.lane, (perLane.get(span.lane) ?? 0) + 1);
    for (const [lane, count] of perLane) meter.count("spans", count, { soft: 4, hard: 12 }, `spans in lane ${lane}`);
    perStep(scene, meter, "times", { soft: 6, hard: 40 }, "entries in times in one step", keys);
    timelineSpans(scene, meter);
  },
  chart(scene, meter) {
    meter.count("tiles", list(scene.tiles).length, { soft: 4, hard: 6 }, "tiles");
    list(scene.tiles).forEach((tile, index) => {
      if (isRecord(tile)) meter.length(`tiles[${index}].unit`, tile.unit, { soft: 6, hard: 12 }, "The unit");
    });
    const plot = scene.plot;
    if (isRecord(plot)) {
      meter.length("plot.unit", plot.unit, { soft: 6, hard: 12 }, "The unit");
      meter.count("plot.series", list(plot.series).length, { soft: plot.stacked === true ? 3 : 2, hard: 3 }, "series");
      meter.count("plot.categories", list(plot.categories).length, plot.kind === "line" ? { soft: 12, hard: 24 } : { soft: 8, hard: 16 }, `categories on a ${plot.kind === "line" ? "line" : "bar"} plot`);
      meter.count("plot.thresholds", list(plot.thresholds).length, { soft: 2, hard: 4 }, "thresholds");
    }
    perStep(scene, meter, "values", { soft: 8, hard: 48 }, "entries in values in one step", keys);
  },
  code(scene, meter) {
    meter.count("panes", list(scene.panes).length, { soft: 2, hard: 3 }, "panes");
    list(scene.panes).forEach((pane, index) => {
      if (isRecord(pane)) codePane(pane, `panes[${index}]`, meter);
    });
  },
  checklist(scene, meter) {
    meter.count("asks", list(scene.asks).length, { soft: 7, hard: 20 }, "asks");
    meter.count("work", list(scene.work).length, { soft: 8, hard: 24 }, "work items");
    meter.count("risks", list(scene.risks).length, { soft: 4, hard: 8 }, "risks");
    for (const key of ["asks", "work", "risks"]) {
      list(scene[key]).forEach((item, index) => {
        if (!isRecord(item)) return;
        const path = `${key}[${index}]`;
        meter.count(`${path}.details`, length(item.details), { soft: 2, hard: 3 }, "details of one item");
        list(item.details).forEach((detail, detailIndex) => meter.length(`${path}.details[${detailIndex}]`, detail, { soft: 48, hard: 100 }, "A detail"));
        meter.length(`${path}.outcome`, item.outcome, { soft: 48, hard: 100 }, "The outcome");
        if (key === "work") meter.count(`${path}.answers`, length(item.answers), { soft: 3, hard: 8 }, "asks one work item answers");
        if (key === "risks") meter.count(`${path}.about`, length(item.about), { soft: 2, hard: 6 }, "entries in about");
      });
    }
  },
  schema(scene, meter) {
    meter.range("entities", list(scene.entities).length, { min: 2, soft: 6, hard: 12 }, "entities");
    meter.count("relations", list(scene.relations).length, { soft: 8, hard: 30 }, "relations");
    list(scene.entities).forEach((entity, index) => {
      if (!isRecord(entity)) return;
      meter.count(`entities[${index}].fields`, length(entity.fields), { soft: 8, hard: 24 }, "fields in one entity, hidden ones included");
      list(entity.fields).forEach((field, fieldIndex) => {
        if (isRecord(field)) meter.length(`entities[${index}].fields[${fieldIndex}].type`, field.type, { soft: 24, hard: 40 }, "The type");
      });
    });
    const ends = new Map<string, number>();
    for (const relation of list(scene.relations)) {
      if (!isRecord(relation)) continue;
      for (const end of [relation.from, relation.to]) if (typeof end === "string") ends.set(end, (ends.get(end) ?? 0) + 1);
    }
    for (const [end, count] of ends) meter.count("relations", count, { soft: 3, hard: 6 }, `relations ending at ${end}`);
    perStep(scene, meter, "alter", { soft: 4, hard: 30 }, "entries in alter in one step", keys);
  },
  tree(scene, meter) {
    treeNodes(scene, meter);
    for (const [step, path] of stepsOf(scene)) {
      const count = length(step.expand) + length(step.collapse);
      if (count > 0) meter.count(path, count, { soft: 3, hard: 20 }, "ids in expand and collapse of one step");
    }
  },
  buckets(scene, meter) {
    meter.range("buckets", list(scene.buckets).length, { min: 2, soft: 5, hard: 8 }, "buckets");
    meter.count("items", list(scene.items).length, { soft: 16, hard: 40 }, "items");
    const { states, capacity } = bucketContents(scene);
    const steps = stepsOf(scene);
    list(scene.buckets).forEach((bucket, index) => {
      if (!isRecord(bucket) || typeof bucket.id !== "string") return;
      const id = bucket.id;
      let slots = 1;
      states.forEach((state, stateIndex) => {
        const step = stateIndex > 0 ? steps[stateIndex - 1]?.[0] : undefined;
        const passing = step && isRecord(step.via) ? Object.values(step.via).filter((buckets) => list(buckets).includes(id)).length : 0;
        slots = Math.max(slots, capacity[stateIndex]?.get(id) ?? 0, (state.lists.get(id)?.length ?? 0) + passing);
      });
      meter.count(`buckets[${index}]`, slots, { soft: 8, hard: 16 }, `slots of bucket ${id}`);
    });
    steps.forEach(([step, path], index) => {
      const before = states[index]?.place ?? new Map<string, string>();
      const after = states[index + 1]?.place ?? new Map<string, string>();
      const via = isRecord(step.via) ? step.via : {};
      const moving = new Set([...before.keys(), ...after.keys()].filter((item) => before.get(item) !== after.get(item) || item in via));
      if (moving.size > 0) meter.count(path, moving.size, { soft: 6, hard: 40 }, "items that move, enter or leave in one step");
      if (isRecord(step.holds)) meter.count(`${path}.holds`, keys(step.holds), { soft: 3, hard: 8 }, "entries in holds in one step");
      for (const [item, buckets] of Object.entries(via)) meter.count(`${path}.via.${item}`, length(buckets), { soft: 1, hard: 3 }, "buckets in one via list");
    });
  },
  layout(scene, meter) {
    layoutRegions(scene, meter);
  },
};

export function measureLimits(scene: unknown): LimitReport {
  if (!isRecord(scene)) return { hard: [], soft: [] };
  const template = typeof scene.template === "string" ? scene.template : "";
  const meter = new Meter(textLimits(template, scene));
  meter.length("title", scene.title, SCENE_TITLE, "The title");
  meter.length("summary", scene.summary, SUMMARY, "The summary");
  meter.length("item", scene.item, template === "states" ? STATES_TEXT.item : ITEM, "The item");
  walkObjects(scene, "", meter);
  TEMPLATE_LIMITS[template]?.(scene, meter);
  if (template === "flow") {
    const total = { nodes: 0, depth: 0 };
    flowLevel(scene, "", 0, meter, total);
    meter.count("nodes", total.nodes, { soft: 30, hard: 80 }, "nodes in the scene, all levels");
    if (total.depth > 2) meter.report.hard.push({ path: "nodes", message: `inside is nested ${total.depth} levels deep; the limit is 2.` });
    else if (total.depth > 1) meter.report.soft.push({ path: "nodes", message: `inside is nested ${total.depth} levels deep; one level reads best.` });
  }
  for (const [key, limit] of Object.entries(COUNTS[template] ?? {})) {
    if (Array.isArray(scene[key])) meter.count(key, (scene[key] as unknown[]).length, limit, key);
  }
  if (template === "table") tableSizes(scene, meter);
  const steps = Array.isArray(scene.steps) ? scene.steps : [];
  if (steps.length > 24) meter.report.hard.push({ path: "steps", message: `${steps.length} steps; the limit is 24.` });
  else if (steps.length > 10 || (steps.length > 0 && steps.length < 4)) meter.report.soft.push({ path: "steps", message: `${steps.length} steps; 4 to 10 is recommended.`, hint: steps.length > 10 ? "Merge steps that make the same point, or split the story into two visuals." : "One beat per idea; a story usually needs at least four." });
  steps.forEach((step, index) => {
    if (isRecord(step)) stepLimits(step, `steps[${index}]`, meter);
  });
  return meter.report;
}
