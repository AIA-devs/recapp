import { fromVisual, mapResultToVisual, visualShapeIssues } from "./forms.js";
import { measureLimits } from "./limits.js";
import type { Issue, Scene, ValidationResult, Visual } from "./types.js";
import { isRecord } from "./util.js";

type Field =
  | { type: "string" }
  | { type: "number" }
  | { type: "boolean" }
  | { type: "id" }
  | { type: "enum"; values: readonly string[] }
  | { type: "list"; of: Shape }
  | { type: "shape"; shape: Shape }
  | { type: "refs" }
  | { type: "data" }
  | { type: "cells" };

interface Shape {
  name: string;
  fields: Record<string, Field>;
  required: readonly string[];
}

const ID_PATTERN = /^[a-z][a-z0-9-]*$/;
const KINDS = ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"] as const;
const CHANGE = { type: "enum", values: ["added", "changed", "removed"] } as const;
const STATUS = ["idle", "active", "busy", "ok", "error", "off"] as const;
const MARKS = ["added", "changed", "removed", "none"] as const;
const TONES = ["request", "response", "event", "data", "error"] as const;

const common = (hideable: boolean): Record<string, Field> => ({
  id: { type: "id" },
  label: { type: "string" },
  note: { type: "string" },
  ref: { type: "refs" },
  data: { type: "data" },
  change: CHANGE,
  ...(hideable ? { hidden: { type: "boolean" } as Field } : {}),
});

const EDGE: Shape = {
  name: "edge",
  fields: { ...common(true), from: { type: "id" }, to: { type: "id" }, style: { type: "enum", values: ["sync", "async", "data"] } },
  required: ["from", "to"],
};
const GROUP: Shape = { name: "group", fields: common(true), required: ["id", "label"] };
const NODE: Shape = {
  name: "node",
  fields: {
    ...common(true),
    kind: { type: "enum", values: KINDS },
    sublabel: { type: "string" },
    group: { type: "id" },
  },
  required: ["id", "label", "kind"],
};
const INSIDE: Shape = {
  name: "inside",
  fields: {
    direction: { type: "enum", values: ["right", "down"] },
    nodes: { type: "list", of: NODE },
    edges: { type: "list", of: EDGE },
    groups: { type: "list", of: GROUP },
  },
  required: ["nodes"],
};
NODE.fields.inside = { type: "shape", shape: INSIDE };

const PARTICIPANT: Shape = { name: "participant", fields: { ...common(true), kind: { type: "enum", values: KINDS } }, required: ["id", "label", "kind"] };
const MESSAGE: Shape = {
  name: "message",
  fields: { ...common(false), from: { type: "id" }, to: { type: "id" }, style: { type: "enum", values: ["sync", "async", "reply"] } },
  required: ["id", "label", "from", "to"],
};
const LANE: Shape = { name: "lane", fields: common(false), required: ["id", "label"] };
const STAGE: Shape = { name: "stage", fields: { ...common(false), sublabel: { type: "string" }, lane: { type: "id" } }, required: ["id", "label"] };
const COLUMN: Shape = {
  name: "column",
  fields: { ...common(false), sublabel: { type: "string" }, align: { type: "enum", values: ["left", "right"] } },
  required: ["id", "label"],
};
const ROW: Shape = {
  name: "row",
  fields: { id: { type: "id" }, cells: { type: "cells" }, note: { type: "string" }, ref: { type: "refs" }, data: { type: "data" }, change: CHANGE },
  required: ["id", "cells"],
};
const TABLE: Shape = {
  name: "table",
  fields: { ...common(true), columns: { type: "list", of: COLUMN }, rows: { type: "list", of: ROW } },
  required: ["id", "label", "columns", "rows"],
};

interface TemplateShape {
  content: Shape;
  stepFields: string[];
}

const TEMPLATES: Record<string, TemplateShape> = {
  flow: {
    content: {
      name: "flow scene",
      fields: { direction: { type: "enum", values: ["right", "down"] }, nodes: { type: "list", of: NODE }, edges: { type: "list", of: EDGE }, groups: { type: "list", of: GROUP } },
      required: ["nodes"],
    },
    stepFields: ["send", "open"],
  },
  sequence: {
    content: { name: "sequence scene", fields: { participants: { type: "list", of: PARTICIPANT }, messages: { type: "list", of: MESSAGE } }, required: ["participants", "messages"] },
    stepFields: ["at"],
  },
  pipeline: {
    content: { name: "pipeline scene", fields: { item: { type: "string" }, lanes: { type: "list", of: LANE }, stages: { type: "list", of: STAGE } }, required: ["stages"] },
    stepFields: ["at"],
  },
  table: {
    content: { name: "table scene", fields: { tables: { type: "list", of: TABLE } }, required: ["tables"] },
    stepFields: ["apply"],
  },
};

