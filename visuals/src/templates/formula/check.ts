import { checkObjectFields, checkStepCount, warnLength, type Limit } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { childLists, formOf, isObject, visitLine, type Form } from "./facts.js";
import { ALIGNS, FORMULA_LIMITS } from "./limits.js";
import { FormulaModel } from "./model.js";
import type { FormulaSceneInput } from "./schema.js";
import { formulaHooks, putValueText, type FormulaLasting } from "./state.js";
import type { FormulaContent, FormulaFields, FormulaScene, FormulaStep, Term, TermObject } from "./types.js";

const ALLOWED: Readonly<Record<Form, readonly string[]>> = {
  text: ["text", "sub", "sup", "unit", "result"],
  symbol: ["sym", "sub", "sup", "unit", "result"],
  fraction: ["num", "den"],
  group: ["terms", "paren", "result"],
};

const NOUN: Readonly<Record<Form, string>> = { text: "A text", symbol: "A symbol", fraction: "A fraction", group: "A group" };

const SHAPE = ["text", "sym", "sub", "sup", "unit", "num", "den", "terms", "paren", "result"] as const;

const PLAIN = ["hidden", "note", "ref", "data", "change"] as const;

function count(sink: IssueSink, path: PathPart[], value: number, limit: Limit, what: string, hint: string): void {
  if (value > limit.hard) sink.error(path, `${String(value)} ${what}; the limit is ${String(limit.hard)}.`, hint);
  else if (value > limit.recommended) sink.warn(path, `${String(value)} ${what}; up to ${String(limit.recommended)} reads best.`, hint);
}

function present(term: TermObject, key: string): boolean {
  return (term as Record<string, unknown>)[key] !== undefined;
}

function resultName(term: TermObject, path: PathPart[]): string {
  return term.id !== undefined ? quote(term.id) : `the term at ${formatPath(path)}`;
}

function formHint(form: Form, key: string): string {
  if (key === "paren") return "\"paren\" belongs to a group: { \"terms\": [ … ], \"paren\": true }.";
  if (key === "result") return "Wrap the fraction in a group with \"result\": true, such as { \"terms\": [ \"=\", … ], \"result\": true }.";
  return `Put ${key === "unit" ? "the unit" : `the ${quote(key)}`} on the term it belongs to, inside the ${form}.`;
}

interface LineState {
  id: string;
  terms: number;
  depth: number;
  results: { name: string; path: PathPart[] }[];
}

function checkTermObject(sink: IssueSink, path: PathPart[], term: TermObject, line: LineState): void {
  const kinds = [present(term, "text") ? "text" : null, present(term, "sym") ? "sym" : null, present(term, "num") || present(term, "den") ? "num\u0000den" : null, present(term, "terms") ? "terms" : null].filter((kind): kind is string => kind !== null);
  let form: Form | null = formOf(term);
  if (kinds.length === 0) {
    sink.error(path, "This term has none of \"text\", \"sym\", \"num\" and \"den\", or \"terms\".", "A term is one of { \"text\" }, { \"sym\" }, { \"num\", \"den\" } or { \"terms\" }.");
  } else if (kinds.length > 1) {
    const names = kinds.map((kind) => (kind === "num\u0000den" ? "num" : kind));
    sink.error(path, `This term has both ${names.length === 2 ? names.map(quote).join(" and ") : quoteList(names)}.`, "A term is one of { \"text\" }, { \"sym\" }, { \"num\", \"den\" } or { \"terms\" }.");
    form = null;
  }
  if (form === "fraction") {
    if (term.num === undefined) sink.error(path, "This term has \"den\" but no \"num\".", "A fraction needs both: { \"num\": [ … ], \"den\": [ … ] }.");
    if (term.den === undefined) sink.error(path, "This term has \"num\" but no \"den\".", "A fraction needs both: { \"num\": [ … ], \"den\": [ … ] }.");
  }
  if (form !== null) {
    for (const key of SHAPE) {
      if (!present(term, key) || ALLOWED[form].includes(key)) continue;
      sink.error([...path, key], `${NOUN[form]} has no ${quote(key)}.`, formHint(form, key));
    }
  }
  if (term.id === undefined) {
    for (const key of PLAIN) {
      if (!present(term, key)) continue;
      const what = key === "hidden" ? "is hidden but has no \"id\"" : `has ${quote(key)} but no "id"`;
      sink.error([...path, key], `This term ${what}.`, "Give it an id, such as \"base-result\", so that a step can show it.");
    }
  } else if (term.id !== undefined) {
    checkObjectFields(sink, path, term);
  }
  warnLength(sink, [...path, "text"], term.text, FORMULA_LIMITS.text, "The text");
  warnLength(sink, [...path, "sym"], term.sym, FORMULA_LIMITS.text, "The symbol");
  warnLength(sink, [...path, "sub"], term.sub, FORMULA_LIMITS.script, "The subscript");
  warnLength(sink, [...path, "sup"], term.sup, FORMULA_LIMITS.script, "The superscript");
  warnLength(sink, [...path, "unit"], term.unit, FORMULA_LIMITS.unit, "The unit");
  if (term.result === true) line.results.push({ name: resultName(term, path), path });
}

