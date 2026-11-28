import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { applyStep, initialLasting, type TableLasting } from "./apply.js";
import type { TableModel } from "./model.js";
import type { CellValue, TableStep } from "./types.js";

export interface CellUpdate {
  cell: string;
  previous: { value: CellValue } | null;
  value: CellValue;
}

export interface TableMoment {
  updates: ReadonlyMap<string, CellUpdate>;
}

export type TableState = StepState<TableLasting, TableMoment>;

export function partExists(model: TableModel, id: string, lasting: TableLasting): boolean {
  const type = model.get(id)?.type;
  return type === undefined || type === "table" || lasting.exists.has(id);
}

export function creationText(model: TableModel, id: string): string {
  const object = model.get(id);
  const at = model.createdAt(id);
  if (!object || !Number.isFinite(at)) return "it does not exist at this step";
  const info = model.tables.get(object.table);
  if (object.type === "row") return `it does not exist yet: steps[${String(at)}] inserts it`;
  if (object.type === "column") return `it does not exist yet: steps[${String(at)}] adds it`;
  const rowAt = object.row === null ? -1 : (info?.rowById.get(object.row)?.insertedAt ?? -1);
  return rowAt === at ? `it does not exist yet: steps[${String(at)}] inserts its row` : `it does not exist yet: steps[${String(at)}] adds its column`;
}

export function markAction(id: string, lasting: TableLasting): string | undefined {
  let found: string | undefined;
  for (const change of lasting.changes) if (change.target === id) found = `${change.kind}:${id}`;
  return found;
}

export function arrivalAction(model: TableModel, id: string, lasting: TableLasting): string | undefined {
  const object = model.get(id);
  if (!object) return undefined;
  const of = (kind: string, target: string | undefined) => (lasting.changes.some((change) => change.kind === kind && change.target === target) ? `${kind}:${target ?? ""}` : undefined);
  if (object.type === "row") return of("insert", id);
  if (object.type === "column") return of("addColumn", id);
  if (object.type === "cell") return of("insert", object.containers[0]) ?? of("addColumn", object.containers[1]);
  return undefined;
}

export function tableHooks(model: TableModel): TemplateHooks<TableStep, TableLasting, TableMoment> {
  return {
    initial: () => initialLasting(model),
    lasting: (previous, step, objects, index) => applyStep(model, previous, step.apply, index, objects),
    moment: (_step, context) => {
      const updates = new Map<string, CellUpdate>();
      for (const change of context.lasting.changes) {
        if (change.kind !== "update") continue;
        updates.set(change.target, { cell: change.target, previous: change.previous ?? null, value: change.value as CellValue });
      }
      return { updates };
    },
    gate: (id, lasting) => partExists(model, id, lasting),
    gateReason: (id, state) => (partExists(model, id, state.lasting) ? undefined : creationText(model, id)),
    gateHint: (id) => {
      const at = model.createdAt(id);
      return Number.isFinite(at) && at >= 0 ? `name it from steps[${String(at)}] on` : undefined;
    },
    seeds: (context): ActionSeed[] =>
      context.cur.lasting.changes.map((change) => ({
        id: `${change.kind}:${change.target}`,
        kind: change.kind,
        targets: [change.target],
        stepOrder: change.order,
        sceneOrder: model.index.order(change.target),
        timing: { at: "t0", duration: TIMING.main },
      })),
    carries: (id, key, context) => (key === "mark" ? markAction(id, context.cur.lasting) : undefined),
  };
}
