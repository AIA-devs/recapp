import { motionCurve } from "../../core/curve.js";
import { clamp01, mix, tween, type Motion, type Tween } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { Mark } from "../../core/schema.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, leaveOpacity, type StepTimeline } from "../../core/timeline.js";
import type { TableLasting } from "./apply.js";
import type { TableModel, TableObject } from "./model.js";
import { arrivalAction, type TableMoment, type TableState } from "./state.js";
import type { CellValue, TableStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface OldPiece {
  value: CellValue;
  beside: CellValue | undefined;
  place: number;
  opacity: number;
  struck: number;
  leaving: boolean;
}

export interface CellFrame {
  id: string;
  value: CellValue | undefined;
  valueIn: number;
  olds: OldPiece[];
  struck: number;
  own: Tween<Mark | null>;
  ownShare: number;
}

export interface TableFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  rows: Map<string, number>;
  columns: Map<string, number>;
  cells: Map<string, CellFrame>;
}

export type TableMachine = StepMachine<TableObject, TableStep, TableLasting, TableMoment>;

function cellValue(state: TableState, object: TableObject): CellValue | undefined {
  const values = state.lasting.tables.get(object.table)?.values;
  return values?.has(object.id) ? values.get(object.id) : undefined;
}

function overridden(state: TableState, object: TableObject): boolean {
  const data = state.lasting.tables.get(object.table);
  return (object.row !== null && data?.deleted.has(object.row) === true) || (object.column !== null && data?.removed.has(object.column) === true);
}

export function drawnMark(state: TableState, object: TableObject): Mark | null {
  if (overridden(state, object)) return "removed";
  const own = state.objects.get(object.id)?.mark ?? null;
  if (own !== null) return own;
  const [row, column] = object.containers;
  return state.objects.get(row ?? "")?.mark ?? state.objects.get(column ?? "")?.mark ?? null;
}

function removedAmount(mark: Mark | null): number {
  return mark === "removed" ? 1 : 0;
}

function share(existed: boolean, exists: boolean, action: string | undefined, timeline: StepTimeline, t: number, motion: Motion): number {
  if (!exists) return 0;
  if (existed) return 1;
  const p = actionProgress(action === undefined ? undefined : timeline.byId.get(action), t);
  if (motion === "reduced") return p > 0 ? 1 : 0;
  return motionCurve(p);
}

export function computeTableFrame(model: TableModel, machine: TableMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): TableFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const progress = (id: string | undefined) => actionProgress(id === undefined ? undefined : timeline.byId.get(id), t);
  const objects = machine.objectFrames(step, t, timeline, motion, (id) => progress(arrivalAction(model, id, cur.lasting)));
  const rows = new Map<string, number>();
  const columns = new Map<string, number>();
  const cells = new Map<string, CellFrame>();
  const leave = leaveOpacity(t, motion);
  for (const object of model.index.objects.values()) {
    if (object.type === "row" || object.type === "column") {
      const existed = prev.lasting.exists.has(object.id);
      const exists = cur.lasting.exists.has(object.id);
      (object.type === "row" ? rows : columns).set(object.id, share(existed, exists, arrivalAction(model, object.id, cur.lasting), timeline, t, motion));
      continue;
    }
    if (object.type !== "cell" || !cur.lasting.exists.has(object.id)) continue;
    const value = cellValue(cur, object);
    const update = cur.moment.updates.get(object.id);
    const olds: OldPiece[] = [];
    let valueIn = 1;
    if (update) {
      const p = progress(`update:${object.id}`);
      if (update.previous) {
        const first = clamp01(2 * p);
        const second = clamp01(2 * p - 1);
        valueIn = second;
        if (motion === "reduced") {
          if (first < 1) olds.push({ value: update.previous.value, beside: value, place: 0, opacity: 1 - first, struck: 0, leaving: false });
          if (second > 0) olds.push({ value: update.previous.value, beside: value, place: 1, opacity: second, struck: 1, leaving: false });
        } else {
          olds.push({ value: update.previous.value, beside: value, place: motionCurve(first), opacity: 1, struck: first, leaving: false });
        }
      } else {
        valueIn = p;
      }
    }
    const leaving = prev.moment.updates.get(object.id);
    if (leaving?.previous && leave > 0) olds.unshift({ value: leaving.previous.value, beside: cellValue(prev, object), place: 1, opacity: leave, struck: 1, leaving: true });
    const frame = objects.get(object.id);
    const wasOver = overridden(prev, object);
    const isOver = overridden(cur, object);
    const before = drawnMark(prev, object);
    const after = drawnMark(cur, object);
    let p = 1;
    if (wasOver !== isOver) {
      const [row, column] = object.containers;
      p = progress(cur.lasting.changes.some((change) => change.kind === "delete" && change.target === row) ? `delete:${row ?? ""}` : `removeColumn:${column ?? ""}`);
    } else if (before !== after) {
      const own = objects.get(object.id)?.mark;
      const row = objects.get(object.containers[0] ?? "")?.mark;
      const column = objects.get(object.containers[1] ?? "")?.mark;
      p = own && own.from !== own.to ? own.p : row && row.from !== row.to ? row.p : column && column.from !== column.to ? column.p : 1;
    }
    const overShare = mix(wasOver ? 1 : 0, isOver ? 1 : 0, wasOver !== isOver ? p : 1);
    cells.set(object.id, {
      id: object.id,
      value,
      valueIn,
      olds,
      struck: before === after ? removedAmount(after) : mix(removedAmount(before), removedAmount(after), p),
      own: frame?.mark ?? tween(null, null, 1),
      ownShare: 1 - overShare,
    });
  }
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: motion === "full" && cur.pulse.length > 0,
    step,
    t,
    motion,
    objects,
    rows,
    columns,
    cells,
  };
}

export function settledTableFrame(model: TableModel, machine: TableMachine, step: number, t: number, motion: Motion, momentary: boolean): TableFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const amount = momentary ? leaveOpacity(t, motion) : 0;
  const rows = new Map<string, number>();
  const columns = new Map<string, number>();
  const cells = new Map<string, CellFrame>();
  for (const object of model.index.objects.values()) {
    const exists = state.lasting.exists.has(object.id);
    if (object.type === "row") rows.set(object.id, exists ? 1 : 0);
    else if (object.type === "column") columns.set(object.id, exists ? 1 : 0);
    if (object.type !== "cell" || !exists) continue;
    const update = state.moment.updates.get(object.id);
    const mark = state.objects.get(object.id)?.mark ?? null;
    const over = overridden(state, object);
    cells.set(object.id, {
      id: object.id,
      value: cellValue(state, object),
      valueIn: 1,
      olds: update?.previous && amount > 0 ? [{ value: update.previous.value, beside: cellValue(state, object), place: 1, opacity: amount, struck: 1, leaving: true }] : [],
      struck: removedAmount(drawnMark(state, object)),
      own: tween(mark, mark, 1),
      ownShare: over ? 0 : 1,
    });
  }
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, rows, columns, cells };
}