function checkTerms(sink: IssueSink, path: PathPart[], terms: readonly Term[], level: number, line: LineState): void {
  line.depth = Math.max(line.depth, level);
  terms.forEach((term, i) => {
    const at: PathPart[] = [...path, i];
    line.terms++;
    if (!isObject(term)) {
      if (term === "") sink.error(at, "This term is an empty string.", "Leave it out, or write the operator, such as \"=\".");
      return;
    }
    checkTermObject(sink, at, term, line);
    for (const list of childLists(term)) {
      if (list.terms.length === 0) sink.error([...at, list.key], `The ${quote(list.key)} of this ${list.key === "terms" ? "group" : "fraction"} is empty.`, "Write at least one term, such as { \"sym\": \"W\" }.");
      checkTerms(sink, [...at, list.key], list.terms, level + 1, line);
    }
  });
}

export function checkLines(sink: IssueSink, content: FormulaContent, base: PathPart[], lineLimit: Limit = FORMULA_LIMITS.lines): void {
  const lines = content.lines;
  if (lines.length === 0 || lines.length > FORMULA_LIMITS.lines.hard) {
    sink.error([...base, "lines"], `A formula has one to four lines; this one has ${String(lines.length)}.`, "Keep the lines the narration says; put a second derivation into its own scene.");
  } else count(sink, [...base, "lines"], lines.length, lineLimit, "lines", "Keep the lines the narration says; put a second derivation into its own scene.");
  lines.forEach((line, i) => {
    const path: PathPart[] = [...base, "lines", i];
    checkObjectFields(sink, path, line);
    warnLength(sink, [...path, "label"], line.label, FORMULA_LIMITS.label, "The label");
    const state: LineState = { id: line.id, terms: 0, depth: 0, results: [] };
    if (line.terms.length === 0) sink.error([...path, "terms"], `Line ${quote(line.id)} has no terms.`, "Write at least one term, such as { \"sym\": \"W\" }.");
    checkTerms(sink, [...path, "terms"], line.terms, 0, state);
    count(sink, [...path, "terms"], state.terms, FORMULA_LIMITS.terms, `terms in line ${quote(line.id)}, strings included`, "Continue in a line that starts with \"=\", or move words into the line's label.");
    if (state.depth > FORMULA_LIMITS.nesting.hard) sink.error([...path, "terms"], `Line ${quote(line.id)} nests fractions and groups ${String(state.depth)} levels deep.`, "Write the inner part as a line of its own.");
    else if (state.depth > FORMULA_LIMITS.nesting.recommended) sink.warn([...path, "terms"], `Line ${quote(line.id)} nests fractions and groups ${String(state.depth)} levels deep; up to ${String(FORMULA_LIMITS.nesting.recommended)} reads best.`, "Write the inner part as a line of its own.");
    const [first, second] = state.results;
    if (first && second) sink.error(second.path, `Line ${quote(line.id)} has two results: ${first.name} and ${second.name}.`, "A line has one result; put the rest in a line of its own.");
  });
}

function suggestion(id: string, candidates: readonly string[]): string {
  const match = didYouMean(id, candidates);
  return match === undefined ? "" : `${match} `;
}

export function kindWord(model: FormulaModel, id: string): string {
  if (model.kindOf(id) === "line") return "a line";
  const form = model.get(id)?.form;
  return form === "fraction" ? "a fraction" : form === "group" ? "a group" : form === "text" ? "a text" : "a term";
}

export interface FieldNames {
  symbols: readonly string[];
  terms: readonly string[];
  describe(id: string): string | null;
}

export function checkFields(sink: IssueSink, base: PathPart[], step: FormulaFields, names: FieldNames): void {
  const puts = Object.entries(step.put ?? {});
  count(sink, [...base, "put"], puts.length, FORMULA_LIMITS.put, "entries in \"put\"", "Put a few values in one step, and the rest in the next.");
  for (const [id, value] of puts) {
    const path: PathPart[] = [...base, "put", id];
    if (!names.symbols.includes(id)) {
      const kind = names.describe(id);
      if (kind === null) sink.error(path, `No term with id ${quote(id)}.`, `${suggestion(id, names.symbols)}Symbols: ${names.symbols.join(", ")}.`);
      else sink.error(path, `"put" names ${quote(id)}, which is ${kind}, not a symbol.`, "\"put\" gives a value to a symbol term { \"sym\": … }. To show a hidden term, use \"show\".");
    }
    if (putValueText(value) === undefined) sink.error(path, `"put.${id}" must be a number, a short string or null.`, "Write 2, or \"2\" for exactly that text.");
  }
  const strikes = Object.entries(step.strike ?? {});
  count(sink, [...base, "strike"], strikes.length, FORMULA_LIMITS.strike, "entries in \"strike\"", "Strike the one or two terms the narration says are wrong.");
  for (const [id, value] of strikes) {
    const path: PathPart[] = [...base, "strike", id];
    if (!names.terms.includes(id)) {
      const kind = names.describe(id);
      if (kind === null) sink.error(path, `No term with id ${quote(id)}.`, `${suggestion(id, names.terms)}Terms: ${names.terms.join(", ")}.`);
      else sink.error(path, `"strike" names ${quote(id)}, ${kind}.`, "\"strike\" takes the id of a term. Strike the term that holds the wrong assumption.");
    }
    if (value !== true && value !== null) sink.error(path, `"strike.${id}" must be true or null.`, "Write true to strike the term, null to remove the stroke.");
  }
}

