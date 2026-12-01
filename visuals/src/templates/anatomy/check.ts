import { checkObjectFields, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import type { ObjectState } from "../../core/state.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { ANATOMY_LIMITS, FIGURE_NAMES, OPS } from "./limits.js";
import { AnModel, figureId } from "./model.js";
import type { AnInstance } from "./state.js";
import { formsOf, nesting, walkTerms } from "./terms.js";
import type { AnContent, AnPart, Figure, Term, TermObject } from "./types.js";

export function figureProblem(value: unknown): "empty" | "long" | "type" | null {
  if (typeof value === "number") return Number.isFinite(value) ? null : "type";
  if (typeof value !== "string") return "type";
  if (value.length === 0) return "empty";
  return value.length > ANATOMY_LIMITS.figure.hard ? "long" : null;
}

function checkFigure(sink: IssueSink, path: PathPart[], owner: string, name: string, value: Figure | undefined, what: string): void {
  if (value === undefined) return;
  const problem = figureProblem(value);
  const given = what === "Figure";
  const lead = given ? `"figures" gives ${quote(owner)}` : `${what} ${quote(owner)} has`;
  const text = (article: string) => (given ? `${article} text` : `${article} ${quote(name)}`);
  if (problem === "empty" || problem === "type") sink.error(path, `${lead} ${text(problem === "empty" ? "an empty" : "a bad")}.`, "Write a number, a short text such as \"?\", or leave the field out.");
  else if (problem === "long") sink.error(path, `${lead} ${given ? "a text" : quote(name)} of ${String((value as string).length)} characters; the limit is ${String(ANATOMY_LIMITS.figure.hard)}.`, "Write a short text such as \"$737k\"; put the exact figure in the object's \"data\".");
  else if (typeof value === "string" && value.length > ANATOMY_LIMITS.figure.recommended) sink.warn(path, `${lead} ${given ? "a text" : quote(name)} of ${String(value.length)} characters; up to ${String(ANATOMY_LIMITS.figure.recommended)} reads best.`, "A long figure widens every part.");
}

function termCount(sink: IssueSink, path: PathPart[], terms: readonly Term[], what: string): void {
  countLimit(sink, path, terms.length, ANATOMY_LIMITS.terms, what, "Write the long part as a second rule, or leave out terms the narration does not use.");
}

function checkTerm(sink: IssueSink, model: AnModel, entry: { term: TermObject; path: PathPart[] }, base: PathPart[]): void {
  const { term } = entry;
  const path = [...base, ...entry.path];
  const forms = formsOf(term);
  const fraction = term.num !== undefined || term.den !== undefined;
  const name = term.id !== undefined ? `Term ${quote(term.id)}` : formatPath(path);
  if (forms.length === 0) sink.error(path, `${name} has none of "text", "sym", "num" and "den", or "terms".`, "A term is one of { \"text\" }, { \"sym\" }, { \"num\", \"den\" } or { \"terms\" }.");
  else if (forms.length > 1) {
    const words = { text: "\"text\"", symbol: "\"sym\"", fraction: "\"num\"", group: "\"terms\"" } as const;
    sink.error(path, `${name} has both ${words[forms[0] as keyof typeof words]} and ${words[forms[1] as keyof typeof words]}.`, "A term is one of { \"text\" }, { \"sym\" }, { \"num\", \"den\" } or { \"terms\" }.");
  }
  if (fraction && (term.num === undefined || term.den === undefined)) sink.error(path, `${name} has ${term.num !== undefined ? "\"num\" but no \"den\"" : "\"den\" but no \"num\""}.`, "A fraction needs both: { \"num\": [ … ], \"den\": [ … ] }.");
  const form = forms[0];
  if (form === "fraction" || form === "group") {
    for (const key of ["unit", "sub", "sup"] as const) {
      if (term[key] !== undefined) sink.error([...path, key], `A ${form} has no ${quote(key)}.`, "Put it on the term it belongs to, inside the " + form + ".");
    }
  }
  if (form === "fraction" && term.paren !== undefined) sink.error([...path, "paren"], `A fraction has no "paren".`, "Wrap the fraction in a group: { \"terms\": [ … ], \"paren\": true }.");
  if (form !== undefined && form !== "group" && term.paren !== undefined) sink.error([...path, "paren"], `A ${form} has no "paren".`, "Wrap it in a group: { \"terms\": [ … ], \"paren\": true }.");
  if (term.result !== undefined) sink.error([...path, "result"], "A rule has no \"result\" term.", "The rule's result is the total: add \"total\" to the scene, and the evaluated row ends with it.");
  if (term.id === undefined) {
    for (const key of ["hidden", "note", "ref", "data", "change"] as const) {
      if (term[key] !== undefined) sink.error([...path, key], `${name} has ${quote(key)} but no "id".`, "Give it an id, such as \"v-calls\", so that a step can name it.");
    }
  } else {
    checkObjectFields(sink, path, { note: term.note, ref: term.ref, data: term.data });
  }
  if (term.figure !== undefined) {
    if (form !== "symbol") sink.error([...path, "figure"], `${name} is ${form === undefined ? "not a symbol" : form === "text" ? "text" : `a ${form}`}, so it cannot stand for a figure.`, "Write it as a symbol: { \"sym\": \"V\", \"sub\": \"A\", \"figure\": \"a.value\" }.");
    else if (!model.isFigureLike(term.figure) || model.kindOf(term.figure) === "threshold") {
      sink.error([...path, "figure"], `No figure, "stored" or "total" with id ${quote(term.figure)}.`, `${didYouMean(term.figure, model.figureIdsAll()) ?? ""} Figures are "<part>.amount", "<part>.price" and "<part>.value"; readouts are ${quoteList(model.readouts.filter((id) => id !== model.thresholdId))}.`.trim());
    }
  }
}

function checkRule(sink: IssueSink, model: AnModel, base: PathPart[]): void {
  const rule = model.rule;
  if (!rule) return;
  const at = [...base, "rule"];
  checkObjectFields(sink, at, { label: rule.label, note: rule.note, ref: rule.ref, data: rule.data });
  const rows = (terms: readonly Term[], path: PathPart[], what: string): void => {
    if (terms.length === 0) sink.error(path, `${what} has no terms.`, "Write at least one term, such as { \"sym\": \"L\" }.");
    else termCount(sink, path, terms, what);
  };
  rows(rule.terms, [...at, "terms"], `Rule ${quote(rule.id)}`);
  rule.terms.forEach((term, i) => {
    if (term === "") sink.error([...at, "terms", i], `${formatPath([...at, "terms", i])} is an empty string.`, "Leave it out, or write the operator, such as \"=\".");
  });
  walkTerms(rule.terms, ["rule", "terms"], rule.id, 0, (entry) => {
    checkTerm(sink, model, entry, base);
    for (const key of ["num", "den", "terms"] as const) {
      const list = entry.term[key];
      if (!Array.isArray(list)) continue;
      const path = [...base, ...entry.path, key];
      rows(list, path, `${formatPath(path)}`);
      list.forEach((child, i) => {
        if (child === "") sink.error([...path, i], `${formatPath([...path, i])} is an empty string.`, "Leave it out, or write the operator, such as \"=\".");
      });
    }
  });
  if (nesting(rule.terms) > ANATOMY_LIMITS.nesting) sink.error([...at, "terms"], `Rule ${quote(rule.id)} nests fractions and groups ${String(nesting(rule.terms))} levels deep.`, "Write the inner part as a rule of its own, or flatten it.");
}

export function checkAnatomyContent(content: Partial<AnContent>, sink: IssueSink, base: PathPart[], hosted = false): AnModel | null {
  const whole = content.whole;
  if (!whole) {
    sink.error([...base, "whole"], "An anatomy needs a \"whole\".", "Write { \"id\": \"pool\", \"label\": \"Pool 0xab…12\" }: the object being opened.");
    return null;
  }
  if ((whole as { hidden?: unknown }).hidden !== undefined) sink.error([...base, "whole", "hidden"], "An anatomy needs a \"whole\" that is always drawn.", "Leave \"hidden\" out: the whole is the card that holds everything else.");
  const parts: AnPart[] = Array.isArray(content.parts) ? content.parts : [];
  if (parts.length < 1 || parts.length > ANATOMY_LIMITS.parts.hard) {
    sink.error([...base, "parts"], `An anatomy has one to four parts; this one has ${String(parts.length)}.`, "Keep the parts the narration names; fold the others into one part named for them.");
    return null;
  }
  const full: AnContent = { ...content, whole, parts, ghosts: content.ghosts ?? [] };
  const model = new AnModel(full, { base, holder: null });
  for (const duplicate of hosted ? [] : model.index.duplicates) {
    sink.error(duplicate.path, `The id ${quote(String(duplicate.path.length > 0 ? lastId(full, duplicate.path) : ""))} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: the whole, parts, rule, terms, readouts, decision and ghosts together. Rename one of the two.");
  }
  if (parts.length > ANATOMY_LIMITS.parts.recommended) sink.warn([...base, "parts"], `${String(parts.length)} parts; up to ${String(ANATOMY_LIMITS.parts.recommended)} reads best.`, "Keep the parts the narration names; fold the others into one part named for them.");
  checkObjectFields(sink, [...base, "whole"], whole);
  parts.forEach((part, i) => {
    const path = [...base, "parts", i];
    checkObjectFields(sink, path, part);
    for (const name of FIGURE_NAMES) checkFigure(sink, [...path, name], part.id, name, part[name], "Part");
  });
  for (const name of FIGURE_NAMES) {
    const caption = content.captions?.[name];
    if (caption !== undefined) warnLength(sink, [...base, "captions", name], caption, ANATOMY_LIMITS.caption, "The caption");
  }
  checkRule(sink, model, base);
  for (const key of ["stored", "total"] as const) {
    const readout = content[key];
    if (!readout) continue;
    checkObjectFields(sink, [...base, key], readout);
    checkFigure(sink, [...base, key, "value"], readout.id, "value", readout.value, key === "stored" ? "Stored value" : "Total");
  }
  const threshold = content.threshold;
  if (threshold) {
    checkObjectFields(sink, [...base, "threshold"], threshold);
    checkFigure(sink, [...base, "threshold", "value"], threshold.id, "value", threshold.value, "Threshold");
    if (!content.total) sink.error([...base, "threshold"], `${quote(threshold.id)} needs a "total" to check.`, "Add \"total\", or show the bound as a part's figure.");
    if (threshold.op !== undefined && !(OPS as readonly string[]).includes(threshold.op)) sink.error([...base, "threshold", "op"], `Unknown "op" ${quote(threshold.op)}.`, "Use \">=\", \">\", \"<=\" or \"<\".");
  }
  const decision = content.decision;
  if (decision) {
    const path = [...base, "decision"];
    checkObjectFields(sink, path, decision);
    countLimit(sink, [...path, "outcomes"], decision.outcomes.length, ANATOMY_LIMITS.outcomes, "outcomes", "Keep the two outcomes the narration chooses between.");
    const seen = new Set<string>();
    decision.outcomes.forEach((outcome, i) => {
      if (seen.has(outcome.id)) sink.error([...path, "outcomes", i, "id"], `Decision ${quote(decision.id)} has two outcomes ${quote(outcome.id)}.`, "Give each outcome its own id.");
      seen.add(outcome.id);
    });
  }
  checkGhosts(sink, model, full, base);
  return model;
}

function lastId(content: AnContent, path: readonly PathPart[]): string {
  let current: unknown = content;
  for (const part of path.slice(0, -1)) {
    if (typeof current !== "object" || current === null) return "";
    current = (current as Record<string | number, unknown>)[part];
  }
  const id = typeof current === "object" && current !== null ? (current as { id?: unknown }).id : undefined;
  return typeof id === "string" ? id : "";
}

function checkGhosts(sink: IssueSink, model: AnModel, content: AnContent, base: PathPart[]): void {
  countLimit(sink, [...base, "ghosts"], content.ghosts.length, ANATOMY_LIMITS.ghosts, "ghosts", "Keep the one counterfactual the story needs.");
  const seen = new Map<string, string>();
  content.ghosts.forEach((ghost, i) => {
    const path = [...base, "ghosts", i];
    if (ghost.hidden !== true) sink.error([...path, "hidden"], `The ghost ${quote(ghost.id)} is not hidden at the start.`, "Add \"hidden\": true, \"show\" it at the step that says what would have happened, and \"hide\" it at the next.");
    if ((ghost as { change?: unknown }).change !== undefined) sink.error([...path, "change"], "A ghost has no \"change\".", "Mark the real object; the ghost is what did not happen.");
    if ((ghost as { ref?: unknown }).ref !== undefined) sink.error([...path, "ref"], "A ghost has no \"ref\".", "Put the code reference on the real object.");
    const kind = model.kindOf(ghost.of);
    if (kind !== "part" && kind !== "total" && kind !== "decision") {
      sink.error([...path, "of"], kind === undefined ? `No object with id ${quote(ghost.of)}.` : `Ghost ${quote(ghost.id)} stands beside ${quote(ghost.of)}, ${kind === "ghost" ? "a ghost" : `a ${kind}`}.`, "A ghost stands beside a part, the total or the decision.");
    } else {
      const known = seen.get(ghost.of);
      if (known !== undefined) sink.error([...path, "of"], `Ghosts ${quote(known)} and ${quote(ghost.id)} both stand beside ${quote(ghost.of)}.`, "Keep one; say the other in \"say\".");
      else seen.set(ghost.of, ghost.id);
    }
    warnLength(sink, [...path, "label"], ghost.label, { recommended: 24, hard: 60 }, "The label");
    checkObjectFields(sink, path, { note: ghost.note, data: ghost.data });
  });
}

interface StepLike {
  figures?: unknown;
  evaluate?: unknown;
  decide?: unknown;
  show?: string[] | undefined;
  hide?: string[] | undefined;
}

function entries(value: unknown): [string, unknown][] {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? Object.entries(value) : [];
}

function kindWord(model: AnModel, id: string): string {
  const kind = model.kindOf(id);
  if (kind === "stored") return "the stored value";
  if (kind === "total") return "the total";
  return kind === undefined ? "something else" : `a ${kind}`;
}

export function checkAnatomyEntries(models: readonly AnModel[], steps: readonly StepLike[], sink: IssueSink): void {
  const find = (id: string) => models.find((model) => model.owns(id));
  const figureList = () => models.flatMap((model) => model.figureIdsAll());
  steps.forEach((step, i) => {
    const base: PathPart[] = ["steps", i];
    const figures = entries(step.figures);
    if (figures.length > ANATOMY_LIMITS.figuresPerStep.hard) sink.error([...base, "figures"], `${String(figures.length)} entries in "figures"; the limit is ${String(ANATOMY_LIMITS.figuresPerStep.hard)}.`, "Change the figures the narration names in this step, and the rest in the next.");
    else if (figures.length > ANATOMY_LIMITS.figuresPerStep.recommended) sink.warn([...base, "figures"], `${String(figures.length)} entries in "figures"; up to ${String(ANATOMY_LIMITS.figuresPerStep.recommended)} reads best.`);
    for (const [id, value] of figures) {
      const path = [...base, "figures", id];
      const model = find(id);
      if (!model || !model.isFigureLike(id)) {
        if (model) sink.error(path, `${quote(id)} is ${kindWord(model, id)}. "figures" takes figure ids and readout ids.`, model.kindOf(id) === "part" ? `Write ${quoteList(FIGURE_NAMES.map((name) => figureId(id, name)))}.` : `Figures are "<part>.amount", "<part>.price" and "<part>.value"; readouts are ${quoteList(model.readouts)}.`);
        else sink.error(path, `No figure or readout with id ${quote(id)}.`, `${didYouMean(id, figureList()) ?? ""} Figures are "<part>.amount", "<part>.price" and "<part>.value"; readouts are ${quoteList(models.flatMap((entry) => entry.readouts))}.`.trim());
        continue;
      }
      if (value === null) continue;
      checkFigure(sink, path, id, id, value as Figure, "Figure");
    }
    for (const [id, value] of entries(step.evaluate)) {
      const path = [...base, "evaluate", id];
      const model = find(id);
      if (!model) sink.error(path, `No rule with id ${quote(id)}.`, `Write { "rule": true } with the id of the rule${models.length > 0 ? `: ${quoteList(models.flatMap((entry) => (entry.ruleId === null ? [] : [entry.ruleId])))}` : ""}.`);
      else if (id !== model.ruleId) sink.error(path, `"evaluate" names ${quote(id)}, which is not a rule.`, model.ruleId === null ? "This anatomy has no rule." : `Write { ${quote(model.ruleId)}: true } with the id of the rule.`);
      else if (value !== true && value !== null) sink.error(path, `"evaluate" takes true or null for ${quote(id)}.`, "Write true to draw the evaluated row, null to take it away.");
    }
    for (const [id, value] of entries(step.decide)) {
      const path = [...base, "decide", id];
      const model = find(id);
      if (!model) sink.error(path, `No decision with id ${quote(id)}.`, "\"decide\" takes the id of the decision.");
      else if (id !== model.decisionId) sink.error(path, `"decide" names ${quote(id)}, which is not a decision.`, model.decisionId === null ? "This anatomy has no decision." : `Write { ${quote(model.decisionId)}: "<outcome id>" }.`);
      else if (typeof value === "string" && model.outcome(value) === undefined) sink.error(path, `Decision ${quote(id)} has no outcome ${quote(value)}.`, `Outcomes: ${model.outcomes.map((outcome) => outcome.id).join(", ")}.`);
    }
  });
}

export interface StateLike {
  index: number;
  objects: ReadonlyMap<string, ObjectState>;
}

function numeric(text: string | null): number | null {
  return text !== null && /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

function meets(op: string, total: number, bound: number): boolean {
  return op === ">=" ? total >= bound : op === ">" ? total > bound : op === "<=" ? total <= bound : total < bound;
}

export function checkAnatomyWarnings(instances: readonly AnInstance[], steps: readonly StepLike[], states: readonly StateLike[], sink: IssueSink): void {
  for (const instance of instances) {
    const model = instance.model;
    const rule = model.rule;
    if (rule && !instance.everEvaluated() && model.terms.some((info) => info.term.figure !== undefined)) sink.warn(["steps"], `No step evaluates ${quote(rule.id)}, so its figures are never put in.`, `Add "evaluate": { ${quote(rule.id)}: true } to the step that adds them up.`);
    steps.forEach((step, i) => {
      const before = instance.lasting(i - 1);
      const after = instance.lasting(i);
      const base: PathPart[] = ["steps", i];
      for (const [id] of entries(step.figures)) {
        if (!model.isFigureLike(id) || before.texts.get(id) !== after.texts.get(id)) continue;
        sink.warn([...base, "figures", id], `The "figures" entry for ${quote(id)} changes nothing: its text is ${quote(after.texts.get(id) ?? "—")} here already.`, "Remove it from \"figures\".");
      }
      const evaluates = entries(step.evaluate).some(([id, value]) => id === model.ruleId && value === true);
      const decides = entries(step.decide).some(([id, value]) => id === model.decisionId && typeof value === "string");
      if (evaluates && decides) sink.warn(base, `Step ${String(i + 1)} evaluates ${quote(model.ruleId ?? "")} and decides ${quote(model.decisionId ?? "")} at once.`, "Evaluate in one step and decide in the next, so the decision follows the total.");
      if (rule && after.evaluated.has(rule.id)) {
        for (const info of model.terms) {
          const figure = info.term.figure;
          if (figure !== undefined && model.isFigureLike(figure) && after.texts.get(figure) === null && (evaluates || !before.evaluated.has(rule.id))) {
            sink.warn([...base, "evaluate"], `At step ${String(i + 1)} the evaluated rule shows — for ${quote(figure)}, which has no text.`, "Give the figure a text in its definition or with \"figures\".");
          }
        }
      }
      const threshold = model.threshold;
      const state = states[i + 1];
      if (threshold && model.totalId !== null && state) {
        const status = state.objects.get(threshold.id)?.status;
        const total = numeric(after.texts.get(model.totalId) ?? null);
        const bound = numeric(after.texts.get(threshold.id) ?? null);
        if ((status === "ok" || status === "error") && total !== null && bound !== null) {
          const op = threshold.op ?? ">=";
          const glyph = { ">=": "≥", ">": ">", "<=": "≤", "<": "<" }[op];
          if (meets(op, total, bound) !== (status === "ok")) sink.warn(["steps", i], `Threshold ${quote(threshold.id)} is ${status} at step ${String(i + 1)}, but the total ${String(total)} is ${status === "ok" ? "not " : ""}${glyph} ${String(bound)}.`, "Set the status the two numbers give, or leave the status out.");
        }
      }
    });
    model.ghosts.forEach((id) => {
      const index = model.content.ghosts.findIndex((ghost) => ghost.id === id);
      const at = [...model.base, "ghosts", index];
      const shown = steps.some((step) => step.show?.includes(id));
      const hidden = steps.some((step) => step.hide?.includes(id));
      if (!shown) sink.warn(at, `The ghost ${quote(id)} is never shown.`, "Show it at the step that says what would have happened.");
      else if (!hidden) sink.warn(at, `The ghost ${quote(id)} is shown and never hidden again.`, "Hide it at the step after the one that says what would have happened.");
    });
  }
}