const SCENE_FIELDS = ["version", "id", "template", "title", "summary", "steps"];
const COMMON_STEP_FIELDS = ["say", "part", "title", "show", "hide", "set", "mark", "camera", "focus", "pulse", "callout"];
const PATCH_KEYS = ["status", "badge", "label", "sublabel"];

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0] as number;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j] as number;
      row[j] = Math.min((row[j] as number) + 1, (row[j - 1] as number) + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length] as number;
}

export function closest(target: string, candidates: Iterable<string>): string | null {
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const d = distance(target, candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best !== null && bestDistance <= Math.max(2, Math.floor(target.length / 3)) ? best : null;
}

class Checker {
  readonly issues: Issue[] = [];
  readonly warnings: Issue[] = [];
  readonly ids = new Map<string, string>();

  error(path: string, message: string, hint?: string): void {
    this.issues.push(hint ? { path, message, hint } : { path, message });
  }

  warn(path: string, message: string, hint?: string): void {
    this.warnings.push(hint ? { path, message, hint } : { path, message });
  }

  declare(id: string, kind: string, path: string): void {
    const existing = this.ids.get(id);
    if (existing) {
      this.error(path, `The id "${id}" is used twice: by a ${existing} and by a ${kind}.`, "Ids must be unique inside a scene. Rename one of them.");
      return;
    }
    this.ids.set(id, kind);
  }

  shape(value: unknown, shape: Shape, path: string): void {
    if (!isRecord(value)) {
      this.error(path, `A ${shape.name} must be an object.`);
      return;
    }
    for (const key of Object.keys(value)) {
      if (!(key in shape.fields)) {
        const suggestion = closest(key, Object.keys(shape.fields));
        this.error(
          `${path}.${key}`,
          `Unknown field "${key}" on a ${shape.name}.`,
          suggestion ? `Did you mean "${suggestion}"? A ${shape.name} accepts: ${Object.keys(shape.fields).join(", ")}.` : `A ${shape.name} accepts: ${Object.keys(shape.fields).join(", ")}.`,
        );
      }
    }
    for (const key of shape.required) {
      if (value[key] === undefined) this.error(`${path}.${key}`, `A ${shape.name} needs "${key}".`);
    }
    for (const [key, field] of Object.entries(shape.fields)) {
      const fieldValue = value[key];
      if (fieldValue === undefined) continue;
      this.field(fieldValue, field, `${path}.${key}`);
    }
  }

  field(value: unknown, field: Field, path: string): void {
    switch (field.type) {
      case "string":
        if (typeof value !== "string" || value.trim() === "") this.error(path, "Must be a non-empty string.");
        return;
      case "number":
        if (typeof value !== "number" || !Number.isFinite(value)) this.error(path, "Must be a number.");
        return;
      case "boolean":
        if (typeof value !== "boolean") this.error(path, "Must be true or false.");
        return;
      case "id":
        if (typeof value !== "string" || !ID_PATTERN.test(value)) this.error(path, `"${String(value)}" is not a valid id.`, "Ids match ^[a-z][a-z0-9-]*$: lower case letters, digits and hyphens, starting with a letter.");
        return;
      case "enum":
        if (typeof value !== "string" || !field.values.includes(value)) this.error(path, `"${String(value)}" is not allowed here.`, `Use one of: ${field.values.join(", ")}.`);
        return;
      case "list":
        if (!Array.isArray(value)) {
          this.error(path, "Must be an array.");
          return;
        }
        value.forEach((item, index) => this.shape(item, field.of, `${path}[${index}]`));
        return;
      case "shape":
        this.shape(value, field.shape, path);
        return;
      case "refs":
        if (!Array.isArray(value)) {
          this.error(path, 'ref must be an array of { "file", "line"?, "symbol"? }.');
          return;
        }
        value.forEach((ref, index) => {
          const refPath = `${path}[${index}]`;
          if (!isRecord(ref)) {
            this.error(refPath, 'A ref must be an object { "file", "line"?, "symbol"? }.');
            return;
          }
          for (const key of Object.keys(ref)) {
            if (!["file", "line", "symbol"].includes(key)) this.error(`${refPath}.${key}`, `Unknown field "${key}" in a ref.`, "A ref has file, line and symbol.");
          }
          if (typeof ref.file !== "string" || ref.file === "") this.error(`${refPath}.file`, "A ref needs a file path relative to the repository root.");
          if (ref.line !== undefined && (typeof ref.line !== "number" || !Number.isInteger(ref.line) || ref.line < 1)) this.error(`${refPath}.line`, "line must be a whole number from 1.");
          if (ref.symbol !== undefined && (typeof ref.symbol !== "string" || ref.symbol === "")) this.error(`${refPath}.symbol`, "symbol must be a non-empty string.");
        });
        return;
      case "data":
        if (!isRecord(value)) {
          this.error(path, "data must be a flat map of strings, numbers and booleans.");
          return;
        }
        for (const [key, item] of Object.entries(value)) {
          if (!["string", "number", "boolean"].includes(typeof item)) this.error(`${path}.${key}`, "A data value must be a string, a number or a boolean.");
        }
        return;
      case "cells":
        if (!isRecord(value)) {
          this.error(path, "cells must be a map from column id to value.");
          return;
        }
        for (const [key, item] of Object.entries(value)) {
          if (item !== null && !["string", "number", "boolean"].includes(typeof item)) this.error(`${path}.${key}`, "A cell value must be a string, a number, a boolean or null.");
        }
        return;
    }
  }
}

function collectFlow(checker: Checker, level: Record<string, unknown>, path: string, nodeIds: Set<string>, edgeIds: Set<string>): void {
  const groups = Array.isArray(level.groups) ? level.groups : [];
  const groupIds = new Set<string>();
  groups.forEach((group, index) => {
    if (isRecord(group) && typeof group.id === "string") {
      checker.declare(group.id, "group", `${path}groups[${index}].id`);
      groupIds.add(group.id);
    }
  });
  const nodes = Array.isArray(level.nodes) ? level.nodes : [];
  const levelNodes = new Set<string>();
  nodes.forEach((node, index) => {
    if (!isRecord(node) || typeof node.id !== "string") return;
    checker.declare(node.id, "node", `${path}nodes[${index}].id`);
    nodeIds.add(node.id);
    levelNodes.add(node.id);
    if (typeof node.group === "string" && !groupIds.has(node.group)) {
      const suggestion = closest(node.group, groupIds);
      checker.error(`${path}nodes[${index}].group`, `No group with id "${node.group}" on this level.`, suggestion ? `Did you mean "${suggestion}"?` : "Add the group to groups or remove the field.");
    }
    if (isRecord(node.inside)) collectFlow(checker, node.inside, `${path}nodes[${index}].inside.`, nodeIds, edgeIds);
  });
  const edges = Array.isArray(level.edges) ? level.edges : [];
  edges.forEach((edge, index) => {
    if (!isRecord(edge)) return;
    const edgePath = `${path}edges[${index}]`;
    for (const end of ["from", "to"] as const) {
      const value = edge[end];
      if (typeof value === "string" && !levelNodes.has(value)) {
        const suggestion = closest(value, levelNodes);
        checker.error(`${edgePath}.${end}`, `No node with id "${value}" on this level.`, suggestion ? `Did you mean "${suggestion}"?` : "Both ends of an edge are nodes of the same level.");
      }
    }
    if (edge.from === edge.to && typeof edge.from === "string") checker.error(edgePath, "An edge from a node to itself is not allowed.");
    const id = typeof edge.id === "string" ? edge.id : typeof edge.from === "string" && typeof edge.to === "string" ? `${edge.from}->${edge.to}` : null;
    if (!id) return;
    if (typeof edge.id !== "string" && checker.ids.has(id)) {
      checker.error(edgePath, `Two edges go from "${String(edge.from)}" to "${String(edge.to)}".`, 'Give each of them an explicit "id".');
      return;
    }
    checker.declare(id, "edge", typeof edge.id === "string" ? `${edgePath}.id` : edgePath);
    edgeIds.add(id);
  });
}

interface Index {
  template: string;
  nodes: Set<string>;
  edges: Set<string>;
  messages: Set<string>;
  stages: Set<string>;
  tables: Map<string, { columns: Set<string>; rows: Set<string> }>;
}

function collect(checker: Checker, scene: Record<string, unknown>, template: string): Index {
  const index: Index = { template, nodes: new Set(), edges: new Set(), messages: new Set(), stages: new Set(), tables: new Map() };
  if (template === "flow") collectFlow(checker, scene, "", index.nodes, index.edges);
  if (template === "sequence") {
    const participants = new Set<string>();
    (Array.isArray(scene.participants) ? scene.participants : []).forEach((participant, i) => {
      if (isRecord(participant) && typeof participant.id === "string") {
        checker.declare(participant.id, "participant", `participants[${i}].id`);
        participants.add(participant.id);
      }
    });
    (Array.isArray(scene.messages) ? scene.messages : []).forEach((message, i) => {
      if (!isRecord(message)) return;
      if (typeof message.id === "string") {
        checker.declare(message.id, "message", `messages[${i}].id`);
        index.messages.add(message.id);
      }
      for (const end of ["from", "to"] as const) {
        const value = message[end];
        if (typeof value === "string" && !participants.has(value)) {
          const suggestion = closest(value, participants);
          checker.error(`messages[${i}].${end}`, `No participant with id "${value}".`, suggestion ? `Did you mean "${suggestion}"?` : undefined);
        }
      }
    });
    for (const id of participants) index.nodes.add(id);
  }
  if (template === "pipeline") {
    const lanes = new Set<string>();
    const laneList = Array.isArray(scene.lanes) ? scene.lanes : [];
    laneList.forEach((lane, i) => {
      if (isRecord(lane) && typeof lane.id === "string") {
        checker.declare(lane.id, "lane", `lanes[${i}].id`);
        lanes.add(lane.id);
      }
    });
    (Array.isArray(scene.stages) ? scene.stages : []).forEach((stage, i) => {
      if (!isRecord(stage)) return;
      if (typeof stage.id === "string") {
        checker.declare(stage.id, "stage", `stages[${i}].id`);
        index.stages.add(stage.id);
      }
      if (typeof stage.lane === "string" && !lanes.has(stage.lane)) {
        const suggestion = closest(stage.lane, lanes);
        checker.error(`stages[${i}].lane`, `No lane with id "${stage.lane}".`, suggestion ? `Did you mean "${suggestion}"?` : undefined);
      }
      if (laneList.length > 0 && stage.lane === undefined) checker.error(`stages[${i}].lane`, "When lanes are present, every stage names its lane.");
    });
  }
  if (template === "table") {
    (Array.isArray(scene.tables) ? scene.tables : []).forEach((table, i) => {
      if (!isRecord(table) || typeof table.id !== "string") return;
      checker.declare(table.id, "table", `tables[${i}].id`);
      const columns = new Set<string>();
      const rows = new Set<string>();
      (Array.isArray(table.columns) ? table.columns : []).forEach((column, j) => {
        if (!isRecord(column) || typeof column.id !== "string") return;
        if (columns.has(column.id)) checker.error(`tables[${i}].columns[${j}].id`, `Column id "${column.id}" is used twice in this table.`);
        columns.add(column.id);
      });
      (Array.isArray(table.rows) ? table.rows : []).forEach((row, j) => {
        if (!isRecord(row) || typeof row.id !== "string") return;
        if (rows.has(row.id)) checker.error(`tables[${i}].rows[${j}].id`, `Row id "${row.id}" is used twice in this table.`);
        rows.add(row.id);
        if (isRecord(row.cells)) {
          for (const key of Object.keys(row.cells)) {
            if (!columns.has(key)) {
              const suggestion = closest(key, columns);
              checker.error(`tables[${i}].rows[${j}].cells.${key}`, `No column "${key}" in table "${table.id}".`, suggestion ? `Did you mean "${suggestion}"?` : undefined);
            }
          }
        }
      });
      index.tables.set(table.id, { columns, rows });
    });
  }
  return index;
}

function knownIds(checker: Checker, index: Index, steps: unknown[]): Set<string> {
  const known = new Set(checker.ids.keys());
  for (const step of steps) {
    if (!isRecord(step) || !Array.isArray(step.apply)) continue;
    for (const entry of step.apply) {
      if (!isRecord(entry) || typeof entry.table !== "string") continue;
      const table = index.tables.get(entry.table);
      if (!table) continue;
      if (isRecord(entry.insert) && typeof entry.insert.id === "string") table.rows.add(entry.insert.id);
      if (isRecord(entry.addColumn) && typeof entry.addColumn.id === "string") table.columns.add(entry.addColumn.id);
    }
  }
  for (const [tableId, table] of index.tables) {
    for (const column of table.columns) known.add(`${tableId}.${column}`);
    for (const row of table.rows) {
      known.add(`${tableId}#${row}`);
      for (const column of table.columns) known.add(`${tableId}#${row}.${column}`);
    }
  }
  return known;
}

function checkSteps(checker: Checker, steps: unknown[], template: string, index: Index, known: Set<string>): void {
  const allowed = [...COMMON_STEP_FIELDS, ...(TEMPLATES[template]?.stepFields ?? [])];
  const reference = (value: unknown, path: string, pool: Set<string> = known, what = "object"): void => {
    if (typeof value !== "string") {
      checker.error(path, "Must be an id.");
      return;
    }
    if (pool.has(value)) return;
    const suggestion = closest(value, pool);
    checker.error(path, `No ${what} with id "${value}".`, suggestion ? `Did you mean "${suggestion}"?` : `Known ids: ${[...pool].slice(0, 30).join(", ")}.`);
  };
  const idList = (value: unknown, path: string): void => {
    if (!Array.isArray(value)) {
      checker.error(path, "Must be an array of ids.");
      return;
    }
    value.forEach((id, i) => reference(id, `${path}[${i}]`));
  };
  steps.forEach((step, n) => {
    const path = `steps[${n}]`;
    if (!isRecord(step)) {
      checker.error(path, "A step must be an object.");
      return;
    }
    for (const key of Object.keys(step)) {
      if (!allowed.includes(key)) {
        const suggestion = closest(key, allowed);
        checker.error(`${path}.${key}`, `Unknown step field "${key}" for the ${template} template.`, suggestion ? `Did you mean "${suggestion}"? Allowed: ${allowed.join(", ")}.` : `Allowed: ${allowed.join(", ")}.`);
      }
    }
    for (const key of ["say", "part", "title"]) {
      if (step[key] !== undefined && (typeof step[key] !== "string" || (step[key] as string).trim() === "")) checker.error(`${path}.${key}`, "Must be a non-empty string.");
    }
    for (const key of ["show", "hide", "focus", "pulse"]) if (step[key] !== undefined) idList(step[key], `${path}.${key}`);
    for (const key of ["show", "hide"]) {
      if (!Array.isArray(step[key])) continue;
      (step[key] as unknown[]).forEach((id, i) => {
        if (typeof id !== "string" || !known.has(id)) return;
        const type = typeOf(checker, id);
        if (!SHOWABLE.includes(type)) checker.error(`${path}.${key}[${i}]`, `A ${type} cannot be named in ${key}.`, type === "message" ? 'Messages are drawn by the cursor: move "at" instead.' : `${key} accepts nodes, edges, groups, participants and tables.`);
      });
    }
    if (Array.isArray(step.show) && Array.isArray(step.hide)) {
      for (const id of step.show) if (step.hide.includes(id)) checker.error(`${path}.hide`, `"${String(id)}" is both shown and hidden in this step.`);
    }
    if (step.camera !== undefined && step.camera !== "all") idList(step.camera, `${path}.camera`);
    if (step.set !== undefined) {
      if (!isRecord(step.set)) checker.error(`${path}.set`, "set is a map from id to a patch.");
      else
        for (const [id, patch] of Object.entries(step.set)) {
          reference(id, `${path}.set.${id}`);
          if (!isRecord(patch)) {
            checker.error(`${path}.set.${id}`, "A patch is an object with status, badge, label or sublabel.");
            continue;
          }
          const accepts = known.has(id) ? (PATCH_BY_TYPE[typeOf(checker, id)] ?? PATCH_KEYS) : PATCH_KEYS;
          for (const [key, value] of Object.entries(patch)) {
            if (PATCH_KEYS.includes(key) && !accepts.includes(key)) checker.error(`${path}.set.${id}.${key}`, `A ${typeOf(checker, id)} does not take "${key}" in a patch.`, accepts.length ? `A ${typeOf(checker, id)} accepts ${accepts.join(", ")}.` : `A ${typeOf(checker, id)} takes no patch.`);
            else if (key === "status" && value !== null && typeOf(checker, id) !== "node" && ["edge", "message"].includes(typeOf(checker, id)) && !["idle", "active", "error", "off"].includes(String(value))) checker.error(`${path}.set.${id}.status`, `A ${typeOf(checker, id)} takes only the statuses idle, active, error and off.`);
            else if (!PATCH_KEYS.includes(key)) checker.error(`${path}.set.${id}.${key}`, `Unknown patch key "${key}".`, `A patch may contain ${PATCH_KEYS.join(", ")}.`);
            else if (key === "status" && value !== null && !(STATUS as readonly unknown[]).includes(value)) checker.error(`${path}.set.${id}.status`, `"${String(value)}" is not a status.`, `Use one of: ${STATUS.join(", ")}, or null.`);
            else if (key !== "status" && value !== null && typeof value !== "string") checker.error(`${path}.set.${id}.${key}`, "Must be a string or null.");
          }
        }
    }
    if (step.mark !== undefined) {
      if (!isRecord(step.mark)) checker.error(`${path}.mark`, "mark is a map from id to a mark.");
      else
        for (const [id, mark] of Object.entries(step.mark)) {
          reference(id, `${path}.mark.${id}`);
          if (!(MARKS as readonly unknown[]).includes(mark)) checker.error(`${path}.mark.${id}`, `"${String(mark)}" is not a mark.`, `Use one of: ${MARKS.join(", ")}.`);
        }
    }
    if (step.callout !== undefined) {
      if (!Array.isArray(step.callout)) checker.error(`${path}.callout`, 'callout is an array of { "at", "text" }.');
      else
        step.callout.forEach((callout, i) => {
          const calloutPath = `${path}.callout[${i}]`;
          if (!isRecord(callout)) {
            checker.error(calloutPath, 'A callout is { "at": id, "text": string }.');
            return;
          }
          for (const key of Object.keys(callout)) if (!["at", "text"].includes(key)) checker.error(`${calloutPath}.${key}`, `Unknown field "${key}" in a callout.`, 'A callout has "at" and "text".');
          reference(callout.at, `${calloutPath}.at`);
          if (typeof callout.text !== "string" || callout.text.trim() === "") checker.error(`${calloutPath}.text`, "A callout needs text.");
        });
    }
    if (template === "flow") checkFlowStep(checker, step, path, index, reference);
    if (template === "sequence" || template === "pipeline") {
      if (step.at !== undefined && step.at !== "start" && step.at !== "end") {
        reference(step.at, `${path}.at`, template === "sequence" ? index.messages : index.stages, template === "sequence" ? "message" : "stage");
      }
    }
    if (template === "table" && step.apply !== undefined) checkApply(checker, step.apply, path, index);
  });
}

function checkFlowStep(checker: Checker, step: Record<string, unknown>, path: string, index: Index, reference: (value: unknown, path: string, pool?: Set<string>, what?: string) => void): void {
  if (step.open !== undefined && step.open !== null) reference(step.open, `${path}.open`, index.nodes, "node");
  if (step.send === undefined) return;
  if (!Array.isArray(step.send)) {
    checker.error(`${path}.send`, "send is an array of packets.");
    return;
  }
  step.send.forEach((packet, i) => {
    const packetPath = `${path}.send[${i}]`;
    if (!isRecord(packet)) {
      checker.error(packetPath, 'A packet is { "path": [ids], "label"?, "tone"?, "with"? }.');
      return;
    }
    for (const key of Object.keys(packet)) if (!["path", "label", "tone", "with"].includes(key)) checker.error(`${packetPath}.${key}`, `Unknown field "${key}" in a packet.`, "A packet has path, label, tone and with.");
    const route: unknown = packet.path;
    if (!Array.isArray(route) || route.length < 2) checker.error(`${packetPath}.path`, "A packet path names two or more nodes.");
    else
      route.forEach((id: unknown, j: number) => {
        reference(id, `${packetPath}.path[${j}]`, index.nodes, "node");
        if (j > 0 && route[j - 1] === id) checker.error(`${packetPath}.path[${j}]`, "A path may not visit the same node twice in a row.");
      });
    if (packet.label !== undefined && typeof packet.label !== "string") checker.error(`${packetPath}.label`, "Must be a string.");
    if (packet.tone !== undefined && !(TONES as readonly unknown[]).includes(packet.tone)) checker.error(`${packetPath}.tone`, `"${String(packet.tone)}" is not a tone.`, `Use one of: ${TONES.join(", ")}.`);
    if (packet.with !== undefined && packet.with !== "previous") checker.error(`${packetPath}.with`, 'The only value of "with" is "previous".');
    if (packet.with !== undefined && i === 0) checker.error(`${packetPath}.with`, 'The first packet of a step cannot have "with".');
  });
}

function checkApply(checker: Checker, apply: unknown, path: string, index: Index): void {
  if (!Array.isArray(apply)) {
    checker.error(`${path}.apply`, "apply is an array of changes.");
    return;
  }
  const ops = ["insert", "update", "delete", "addColumn", "removeColumn"];
  apply.forEach((entry, i) => {
    const entryPath = `${path}.apply[${i}]`;
    if (!isRecord(entry)) {
      checker.error(entryPath, "An apply entry is an object.");
      return;
    }
    for (const key of Object.keys(entry)) if (![...ops, "table", "cells", "fill"].includes(key)) checker.error(`${entryPath}.${key}`, `Unknown field "${key}" in an apply entry.`);
    const present = ops.filter((op) => entry[op] !== undefined);
    if (present.length !== 1) checker.error(entryPath, `An apply entry has exactly one of ${ops.join(", ")}.`);
    if (typeof entry.table !== "string" || !index.tables.has(entry.table)) {
      const suggestion = typeof entry.table === "string" ? closest(entry.table, index.tables.keys()) : null;
      checker.error(`${entryPath}.table`, `No table with id "${String(entry.table)}".`, suggestion ? `Did you mean "${suggestion}"?` : undefined);
      return;
    }
    const table = index.tables.get(entry.table);
    if (!table) return;
    if (entry.insert !== undefined) checker.shape(entry.insert, ROW, `${entryPath}.insert`);
    if (entry.addColumn !== undefined) checker.shape(entry.addColumn, COLUMN, `${entryPath}.addColumn`);
    if (entry.update !== undefined && !isRecord(entry.cells)) checker.error(`${entryPath}.cells`, "An update needs cells: a map from column id to the new value.");
  });
}

const SHOWABLE = ["node", "edge", "group", "participant", "table"];
const PATCH_BY_TYPE: Record<string, string[]> = {
  node: ["status", "badge", "label", "sublabel"],
  stage: ["status", "badge", "label", "sublabel"],
  participant: ["status", "badge", "label"],
  edge: ["status", "label"],
  message: ["status", "label"],
  group: ["badge", "label"],
  lane: ["badge", "label"],
  table: ["badge", "label"],
  column: ["label", "sublabel"],
  row: [],
  cell: [],
};

function typeOf(checker: Checker, id: string): string {
  const declared = checker.ids.get(id);
  if (declared) return declared;
  if (id.includes("#")) return id.slice(id.indexOf("#") + 1).includes(".") ? "cell" : "row";
  if (id.includes(".")) return "column";
  return "object";
}

function checkCursor(checker: Checker, scene: Record<string, unknown>, steps: unknown[]): void {
  const order = (Array.isArray(scene.messages) ? scene.messages : []).map((message) => (isRecord(message) && typeof message.id === "string" ? message.id : ""));
  let cursor = -1;
  steps.forEach((step, n) => {
    if (!isRecord(step)) return;
    if (step.at === "start") cursor = -1;
    else if (step.at === "end") cursor = order.length - 1;
    else if (typeof step.at === "string" && order.includes(step.at)) cursor = order.indexOf(step.at);
    const named: [string, unknown][] = [];
    for (const key of ["focus", "pulse"]) if (Array.isArray(step[key])) (step[key] as unknown[]).forEach((id, i) => named.push([`steps[${n}].${key}[${i}]`, id]));
    if (Array.isArray(step.camera)) step.camera.forEach((id, i) => named.push([`steps[${n}].camera[${i}]`, id]));
    if (Array.isArray(step.callout)) step.callout.forEach((callout, i) => isRecord(callout) && named.push([`steps[${n}].callout[${i}].at`, callout.at]));
    for (const [path, id] of named) {
      const position = typeof id === "string" ? order.indexOf(id) : -1;
      if (position > cursor) checker.error(path, `The message "${String(id)}" is not drawn at this step: the cursor has not reached it.`, `Move "at" to "${String(id)}" or later in this step, or name it at a later step.`);
    }
  });
}

function checkTableLife(checker: Checker, scene: Record<string, unknown>, steps: unknown[]): void {
  const tables = new Map<string, { rows: Map<string, "live" | "deleted">; columns: Map<string, "live" | "removed">; inserted: Map<string, number> }>();
  for (const table of Array.isArray(scene.tables) ? scene.tables : []) {
    if (!isRecord(table) || typeof table.id !== "string") continue;
    const rows = new Map<string, "live" | "deleted">();
    const columns = new Map<string, "live" | "removed">();
    for (const row of Array.isArray(table.rows) ? table.rows : []) if (isRecord(row) && typeof row.id === "string") rows.set(row.id, "live");
    for (const column of Array.isArray(table.columns) ? table.columns : []) if (isRecord(column) && typeof column.id === "string") columns.set(column.id, "live");
    tables.set(table.id, { rows, columns, inserted: new Map() });
  }
  steps.forEach((step, n) => {
    if (!isRecord(step) || !Array.isArray(step.apply)) return;
    for (const entry of step.apply) if (isRecord(entry) && isRecord(entry.insert) && typeof entry.insert.id === "string" && typeof entry.table === "string") tables.get(entry.table)?.inserted.set(entry.insert.id, tables.get(entry.table)?.inserted.get(entry.insert.id) ?? n);
  });
  steps.forEach((step, n) => {
    if (!isRecord(step) || !Array.isArray(step.apply)) return;
    const insertedHere = new Set<string>();
    const updatedHere = new Set<string>();
    step.apply.forEach((entry, i) => {
      if (!isRecord(entry) || typeof entry.table !== "string") return;
      const table = tables.get(entry.table);
      if (!table) return;
      const path = `steps[${n}].apply[${i}]`;
      const checkCells = (cells: unknown, cellsPath: string): void => {
        if (!isRecord(cells)) return;
        for (const key of Object.keys(cells)) {
          if (table.columns.get(key) !== "live") checker.error(`${cellsPath}.${key}`, table.columns.has(key) ? `The column "${key}" of "${entry.table}" was removed at an earlier step.` : `No column "${key}" in table "${entry.table}" at this step.`);
        }
      };
      const row = (id: string, verb: string): boolean => {
        const state = table.rows.get(id);
        if (state === "live") return true;
        const later = table.inserted.get(id);
        if (state === "deleted") checker.error(`${path}.${verb}`, `The row "${id}" of "${entry.table}" was deleted at an earlier step.`);
        else checker.error(`${path}.${verb}`, `No row "${id}" in table "${entry.table}" at this step.`, later !== undefined ? `It is inserted at step ${later + 1}; ${verb} it after that.` : undefined);
        return false;
      };
      if (isRecord(entry.insert) && typeof entry.insert.id === "string") {
        if (table.rows.has(entry.insert.id)) checker.error(`${path}.insert.id`, `The row "${entry.insert.id}" already exists in "${entry.table}".`);
        checkCells(entry.insert.cells, `${path}.insert.cells`);
        table.rows.set(entry.insert.id, "live");
        insertedHere.add(entry.insert.id);
      }
      if (typeof entry.update === "string" && row(entry.update, "update")) {
        if (insertedHere.has(entry.update)) checker.error(`${path}.update`, `The row "${entry.update}" is inserted at this step and cannot be updated at the same step.`);
        checkCells(entry.cells, `${path}.cells`);
        updatedHere.add(entry.update);
      }
      if (typeof entry.delete === "string" && row(entry.delete, "delete")) {
        if (updatedHere.has(entry.delete)) checker.error(`${path}.delete`, `The row "${entry.delete}" is updated and deleted at the same step.`, "Delete it at the next step.");
        table.rows.set(entry.delete, "deleted");
      }
      if (isRecord(entry.addColumn) && typeof entry.addColumn.id === "string") {
        if (table.columns.has(entry.addColumn.id)) checker.error(`${path}.addColumn.id`, `The column "${entry.addColumn.id}" already exists in "${entry.table}".`);
        table.columns.set(entry.addColumn.id, "live");
      }
      if (typeof entry.removeColumn === "string") {
        const state = table.columns.get(entry.removeColumn);
        if (state !== "live") checker.error(`${path}.removeColumn`, state === "removed" ? `The column "${entry.removeColumn}" was removed at an earlier step.` : `No column "${entry.removeColumn}" in table "${entry.table}" at this step.`);
        else table.columns.set(entry.removeColumn, "removed");
      }
    });
  });
}

export function standInValidateScene(input: unknown): ValidationResult {
  const checker = new Checker();
  if (!isRecord(input)) return { ok: false, issues: [{ path: "(root)", message: "A scene must be a JSON object." }], warnings: [] };
  if ("scenes" in input) return { ok: false, issues: [{ path: "scenes", message: "The generation kit writes single scenes, not decks." }], warnings: [] };
  const template = typeof input.template === "string" ? input.template : "";
  const shape = TEMPLATES[template];
  if (!shape) {
    checker.error("template", `Unknown template "${String(input.template)}".`, `Use one of: ${Object.keys(TEMPLATES).join(", ")}.`);
    return { ok: false, issues: checker.issues, warnings: checker.warnings };
  }
  const allowed = [...SCENE_FIELDS, ...Object.keys(shape.content.fields)];
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) {
      const suggestion = closest(key, allowed);
      checker.error(key, `Unknown field "${key}" on a ${template} scene.`, suggestion ? `Did you mean "${suggestion}"? Allowed: ${allowed.join(", ")}.` : `Allowed: ${allowed.join(", ")}.`);
    }
  }
  if (input.version !== undefined && input.version !== 1) checker.error("version", "version must be 1.");
  if (input.id !== undefined) checker.field(input.id, { type: "id" }, "id");
  if (typeof input.title !== "string" || input.title.trim() === "") checker.error("title", "A scene needs a title.");
  if (input.summary !== undefined) checker.field(input.summary, { type: "string" }, "summary");
  for (const key of shape.content.required) if (input[key] === undefined) checker.error(key, `A ${template} scene needs "${key}".`);
  for (const [key, field] of Object.entries(shape.content.fields)) if (input[key] !== undefined) checker.field(input[key], field, key);
  const steps = Array.isArray(input.steps) ? input.steps : null;
  if (!steps) checker.error("steps", "steps must be an array with at least one step.");
  else if (steps.length < 1) checker.error("steps", "A scene has at least one step.");
  const index = collect(checker, input, template);
  if (steps) {
    checkSteps(checker, steps, template, index, knownIds(checker, index, steps));
    if (template === "sequence") checkCursor(checker, input, steps);
    if (template === "table") checkTableLife(checker, input, steps);
  }
  const limits = measureLimits(input);
  for (const issue of limits.hard) checker.error(issue.path, issue.message, issue.hint);
  for (const issue of limits.soft) checker.warn(issue.path, issue.message, issue.hint);
  if (checker.issues.length > 0) return { ok: false, issues: checker.issues, warnings: checker.warnings };
  return { ok: true, value: input as Scene, warnings: checker.warnings };
}

export function standInValidateVisual(input: unknown): ValidationResult {
  const shapeIssues = visualShapeIssues(input);
  if (shapeIssues.length > 0) return { ok: false, issues: shapeIssues, warnings: [] };
  const visual = input as Visual;
  return mapResultToVisual(standInValidateScene(fromVisual(visual)), visual);
}

export const STAND_IN_TEMPLATES = Object.keys(TEMPLATES);