export function warnUnits(sink: IssueSink, content: FormulaContent, looks: ReadonlyMap<string, readonly string[]>, base: PathPart[]): void {
  content.lines.forEach((line, i) =>
    visitLine(line, i, ({ term, path }) => {
      if (!isObject(term) || formOf(term) !== "symbol" || term.unit === undefined) return;
      if (term.id !== undefined && looks.has(term.id)) return;
      const name = term.id !== undefined ? term.id : term.sym ?? "";
      sink.warn([...base, ...path], `Symbol ${quote(name)} has a unit but no step puts a value in it, so the unit is never drawn.`, term.id !== undefined ? "Put a value in it with \"put\", or leave the unit out." : "Give the symbol an id and put a value in it with \"put\", or leave the unit out.");
    }),
  );
}

function checkStructure(model: FormulaModel, scene: FormulaScene, input: FormulaSceneInput, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: lines and terms together. Rename one of the two.");
  }
  if (input.align !== undefined && !(ALIGNS as readonly string[]).includes(input.align)) sink.error(["align"], `Unknown align ${quote(input.align)}.`, `Use ${ALIGNS.map(quote).join(" or ")}.`);
  checkLines(sink, scene, []);
  warnUnits(sink, scene, model.facts.looks, []);
}

export function termSetError(sink: IssueSink, index: number, id: string): void {
  sink.error(["steps", index, "set", id], "A term takes no \"set\".", "Change a symbol's value with \"put\", strike it with \"strike\", or show and hide it.");
}

function withoutTermSet(model: FormulaModel, step: FormulaStep, index: number, sink: IssueSink): FormulaStep {
  const set = step.set;
  if (!set) return step;
  const kept: NonNullable<FormulaStep["set"]> = {};
  let changed = false;
  for (const [id, patch] of Object.entries(set)) {
    if (model.kindOf(id) === "term") {
      termSetError(sink, index, id);
      changed = true;
    } else kept[id] = patch;
  }
  return changed ? { ...step, set: kept } : step;
}

export function warnChanges(sink: IssueSink, model: FormulaModel, steps: readonly FormulaFields[], lasting: readonly FormulaLasting[]): void {
  steps.forEach((step, i) => {
    const prev = lasting[i];
    const cur = lasting[i + 1];
    if (!prev || !cur) return;
    for (const id of Object.keys(step.put ?? {})) {
      if (!model.symbols.includes(id) || putValueText(step.put?.[id]) === undefined) continue;
      if ((prev.puts.get(id) ?? null) === (cur.puts.get(id) ?? null)) sink.warn(["steps", i, "put", id], `The "put" entry for ${quote(id)} changes nothing: ${cur.puts.has(id) ? "it has that value" : "it has no value"} here already.`, "Remove it from \"put\".");
    }
    for (const id of Object.keys(step.strike ?? {})) {
      const value = step.strike?.[id];
      if (model.kindOf(id) !== "term" || (value !== true && value !== null)) continue;
      if (prev.strikes.has(id) === cur.strikes.has(id)) sink.warn(["steps", i, "strike", id], `The "strike" entry for ${quote(id)} changes nothing: it is ${cur.strikes.has(id) ? "struck" : "not struck"} here already.`, "Remove it from \"strike\".");
    }
  });
}

export function checkFormula(input: FormulaSceneInput, scene: FormulaScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const before = sink.errors.length;
  const model = new FormulaModel(scene);
  checkStructure(model, scene, input, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  const names: FieldNames = { symbols: model.symbols, terms: model.terms, describe: (id) => (model.get(id) ? kindWord(model, id) : null) };
  scene.steps.forEach((step, i) => checkFields(sink, ["steps", i], step, names));
  const steps = scene.steps.map((step, i) => withoutTermSet(model, step, i, sink));
  const machine = new StepMachine(model.index, steps, formulaHooks(model));
  const refs = machine.refs(sink);
  steps.forEach((step, index) => refs.checkCommon(index, step));
  if (sink.errors.length > before) return;
  warnChanges(sink, model, scene.steps, machine.states.map((state) => state.lasting));
}
