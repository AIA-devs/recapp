import type { Motion } from "../../core/frame.js";
import type { IssueSink, PathPart } from "../../core/issues.js";
import type { ObjectType, SceneObject } from "../../core/objects.js";
import { ID_PATTERN } from "../../core/schema.js";
import type { AnyState, ItemFacts, SelectionAt } from "../../core/selection.js";
import type { Cover, Measure, Rect, Shape, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import type { AnLayout } from "../anatomy/layout.js";
import type { AnPaint } from "../anatomy/state.js";
import type { FormulaGeo } from "../formula/layout.js";
import type { FormulaPaint } from "../formula/progress.js";
import type { GwFrame } from "./frame.js";
import type { OpenGeo } from "./layout.js";
import type { GwLasting, GwState } from "./state.js";
import type { GwInside, GwStep } from "./types.js";

export type InsideName = "anatomy" | "formula";

export interface InsidePictures {
  anatomy: AnLayout | null;
  formula: FormulaGeo | null;
}

export interface InsideLayout extends InsidePictures {
  width: number;
  height: number;
}

export type InsidePaint = { template: "anatomy"; paint: AnPaint } | { template: "formula"; paint: FormulaPaint };

export interface PaintAt {
  step: number;
  before: GwState | null;
  prev: GwState;
  cur: GwState;
  timeline: StepTimeline;
  t: number;
  motion: Motion;
}

export interface SettledAt {
  step: number;
  previous: GwState | null;
  state: GwState;
  t: number;
  motion: Motion;
  momentary: boolean;
}

export interface Placing {
  x: number;
  y: number;
  k: number;
}

export interface InsideDraw {
  draw(frame: GwFrame): void;
  covers(at: Placing): Cover[];
}

export interface Inside {
  readonly template: InsideName;
  readonly holder: string;
  readonly kinds: readonly string[];
  readonly outer: readonly string[];
  objects(): SceneObject[];
  fold(lasting: GwLasting, step: GwStep): GwLasting;
  seeds(step: GwStep, order: (id: string) => number): ActionSeed[];
  layout(measure: Measure, steps: readonly GwStep[]): InsideLayout;
  estimate(steps: readonly GwStep[]): { w: number; h: number };
  paint(at: PaintAt): InsidePaint;
  settled(at: SettledAt): InsidePaint;
  draw(doc: Document, parent: Element, geo: OpenGeo, env: ViewEnv, hatch: string): InsideDraw | null;
  label(id: string, state: AnyState): string;
  facts(id: string, at: SelectionAt, prevDrawn: ReadonlySet<string> | null): ItemFacts | undefined;
  order(drawn: ReadonlySet<string>): string[];
  region(geo: OpenGeo, id: string): Rect | undefined;
  shapes(geo: OpenGeo, drawn: ReadonlySet<string>, place: (rect: Rect) => Rect, k: number): Shape[];
  obstructs(id: string): boolean;
}

export interface InsideKit {
  readonly name: InsideName;
  readonly types: readonly ObjectType[];
  open(inside: GwInside, holder: string, base: PathPart[], steps: readonly GwStep[]): Inside | null;
  checkContent(inside: GwInside, sink: IssueSink, at: PathPart[], id: string): void;
  checkEntries(insides: readonly Inside[], steps: readonly GwStep[], sink: IssueSink, describe: (id: string) => string | null): void;
  checkWarnings(insides: readonly Inside[], steps: readonly GwStep[], states: readonly GwState[], sink: IssueSink): void;
}

export interface InnerId {
  id: string;
  path: PathPart[];
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function tableIds(inside: GwInside, path: PathPart[]): InnerId[] {
  const out: InnerId[] = [];
  list(inside["tables"]).forEach((entry, t) => {
    const table = record(entry);
    const id = table?.["id"];
    if (!table || typeof id !== "string") return;
    const at: PathPart[] = [...path, "tables", t];
    out.push({ id, path: [...at, "id"] });
    const columns = list(table["columns"]).flatMap((column, c) => {
      const name = record(column)?.["id"];
      return typeof name === "string" ? [{ name, c }] : [];
    });
    for (const { name, c } of columns) out.push({ id: `${id}.${name}`, path: [...at, "columns", c, "id"] });
    list(table["rows"]).forEach((row, r) => {
      const name = record(row)?.["id"];
      if (typeof name !== "string") return;
      out.push({ id: `${id}#${name}`, path: [...at, "rows", r, "id"] });
      for (const column of columns) out.push({ id: `${id}#${name}.${column.name}`, path: [...at, "rows", r, "id"] });
    });
  });
  return out;
}

function genericIds(value: unknown, path: PathPart[], out: InnerId[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry, i) => genericIds(entry, [...path, i], out));
    return;
  }
  const object = record(value);
  if (!object) return;
  const id = object["id"];
  if (typeof id === "string" && ID_PATTERN.test(id)) out.push({ id, path: [...path, "id"] });
  for (const [key, entry] of Object.entries(object)) if (key !== "id") genericIds(entry, [...path, key], out);
}

export function innerIds(inside: GwInside, path: PathPart[]): InnerId[] {
  if (inside.template === "table") return tableIds(inside, path);
  const out: InnerId[] = [];
  genericIds(inside, path, out);
  return out;
}
