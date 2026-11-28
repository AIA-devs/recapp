import type { Issue } from "./types.js";
import { isRecord } from "./util.js";

interface Limit {
  soft: number;
  hard: number;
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

  length(path: string, value: unknown, limit: Limit, what: string): void {
    if (typeof value !== "string") return;
    if (value.length > limit.hard) this.report.hard.push({ path, message: `${what} is ${value.length} characters; the limit is ${limit.hard}.`, hint: `Shorten it to ${limit.soft} characters or fewer.` });
    else if (value.length > limit.soft) this.report.soft.push({ path, message: `${what} is ${value.length} characters; up to ${limit.soft} reads best.`, hint: "Shorten it, or move the detail into a note." });
  }

  count(path: string, count: number, limit: Limit, what: string): void {
    if (count > limit.hard) this.report.hard.push({ path, message: `${count} ${what}; the limit is ${limit.hard}.`, hint: `Keep it to ${limit.soft} or fewer.` });
    else if (count > limit.soft) this.report.soft.push({ path, message: `${count} ${what}; up to ${limit.soft} reads best.`, hint: "Leave out what the story does not need, merge, or split the story." });
  }

  object(value: Record<string, unknown>, path: string): void {
    for (const [key, limit] of Object.entries(TEXT)) this.length(`${path}.${key}`, value[key], limit, `The ${key}`);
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
    if (Array.isArray(item) || (key === "inside" && isRecord(item))) walkObjects(item, path ? `${path}.${key}` : key, meter);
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
      for (const [key, limit] of Object.entries(TEXT)) if (key !== "note") meter.length(`${path}.set.${id}.${key}`, patch[key], limit, `The ${key}`);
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

export function measureLimits(scene: unknown): LimitReport {
  const meter = new Meter();
  if (!isRecord(scene)) return meter.report;
  meter.length("title", scene.title, SCENE_TITLE, "The title");
  meter.length("summary", scene.summary, SUMMARY, "The summary");
  meter.length("item", scene.item, ITEM, "The item");
  walkObjects(scene, "", meter);
  const template = typeof scene.template === "string" ? scene.template : "";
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
