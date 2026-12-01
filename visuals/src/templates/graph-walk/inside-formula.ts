import { z } from "zod";
import type { IssueSink, PathPart } from "../../core/issues.js";
import type { ObjectType, SceneObject } from "../../core/objects.js";
import type { AnyState, ItemFacts, SelectionAt } from "../../core/selection.js";
import type { Cover, Measure, Rect, Shape, ViewEnv } from "../../core/template.js";
import type { ActionSeed } from "../../core/timeline.js";
import { reportZodIssues } from "../../core/zod-issues.js";
import { quote } from "../../core/words.js";
import { checkFields, checkLines, kindWord, warnChanges, warnUnits, type FieldNames } from "../formula/check.js";
import { formulaSize } from "../formula/estimate.js";
import { isObject, visitLine, type StepFacts } from "../formula/facts.js";
import { layoutFormula } from "../formula/layout.js";
import { ALIGNS } from "../formula/limits.js";
import { FormulaModel } from "../formula/model.js";
import { FormulaPicture } from "../formula/picture.js";
import { fieldFrames, partFrames, settledFields, settledParts } from "../formula/progress.js";
import { lineSchema } from "../formula/schema.js";
import { formulaItemFacts, formulaLabel, formulaOrder, formulaRegion, formulaShapeList, type HeldState } from "../formula/select.js";
import { applyFields, FORMULA_KINDS, fieldSeeds, namesOf, type Names } from "../formula/state.js";
import type { FormulaContent, FormulaFields, FormulaScene } from "../formula/types.js";
import { make, translate } from "../../render/svg.js";
import type { Inside, InsideDraw, InsideKit, InsideLayout, InsidePaint, PaintAt, Placing, SettledAt } from "./inside.js";
import type { OpenGeo } from "./layout.js";
import type { GwFrame } from "./frame.js";
import type { GwLasting, GwState } from "./state.js";
import type { GwInside, GwStep } from "./types.js";

export const FORMULA_LINE = "formula line";
export const FORMULA_TERM = "formula term";

const TYPES: readonly ObjectType[] = [
  { name: FORMULA_LINE, line: false, hideable: true, noun: "line", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: FORMULA_TERM, line: false, hideable: true, noun: "term", patch: { status: null, badge: false, label: false, sublabel: false } },
];

const FORMULA_LINES = z.array(lineSchema);

const LINE_LIMIT = { recommended: 2, hard: 4 };

export function formulaFields(step: GwStep): FormulaFields {
  return step as unknown as FormulaFields;
}

function stepFacts(steps: readonly GwStep[]): StepFacts[] {
  return steps.map((step) => ({ ...formulaFields(step), mark: step.mark, set: step.set }));
}

function contentOf(inside: GwInside): FormulaContent | null {
  const parsed = FORMULA_LINES.safeParse(inside["lines"]);
  if (!parsed.success || parsed.data.length === 0) return null;
  return { align: inside["align"] === "left" ? "left" : "equals", lines: parsed.data as FormulaContent["lines"] };
}

function held(state: GwState): HeldState {
  return { objects: state.objects, lasting: state.lasting.formula, visible: state.visible };
}

function part(id: string, type: string, path: PathPart[], container: string, label: string | null, hidden: boolean, change: SceneObject["change"]): SceneObject {
  return { id, type, order: 0, path, containers: [container], ends: null, label, sublabel: null, hidden, change };
}

export class FormulaInside implements Inside {
  readonly template = "formula" as const;
  readonly kinds = FORMULA_KINDS;
  readonly model: FormulaModel;
  readonly outer: readonly string[];
  private readonly names: Names;

  constructor(
    readonly holder: string,
    readonly content: FormulaContent,
    readonly base: PathPart[],
    steps: readonly GwStep[],
  ) {
    const scene = { version: 1, template: "formula", title: "", ...content, steps } as unknown as FormulaScene;
    this.model = new FormulaModel(scene);
    this.outer = this.model.lines;
    this.names = namesOf(this.model);
  }

  objects(): SceneObject[] {
    const out: SceneObject[] = [];
    this.content.lines.forEach((line, i) => {
      out.push(part(line.id, FORMULA_LINE, [...this.base, "lines", i], this.holder, line.label ?? null, line.hidden === true, line.change ?? null));
      visitLine(line, i, ({ term, path, holder }) => {
        if (!isObject(term) || term.id === undefined) return;
        out.push(part(term.id, FORMULA_TERM, [...this.base, ...path], holder, null, term.hidden === true, term.change ?? null));
      });
    });
    return out;
  }

  fold(lasting: GwLasting, step: GwStep): GwLasting {
    const formula = applyFields(this.names, lasting.formula, formulaFields(step));
    return formula === lasting.formula ? lasting : { ...lasting, formula };
  }

  seeds(step: GwStep, order: (id: string) => number): ActionSeed[] {
    return fieldSeeds(this.names, formulaFields(step), order);
  }

  layout(measure: Measure, steps: readonly GwStep[]): InsideLayout {
    const geo = layoutFormula(this.content, stepFacts(steps), measure);
    return { anatomy: null, formula: geo, width: geo.width, height: geo.height };
  }

  estimate(steps: readonly GwStep[]): { w: number; h: number } {
    const size = formulaSize(this.content, stepFacts(steps), { runtime: false, titles: [], illustrative: false });
    return { w: size.width, h: size.height };
  }

