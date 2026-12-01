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

const PARTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  pipeline: { stages: "stage", lanes: "lane" },
  sequence: { participants: "participant", messages: "message" },
};

function words(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function isEntry(value: unknown): value is Entry {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

function listedPart(data: Entry, lists: Readonly<Record<string, string>>, id: string): VisualPart | null {
  for (const [key, type] of Object.entries(lists)) {
    const entry = entries(data[key]).find((candidate) => candidate.id === id);
    if (entry) return { label: words(entry.label) ?? id, type };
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
  const lists = PARTS[visual.template];
  return lists ? listedPart(data, lists, id) : anyPart(data, id);
}
