import { entries, sceneElement, type Entry } from "./scene.js";

export interface VisualPart {
  label: string;
  type: string;
}

export interface ElementVisual {
  template: string;
  data: unknown;
  steps?: unknown;
}

interface PartKind {
  type: string;
  deep?: readonly string[];
  id?: (entry: Entry) => unknown;
  fallback?: (entry: Entry, data: Entry) => string;
  always?: boolean;
  when?: (steps: unknown) => boolean;
}

const TERM_KEYS = ["num", "den", "terms"] as const;

const PARTS: Readonly<Record<string, Readonly<Record<string, string | PartKind>>>> = {
  pipeline: { stages: "stage", lanes: "lane" },
  sequence: { participants: "participant", messages: "message" },
  anatomy: {
    whole: "whole",
    parts: "part",
    rule: { type: "rule", fallback: () => "rule" },
    "rule.terms": { type: "term", deep: TERM_KEYS, fallback: (term) => termText(term, term) ?? "" },
    stored: "stored",
    total: "total",
    threshold: "threshold",
    decision: "decision",
    ghosts: "ghost",
  },
  "branch-map": {
    branches: "branch",
    "branches.commits": { type: "commit", fallback: (commit, data) => commitText(data, commit.id) },
    chips: "chip",
    brackets: "bracket",
    links: { type: "link", fallback: (link, data) => `${commitText(data, link.from)} → ${commitText(data, link.to)}` },
  },
  chart: { tiles: "tile", plot: "plot", "plot.series": "series", "plot.categories": "category", "plot.thresholds": "threshold" },
  checklist: { asks: "ask", work: "work", risks: "risk" },
  formula: {
    lines: { type: "line", fallback: (line, data) => `line ${listed(data, "lines").indexOf(line) + 1}` },
    "lines.terms": { type: "term", deep: TERM_KEYS, fallback: (term) => termText(term, term) ?? "" },
  },
  "graph-walk": {
    nodes: "node",
    edges: { type: "edge", id: lineId, fallback: (edge, data) => joined(data, "nodes", edge, data.directed === true ? "→" : "–") },
    ghosts: "ghost",
    queue: { type: "queue", id: (queue) => queue.id ?? "queue", fallback: () => "Queue", always: true, when: queued },
  },
  range: { plot: "plot", "plot.bands": { type: "band", fallback: (band) => `${signedText(band.from)} to ${signedText(band.to)}` }, tiles: "tile", comparisons: "comparison", ghosts: "ghost" },
  ruler: { reference: "scale", derived: "scale", rates: "rate", windows: "window", pins: "pin", gaps: { type: "gap", fallback: (gap, data) => joined(data, "pins", gap, "→") } },
  states: { states: "state", transitions: { type: "transition", id: lineId, fallback: (transition, data) => joined(data, "states", transition, "→") } },
  "threshold-rails": { rails: "rail", iterations: "iteration", ghosts: "ghost" },
  timeline: { groups: "group", lanes: "lane", spans: "span", events: "event" },
  tree: { nodes: { type: "node", deep: ["children"] } },
};

const DERIVED: Readonly<Record<string, (data: Entry, id: string, steps: unknown) => VisualPart | null>> = {
  anatomy: figurePart,
  chart: valuePart,
  checklist: linkPart,
  "graph-walk": insidePart,
};

const FIGURES: Readonly<Record<string, string>> = { amount: "amount", price: "unit price", value: "value" };

