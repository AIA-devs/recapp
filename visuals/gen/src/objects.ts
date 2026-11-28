import { isRecord } from "./util.js";

export interface SceneObject {
  id: string;
  type: string;
  label: string;
  path: string;
  value: Record<string, unknown> | null;
}

type Emit = (object: SceneObject) => void;

const LIST_TYPES: Record<string, string> = {
  nodes: "node",
  edges: "edge",
  groups: "group",
  participants: "participant",
  messages: "message",
  stages: "stage",
  lanes: "lane",
  tables: "table",
  columns: "column",
  rows: "row",
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function each(value: unknown, path: string, visit: (item: Record<string, unknown>, path: string) => void): void {
  if (!Array.isArray(value)) return;
  value.forEach((item, index) => {
    if (isRecord(item)) visit(item, `${path}[${index}]`);
  });
}

function own(emit: Emit, type: string, item: Record<string, unknown>, path: string): void {
  if (typeof item.id === "string") emit({ id: item.id, type, label: text(item.label), path, value: item });
}

function line(emit: Emit, type: string, item: Record<string, unknown>, path: string, labelOf: (from: string, to: string) => string): void {
  if (typeof item.id === "string") emit({ id: item.id, type, label: text(item.label), path, value: item });
  else if (typeof item.from === "string" && typeof item.to === "string") emit({ id: `${item.from}->${item.to}`, type, label: text(item.label) || labelOf(item.from, item.to), path, value: item });
}

function generic(content: unknown, emit: Emit): void {
  const walk = (value: unknown, path: string, parentType: string | null, tableId: string | null): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, parentType, tableId));
      return;
    }
    if (!isRecord(value)) return;
    let ownTable = tableId;
    if (parentType) {
      const label = text(value.label);
      if (parentType === "column" && tableId && typeof value.id === "string") emit({ id: `${tableId}.${value.id}`, type: "column", label, path, value });
      else if (parentType === "row" && tableId && typeof value.id === "string") {
        emit({ id: `${tableId}#${value.id}`, type: "row", label: "", path, value });
        if (isRecord(value.cells)) for (const column of Object.keys(value.cells)) emit({ id: `${tableId}#${value.id}.${column}`, type: "cell", label: "", path: `${path}.cells.${column}`, value: null });
      } else if (typeof value.id === "string") emit({ id: value.id, type: parentType, label, path, value });
      else if (parentType === "edge" && typeof value.from === "string" && typeof value.to === "string") emit({ id: `${value.from}->${value.to}`, type: parentType, label: label || `${value.from} → ${value.to}`, path, value });
      if (parentType === "table" && typeof value.id === "string") ownTable = value.id;
    }
    for (const [key, item] of Object.entries(value)) {
      if (key === "steps") continue;
      const childPath = path ? `${path}.${key}` : key;
      const type = LIST_TYPES[key];
      if (type) walk(item, childPath, type, ownTable);
      else if (key === "inside") walk(item, childPath, null, ownTable);
    }
  };
  walk(content, "", null, null);
}

function nested(value: unknown, path: string, type: string, emit: Emit): void {
  each(value, path, (item, itemPath) => {
    own(emit, type, item, itemPath);
    nested(item.children, `${itemPath}.children`, type, emit);
  });
}

function labelsOf(list: unknown): Map<string, string> {
  return new Map(records(list).filter((item) => typeof item.id === "string").map((item) => [item.id as string, text(item.label)]));
}

function codeLines(value: unknown, path: string, emit: Emit): void {
  each(value, path, (entry, entryPath) => {
    if (Array.isArray(entry.lines)) {
      own(emit, "block", entry, entryPath);
      codeLines(entry.lines, `${entryPath}.lines`, emit);
    } else if (typeof entry.id === "string") {
      emit({ id: entry.id, type: "line", label: text(entry.text).trim(), path: entryPath, value: entry });
    }
  });
}

