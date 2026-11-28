import type { Scene } from "../types.js";
import { isRecord } from "../util.js";

type Cell = string | number | boolean | null;

interface TableState {
  id: string;
  label: string;
  columns: { id: string; label: string; mark: string | null; removed: boolean }[];
  rows: { id: string; cells: Record<string, Cell>; mark: string | null; deleted: boolean }[];
}

function text(value: unknown): string {
  return value === null ? "null" : String(value);
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function labelOf(scene: Scene): Map<string, string> {
  const labels = new Map<string, string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (!isRecord(value)) return;
    if (typeof value.id === "string" && typeof value.label === "string") labels.set(value.id, value.label);
    for (const [key, item] of Object.entries(value)) if (key !== "steps") walk(item);
  };
  walk(scene);
  return labels;
}

function initialTables(scene: Scene): TableState[] {
  return (Array.isArray(scene.tables) ? scene.tables : []).filter(isRecord).map((table) => ({
    id: String(table.id),
    label: String(table.label ?? table.id),
    columns: (Array.isArray(table.columns) ? table.columns : []).filter(isRecord).map((column) => ({ id: String(column.id), label: String(column.label ?? column.id), mark: typeof column.change === "string" ? column.change : null, removed: false })),
    rows: (Array.isArray(table.rows) ? table.rows : []).filter(isRecord).map((row) => ({ id: String(row.id), cells: isRecord(row.cells) ? (row.cells as Record<string, Cell>) : {}, mark: typeof row.change === "string" ? row.change : null, deleted: false })),
  }));
}

function applyStep(tables: TableState[], apply: unknown): string[] {
  const changes: string[] = [];
  for (const entry of Array.isArray(apply) ? apply : []) {
    if (!isRecord(entry)) continue;
    const table = tables.find((item) => item.id === entry.table);
    if (!table) continue;
    if (isRecord(entry.insert)) {
      table.rows.push({ id: String(entry.insert.id), cells: isRecord(entry.insert.cells) ? (entry.insert.cells as Record<string, Cell>) : {}, mark: "added", deleted: false });
      changes.push(`insert ${table.label} row ${String(entry.insert.id)}`);
    }
    if (typeof entry.update === "string") {
      const row = table.rows.find((item) => item.id === entry.update);
      if (row && isRecord(entry.cells)) {
        for (const [key, value] of Object.entries(entry.cells)) {
          changes.push(`update ${table.label} row ${row.id} ${key}: ${text(row.cells[key] ?? "")} → ${text(value)}`);
          row.cells[key] = value as Cell;
        }
      }
    }
    if (typeof entry.delete === "string") {
      const row = table.rows.find((item) => item.id === entry.delete);
      if (row) {
        row.deleted = true;
        row.mark = "removed";
        changes.push(`delete ${table.label} row ${row.id}`);
      }
    }
    if (isRecord(entry.addColumn)) {
      table.columns.push({ id: String(entry.addColumn.id), label: String(entry.addColumn.label ?? entry.addColumn.id), mark: "added", removed: false });
      if (entry.fill !== undefined) for (const row of table.rows) row.cells[String(entry.addColumn.id)] = entry.fill as Cell;
      changes.push(`add column ${String(entry.addColumn.id)} to ${table.label}${entry.fill !== undefined ? `, filled with ${text(entry.fill)}` : ""}`);
    }
    if (typeof entry.removeColumn === "string") {
      const column = table.columns.find((item) => item.id === entry.removeColumn);
      if (column) {
        column.removed = true;
        column.mark = "removed";
        changes.push(`remove column ${column.id} from ${table.label}`);
      }
    }
  }
  return changes;
}

function renderTable(table: TableState): string {
  const header = table.columns.map((column) => `${column.label}${column.mark ? ` [${column.mark}]` : ""}`).join(" | ");
  const rows = table.rows.map((row) => `${table.columns.map((column) => (column.id in row.cells ? text(row.cells[column.id]) : "")).join(" | ")}${row.mark ? `   [${row.mark}]` : ""}`);
  return [`${table.label}: ${header}`, ...rows.map((row) => `  ${row}`)].join("\n");
}