function words(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function isEntry(value: unknown): value is Entry {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function members(value: unknown): Entry[] {
  return Array.isArray(value) ? entries(value) : isEntry(value) ? [value] : [];
}

function nested(entry: Entry, keys: readonly string[]): Entry[] {
  return keys.flatMap((key) => members(entry[key]).flatMap((inner) => [inner, ...nested(inner, keys)]));
}

function listed(data: Entry, path: string, deep: readonly string[] = []): Entry[] {
  const level = path.split(".").reduce<Entry[]>((outer, key) => outer.flatMap((entry) => members(entry[key])), [data]);
  return level.flatMap((entry) => [entry, ...nested(entry, deep)]);
}

function pair(first: unknown, second: unknown, glue = "->"): string | null {
  return typeof first === "string" && typeof second === "string" ? `${first}${glue}${second}` : null;
}

function lineId(line: Entry): unknown {
  return line.id ?? pair(line.from, line.to);
}

function nameOf(data: Entry, path: string, id: unknown): string {
  return words(listed(data, path).find((entry) => entry.id === id)?.label) ?? String(id);
}

function joined(data: Entry, path: string, line: Entry, arrow: string): string {
  return `${nameOf(data, path, line.from)} ${arrow} ${nameOf(data, path, line.to)}`;
}

function queued(steps: unknown): boolean {
  return entries(steps).some((step) => step.visit !== undefined || step.enqueue !== undefined);
}

function plainNumber(value: number): string {
  const [mantissa = "", exponent] = String(value).split("e");
  if (exponent === undefined) return mantissa;
  const [whole = "", fraction = ""] = mantissa.split(".");
  const digits = `${whole}${fraction}`;
  const shift = Number(exponent) - fraction.length;
  if (shift >= 0) return `${digits}${"0".repeat(shift)}`;
  const point = digits.length + shift;
  return point > 0 ? `${digits.slice(0, point)}.${digits.slice(point)}` : `0.${"0".repeat(-point)}${digits}`;
}

function signedText(value: unknown): string {
  if (typeof value !== "number") return String(value);
  return value < 0 ? `−${plainNumber(-value)}` : plainNumber(value);
}

function commitText(data: Entry, id: unknown): string {
  const commit = listed(data, "branches.commits").find((entry) => entry.id === id);
  if (!commit) return String(id);
  if (typeof commit.count === "number") return words(commit.label) ?? `${String(Math.trunc(commit.count)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} commits`;
  return String(commit.sha ?? id).slice(0, 7);
}

function scripts(term: Entry, base: unknown): string {
  return `${String(base)}${term.sub !== undefined ? `_${String(term.sub)}` : ""}${term.sup !== undefined ? `^${String(term.sup)}` : ""}`;
}

function termText(term: unknown, self: Entry): string | null {
  if (typeof term === "string") return term === "-" ? "−" : term;
  if (!isEntry(term) || (typeof term.id === "string" && term.hidden === true && term !== self)) return null;
  if (term.text !== undefined) return `${scripts(term, term.text)}${term.unit !== undefined ? ` ${String(term.unit)}` : ""}`;
  if (term.sym !== undefined) return scripts(term, term.sym);
  if (term.num !== undefined || term.den !== undefined) return `${sideText(term.num, self)} / ${sideText(term.den, self)}`;
  if (term.terms === undefined) return "";
  const inner = rowText(term.terms, self);
  return term.paren === true ? `(${inner})` : inner;
}

function rowText(terms: unknown, self: Entry): string {
  return (Array.isArray(terms) ? (terms as unknown[]) : []).flatMap((term) => termText(term, self) ?? []).join(" ");
}

function sideText(terms: unknown, self: Entry): string {
  const list = Array.isArray(terms) ? (terms as unknown[]) : [];
  const shown = list.filter((term) => termText(term, self) !== null);
  const only = shown.length === 1 ? shown[0] : undefined;
  const plain = isEntry(only) && (only.text !== undefined || only.sym !== undefined || (only.terms !== undefined && only.paren === true));
  return plain ? rowText(list, self) : `(${rowText(list, self)})`;
}

export function tableElements(data: Entry, steps: unknown): Map<string, VisualPart> {
  const grown = new Map<string, { columns: Entry[]; rows: Entry[] }>();
  for (const step of entries(steps)) {
    for (const entry of entries(step.apply)) {
      if (typeof entry.table !== "string") continue;
      const more = grown.get(entry.table) ?? { columns: [], rows: [] };
      if (isEntry(entry.addColumn)) more.columns.push(entry.addColumn);
      if (isEntry(entry.insert)) more.rows.push(entry.insert);
      grown.set(entry.table, more);
    }
  }
  const found = new Map<string, VisualPart>();
  for (const table of entries(data.tables)) {
    if (typeof table.id !== "string") continue;
    const name = words(table.label) ?? table.id;
    const more = grown.get(table.id) ?? { columns: [], rows: [] };
    const columns = [...entries(table.columns), ...more.columns].flatMap((column) => (typeof column.id === "string" ? [{ id: column.id, label: words(column.label) ?? column.id }] : []));
    const rows = [...entries(table.rows), ...more.rows].flatMap((row) => (typeof row.id === "string" ? [row.id] : []));
    const numbers = new Map<string, number>();
    for (const row of rows) if (!numbers.has(row)) numbers.set(row, numbers.size + 1);
    if (!found.has(table.id)) found.set(table.id, { label: name, type: "table" });
    for (const column of columns) if (!found.has(`${table.id}.${column.id}`)) found.set(`${table.id}.${column.id}`, { label: column.label, type: "column" });
    for (const [row, number] of numbers) if (!found.has(`${table.id}#${row}`)) found.set(`${table.id}#${row}`, { label: `${name} row ${number}`, type: "row" });
    for (const [row, number] of numbers) {
      for (const column of columns) if (!found.has(`${table.id}#${row}.${column.id}`)) found.set(`${table.id}#${row}.${column.id}`, { label: `${name} row ${number}, ${column.label}`, type: "cell" });
    }
  }
  return found;
}

function listedPart(data: Entry, steps: unknown, lists: Readonly<Record<string, string | PartKind>>, id: string): VisualPart | null {
  for (const [path, kind] of Object.entries(lists)) {
    const rule = typeof kind === "string" ? { type: kind } : kind;
    if (rule.when && !rule.when(steps)) continue;
    const found = listed(data, path, rule.deep);
    const entry = (rule.always && found.length === 0 ? [{}] : found).find((candidate) => (rule.id ? rule.id(candidate) : candidate.id) === id);
    if (entry) return { label: words(entry.label) ?? rule.fallback?.(entry, data) ?? id, type: rule.type };
  }
  return null;
}

function figurePart(data: Entry, id: string): VisualPart | null {
  const captions = isEntry(data.captions) ? data.captions : {};
  for (const part of listed(data, "parts")) {
    for (const [field, caption] of Object.entries(FIGURES)) {
      if (pair(part.id, field, ".") === id) return { label: `${nameOf(data, "parts", part.id)}, ${words(captions[field]) ?? caption}`, type: "figure" };
    }
  }
  return null;
}

function valuePart(data: Entry, id: string, steps: unknown): VisualPart | null {
  for (const series of listed(data, "plot.series")) {
    for (const category of listed(data, "plot.categories")) {
      if (pair(series.id, category.id, ".") !== id) continue;
      const values = isEntry(series.values) ? series.values : {};
      const set = typeof values[String(category.id)] === "number" || entries(steps).some((step) => isEntry(step.values) && typeof step.values[id] === "number");
      return set ? { label: `${nameOf(data, "plot.series", series.id)}, ${nameOf(data, "plot.categories", category.id)}`, type: "value" } : null;
    }
  }
  return null;
}

function linkPart(data: Entry, id: string): VisualPart | null {
  for (const work of listed(data, "work")) {
    for (const ask of Array.isArray(work.answers) ? (work.answers as unknown[]) : []) {
      if (pair(ask, work.id) !== id || !listed(data, "asks").some((entry) => entry.id === ask)) continue;
      return { label: `${nameOf(data, "asks", ask)} → ${nameOf(data, "work", work.id)}`, type: "link" };
    }
  }
  return null;
}

function insidePart(data: Entry, id: string, steps: unknown): VisualPart | null {
  for (const holder of [...listed(data, "nodes"), ...listed(data, "edges")]) {
    const inside = holder.inside;
    if (!isEntry(inside) || (inside.template !== "anatomy" && inside.template !== "formula")) continue;
    const found = visualElement({ template: inside.template, data: inside, steps }, id);
    if (found) return found;
  }
  return null;
}

function anyPart(value: unknown, id: string): VisualPart | null {
  if (typeof value !== "object" || value === null) return null;
  if (isEntry(value) && value.id === id) return { label: words(value.label) ?? id, type: "element" };
  for (const inner of Object.values(value)) {
    const found = anyPart(inner, id);
    if (found) return found;
  }
  return null;
}

export function visualElement(visual: ElementVisual | null | undefined, id: string): VisualPart | null {
  if (!visual || !isEntry(visual.data) || id === "") return null;
  const data = visual.data;
  if (visual.template === "flow") return sceneElement(data, id);
  if (visual.template === "table") return tableElements(data, visual.steps).get(id) ?? null;
  const lists = Object.hasOwn(PARTS, visual.template) ? PARTS[visual.template] : undefined;
  if (!lists) return anyPart(data, id);
  return listedPart(data, visual.steps, lists, id) ?? DERIVED[visual.template]?.(data, id, visual.steps) ?? null;
}