  paint(at: PaintAt): InsidePaint {
    const fields = fieldFrames({ symbols: this.model.symbols, terms: this.model.terms, prev: at.prev.lasting.formula, cur: at.cur.lasting.formula, wasDrawn: (id) => at.prev.drawn.has(id), timeline: at.timeline, t: at.t, motion: at.motion });
    return { template: "formula", paint: { ...fields, parts: partFrames(this.model.index.ids(), at.prev, at.cur, at.timeline, at.t) } };
  }

  settled(at: SettledAt): InsidePaint {
    return { template: "formula", paint: { ...settledFields(this.model.symbols, this.model.terms, at.state.lasting.formula), parts: settledParts(this.model.index.ids(), at.state) } };
  }

  draw(doc: Document, parent: Element, geo: OpenGeo, env: ViewEnv): InsideDraw | null {
    const formula = geo.formula;
    if (!formula) return null;
    const card = geo.inside;
    make(doc, "rect", { class: "rv-gw-card", x: card.x, y: card.y, width: card.width, height: card.height, rx: 10 }, parent);
    const picture = new FormulaPicture(doc, make(doc, "g", { class: "rv-gw-open-formula", transform: translate(card.x, card.y) }, parent), formula, env);
    return {
      draw: (frame: GwFrame) => {
        const paint = frame.insides.get(this.holder);
        if (paint?.template === "formula") picture.draw({ objects: frame.objects, parts: paint.paint.parts, puts: paint.paint.puts, strikes: paint.paint.strikes, opacity: 1 });
      },
      covers: (at: Placing): Cover[] => picture.covers().map((cover) => ({ rect: { x: at.x + cover.rect.x * at.k, y: at.y + cover.rect.y * at.k, width: cover.rect.width * at.k, height: cover.rect.height * at.k }, radius: cover.radius * at.k })),
    };
  }

  label(id: string, state: AnyState): string {
    return formulaLabel(this.model, id, held(state as GwState));
  }

  facts(id: string, at: SelectionAt): ItemFacts | undefined {
    return formulaItemFacts(this.model, id, at, held(at.state as GwState));
  }

  order(drawn: ReadonlySet<string>): string[] {
    return formulaOrder(this.model, drawn);
  }

  region(geo: OpenGeo, id: string): Rect | undefined {
    return geo.formula ? formulaRegion(geo.formula, id) : undefined;
  }

  shapes(geo: OpenGeo, drawn: ReadonlySet<string>, place: (rect: Rect) => Rect, k: number): Shape[] {
    return geo.formula ? formulaShapeList(geo.formula, drawn, place, k) : [];
  }

  obstructs(id: string): boolean {
    return this.model.kindOf(id) === "line";
  }

  word(id: string): string {
    return kindWord(this.model, id);
  }
}

function checkContent(inside: GwInside, sink: IssueSink, at: PathPart[], id: string): void {
  if (inside["illustrative"] !== undefined) sink.error([...at, "illustrative"], "\"illustrative\" belongs to the whole scene, not to a panel.", "Move it to the top level of the scene.");
  const align = inside["align"];
  if (align !== undefined && !(typeof align === "string" && (ALIGNS as readonly string[]).includes(align))) sink.error([...at, "align"], `Unknown align ${quote(String(align))}.`, `Use ${ALIGNS.map(quote).join(" or ")}.`);
  if (inside["lines"] === undefined) {
    sink.error(at, `The inside of ${quote(id)} has no "lines".`, "A formula inside is { \"template\": \"formula\", \"lines\": [ … ] }: one to two short lines.");
    return;
  }
  const lines = FORMULA_LINES.safeParse(inside["lines"]);
  if (!lines.success) {
    reportZodIssues(lines.error.issues, FORMULA_LINES, inside["lines"], sink.child([...at, "lines"]));
    return;
  }
  checkLines(sink, { align: align === "left" ? "left" : "equals", lines: lines.data as FormulaContent["lines"] }, at, LINE_LIMIT);
}

function checkEntries(insides: readonly Inside[], steps: readonly GwStep[], sink: IssueSink, describe: (id: string) => string | null): void {
  const own = insides.filter((inside): inside is FormulaInside => inside instanceof FormulaInside);
  const names: FieldNames = {
    symbols: own.flatMap((inside) => inside.model.symbols),
    terms: own.flatMap((inside) => inside.model.terms),
    describe: (id) => own.find((inside) => inside.model.get(id) !== undefined)?.word(id) ?? describe(id),
  };
  steps.forEach((step, i) => checkFields(sink, ["steps", i], formulaFields(step), names));
}

export const formulaKit: InsideKit = {
  name: "formula",
  types: TYPES,
  open: (inside, holder, base, steps) => {
    const content = contentOf(inside);
    return content ? new FormulaInside(holder, content, base, steps) : null;
  },
  checkContent,
  checkEntries,
  checkWarnings: (insides, steps, states, sink) => {
    for (const inside of insides) {
      if (!(inside instanceof FormulaInside)) continue;
      warnUnits(sink, inside.content, inside.model.facts.looks, inside.base);
      warnChanges(sink, inside.model, steps.map(formulaFields), states.map((state) => state.lasting.formula));
    }
  },
};