export function describeSteps(scene: Scene): string[] {
  const labels = labelOf(scene);
  const name = (id: string): string => labels.get(id) ?? id;
  const template = scene.template;
  const messages = (Array.isArray(scene.messages) ? scene.messages : []).filter(isRecord);
  const stages = (Array.isArray(scene.stages) ? scene.stages : []).filter(isRecord);
  const tables = initialTables(scene);
  const patches = new Map<string, Record<string, unknown>>();
  const marks = new Map<string, string>();
  const hidden = new Set<string>();
  let cursor = -1;
  const out: string[] = [];
  scene.steps.forEach((raw) => {
    const step = isRecord(raw) ? raw : {};
    const lines: string[] = [];
    for (const id of list(step.show)) hidden.delete(id);
    for (const id of list(step.hide)) hidden.add(id);
    if (isRecord(step.set)) {
      for (const [id, patch] of Object.entries(step.set)) {
        if (!isRecord(patch)) continue;
        const merged = { ...(patches.get(id) ?? {}), ...patch };
        patches.set(id, Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null)));
      }
    }
    if (isRecord(step.mark)) for (const [id, mark] of Object.entries(step.mark)) marks.set(id, String(mark));
    if (template === "sequence") {
      if (step.at === "start") cursor = -1;
      else if (step.at === "end") cursor = messages.length - 1;
      else if (typeof step.at === "string") cursor = messages.findIndex((message) => message.id === step.at);
      const drawn = messages.slice(0, cursor + 1);
      lines.push(drawn.length === 0 ? "No messages drawn yet." : `Messages drawn (${drawn.length} of ${messages.length}):`);
      drawn.forEach((message, index) => {
        const mark = marks.get(String(message.id)) ?? (typeof message.change === "string" ? message.change : "");
        lines.push(`  ${index + 1}. ${name(String(message.from))} → ${name(String(message.to))}: ${String(message.label)}${message.style === "reply" ? " (reply)" : message.style === "async" ? " (async)" : ""}${mark && mark !== "none" ? ` [${mark}]` : ""}`);
      });
    }
    if (template === "pipeline") {
      if (step.at === "start") cursor = -1;
      else if (step.at === "end") cursor = stages.length;
      else if (typeof step.at === "string") cursor = stages.findIndex((stage) => stage.id === step.at);
      const where = cursor < 0 ? "before the first stage" : cursor >= stages.length ? "past the last stage" : `at ${name(String(stages[cursor]?.id))}`;
      lines.push(`The item is ${where}.`);
      stages.forEach((stage, index) => {
        const derived = index < cursor ? "ok" : index === cursor ? "active" : "idle";
        const patch = patches.get(String(stage.id)) ?? {};
        const status = typeof patch.status === "string" ? patch.status : derived;
        lines.push(`  ${String(stage.label)}: ${status}${typeof patch.badge === "string" ? `, badge "${patch.badge}"` : ""}`);
      });
    }
    if (template === "table") {
      const changes = applyStep(tables, step.apply);
      if (changes.length > 0) lines.push(`Changes: ${changes.join("; ")}.`);
      for (const table of tables) if (!hidden.has(table.id)) lines.push(renderTable(table));
    }
    if (template !== "pipeline") {
      const statuses = [...patches.entries()].filter(([, patch]) => Object.keys(patch).length > 0).map(([id, patch]) => `${name(id)}: ${Object.entries(patch).map(([key, value]) => `${key} ${text(value)}`).join(", ")}`);
      if (statuses.length > 0) lines.push(`Set: ${statuses.join("; ")}.`);
    }
    const focus = list(step.focus);
    if (focus.length > 0) lines.push(`In focus: ${focus.map(name).join(", ")}.`);
    const pulse = list(step.pulse);
    if (pulse.length > 0) lines.push(`Pulsing: ${pulse.map(name).join(", ")}.`);
    if (Array.isArray(step.callout)) for (const callout of step.callout.filter(isRecord)) lines.push(`Callout on ${name(String(callout.at))}: "${String(callout.text)}".`);
    if (Array.isArray(step.send)) for (const packet of step.send.filter(isRecord)) lines.push(`Packet${packet.label ? ` "${String(packet.label)}"` : ""}: ${list(packet.path).map(name).join(" → ")}.`);
    out.push(lines.join("\n"));
  });
  return out;
}