const TEMPLATES: Record<string, (content: Record<string, unknown>, emit: Emit) => void> = {
  states(content, emit) {
    const labels = labelsOf(content.states);
    each(content.states, "states", (item, path) => own(emit, "state", item, path));
    each(content.transitions, "transitions", (item, path) => line(emit, "transition", item, path, (from, to) => `${labels.get(from) ?? from} → ${labels.get(to) ?? to}`));
  },
  timeline(content, emit) {
    for (const [key, type] of [["groups", "group"], ["lanes", "lane"], ["spans", "span"], ["events", "event"]] as const) each(content[key], key, (item, path) => own(emit, type, item, path));
  },
  chart(content, emit) {
    each(content.tiles, "tiles", (item, path) => own(emit, "tile", item, path));
    const plot = content.plot;
    if (!isRecord(plot)) return;
    own(emit, "plot", plot, "plot");
    each(plot.series, "plot.series", (item, path) => own(emit, "series", item, path));
    each(plot.categories, "plot.categories", (item, path) => own(emit, "category", item, path));
    const categories = records(plot.categories).filter((item) => typeof item.id === "string");
    each(plot.series, "plot.series", (series, path) => {
      if (typeof series.id !== "string") return;
      for (const category of categories) emit({ id: `${series.id}.${String(category.id)}`, type: "value", label: `${text(series.label)}, ${text(category.label)}`, path: `${path}.values.${String(category.id)}`, value: null });
    });
    each(plot.thresholds, "plot.thresholds", (item, path) => own(emit, "threshold", item, path));
  },
  code(content, emit) {
    each(content.panes, "panes", (pane, path) => {
      own(emit, "pane", pane, path);
      codeLines(pane.lines, `${path}.lines`, emit);
    });
  },
  checklist(content, emit) {
    const asks = labelsOf(content.asks);
    for (const [key, type] of [["asks", "ask"], ["work", "work"], ["risks", "risk"]] as const) each(content[key], key, (item, path) => own(emit, type, item, path));
    each(content.work, "work", (item, path) => {
      if (typeof item.id !== "string" || !Array.isArray(item.answers)) return;
      item.answers.forEach((ask, index) => {
        if (typeof ask === "string") emit({ id: `${ask}->${String(item.id)}`, type: "link", label: `${asks.get(ask) ?? ask} → ${text(item.label)}`, path: `${path}.answers[${index}]`, value: null });
      });
    });
  },
  schema(content, emit) {
    each(content.entities, "entities", (entity, path) => {
      own(emit, "entity", entity, path);
      if (typeof entity.id !== "string") return;
      each(entity.fields, `${path}.fields`, (field, fieldPath) => {
        if (typeof field.id === "string") emit({ id: `${String(entity.id)}.${field.id}`, type: "field", label: text(field.label), path: fieldPath, value: field });
      });
    });
    each(content.relations, "relations", (item, path) => line(emit, "relation", item, path, (from, to) => `${from} → ${to}`));
  },
  tree(content, emit) {
    nested(content.nodes, "nodes", "node", emit);
  },
  buckets(content, emit) {
    each(content.buckets, "buckets", (item, path) => own(emit, "bucket", item, path));
    each(content.items, "items", (item, path) => own(emit, "item", item, path));
  },
  layout(content, emit) {
    const screen = content.screen;
    if (!isRecord(screen)) return;
    own(emit, "region", screen, "screen");
    nested(screen.children, "screen.children", "region", emit);
  },
};

export function knowsTemplate(template: string): boolean {
  return template in TEMPLATES || ["flow", "sequence", "pipeline", "table"].includes(template);
}

export function sceneObjects(content: unknown, template?: string): SceneObject[] {
  const found: SceneObject[] = [];
  const emit: Emit = (object) => found.push(object);
  const name = template ?? (isRecord(content) && typeof content.template === "string" ? content.template : "");
  const special = TEMPLATES[name];
  if (special && isRecord(content)) special(content, emit);
  else generic(content, emit);
  return found;
}
