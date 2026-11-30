import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import { numberText } from "../../core/words.js";
import { FIGURE_NAMES, THRESHOLD_STATUSES, type FigureName } from "./limits.js";
import { walkTerms } from "./terms.js";
import type { AnContent, AnGhost, AnOutcome, AnPart, AnReadout, AnThreshold, AnDecision, AnRule, AnWhole, Figure, TermObject } from "./types.js";

const CAPTIONS: Readonly<Record<FigureName, string>> = { amount: "amount", price: "unit price", value: "value" };

export type AnKind = "whole" | "part" | "figure" | "rule" | "term" | "stored" | "total" | "threshold" | "decision" | "ghost";

export const AN_TYPES: readonly ObjectType[] = [
  { name: "whole", line: false, hideable: false, noun: "whole", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "part", line: false, hideable: true, noun: "part", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "figure", line: false, hideable: false, noun: "figure", patch: { status: null, badge: false, label: false, sublabel: false } },
  { name: "rule", line: false, hideable: true, noun: "rule", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "term", line: false, hideable: true, noun: "term", patch: { status: null, badge: false, label: false, sublabel: false } },
  { name: "stored", line: false, hideable: true, noun: "stored value", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "total", line: false, hideable: true, noun: "total", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "threshold", line: false, hideable: true, noun: "threshold", patch: { status: THRESHOLD_STATUSES, badge: true, label: true, sublabel: false } },
  { name: "decision", line: false, hideable: true, noun: "decision", patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
  { name: "ghost", line: false, hideable: true, noun: "ghost", patch: { status: null, badge: false, label: true, sublabel: true } },
];

export interface AnObject extends SceneObject {
  kind: AnKind;
  part: string | null;
  field: FigureName | null;
}

export interface TermInfo {
  id: string;
  term: TermObject;
  path: PathPart[];
  parent: string | null;
}

export function figureId(part: string, field: FigureName): string {
  return `${part}.${field}`;
}

export function figureText(value: Figure | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  return typeof value === "number" ? numberText(value) : value;
}

export interface AnatomyHost {
  base: PathPart[];
  holder: string | null;
}

export class AnModel {
  readonly index = new ObjectIndex<AnObject>(AN_TYPES);
  readonly parts: string[] = [];
  readonly terms: TermInfo[] = [];
  readonly ghosts: string[] = [];
  readonly readouts: string[] = [];
  readonly partDefs = new Map<string, AnPart>();
  readonly ghostDefs = new Map<string, AnGhost>();
  readonly wholeId: string;
  readonly ruleId: string | null;
  readonly decisionId: string | null;
  readonly storedId: string | null;
  readonly totalId: string | null;
  readonly thresholdId: string | null;
  readonly base: PathPart[];
  private readonly termDefs = new Map<string, TermInfo>();
  private readonly initialTexts = new Map<string, string | null>();

  constructor(
    readonly content: AnContent,
    host: AnatomyHost = { base: [], holder: null },
  ) {
    this.base = host.base;
    const { whole, rule, stored, total, threshold, decision } = content;
    this.wholeId = whole.id;
    this.ruleId = rule?.id ?? null;
    this.decisionId = decision?.id ?? null;
    this.storedId = stored?.id ?? null;
    this.totalId = total?.id ?? null;
    this.thresholdId = threshold?.id ?? null;
    let order = 0;
    const base = host.base;
    const holder = host.holder;
    const add = (id: string, kind: AnKind, type: string, path: PathPart[], containers: string[], label: string | null, sublabel: string | null, hidden: boolean, change: SceneObject["change"], extra: Partial<Pick<AnObject, "part" | "field">> = {}): void => {
      this.index.add({ id, type, kind, order: order++, path: [...base, ...path], containers: holder !== null && kind !== "figure" && containers.length === 0 ? [holder] : containers, ends: null, label, sublabel, hidden, change, part: extra.part ?? null, field: extra.field ?? null });
    };
    const wholeIn = holder !== null ? [holder] : [];
    add(whole.id, "whole", "whole", ["whole", "id"], wholeIn, whole.label, whole.sublabel ?? null, false, whole.change ?? null);
    const inWhole = [whole.id];
    content.parts.forEach((part, i) => {
      add(part.id, "part", "part", ["parts", i, "id"], inWhole, part.label, part.sublabel ?? null, part.hidden === true, part.change ?? null);
      if (!this.partDefs.has(part.id)) {
        this.partDefs.set(part.id, part);
        this.parts.push(part.id);
      }
    });
    for (const part of this.parts) {
      const def = this.partDefs.get(part) as AnPart;
      const at = content.parts.indexOf(def);
      for (const field of FIGURE_NAMES) {
        const id = figureId(part, field);
        add(id, "figure", "figure", ["parts", at, field], [part], null, null, false, null, { part, field });
        this.initialTexts.set(id, figureText(def[field]));
      }
    }
    const readout = (def: AnReadout | AnThreshold | undefined, kind: "stored" | "total" | "threshold", key: string): void => {
      if (!def) return;
      add(def.id, kind, kind, [key, "id"], inWhole, def.label, null, def.hidden === true, def.change ?? null);
      this.readouts.push(def.id);
      this.initialTexts.set(def.id, figureText(def.value));
    };
    if (rule) this.addRule(rule, add, inWhole);
    readout(stored, "stored", "stored");
    readout(total, "total", "total");
    readout(threshold, "threshold", "threshold");
    if (decision) add(decision.id, "decision", "decision", ["decision", "id"], inWhole, decision.label, null, decision.hidden === true, decision.change ?? null);
    content.ghosts.forEach((ghost, i) => {
      add(ghost.id, "ghost", "ghost", ["ghosts", i, "id"], [], ghost.label, ghost.sublabel ?? null, ghost.hidden !== false, null);
      if (!this.ghostDefs.has(ghost.id)) {
        this.ghostDefs.set(ghost.id, ghost);
        this.ghosts.push(ghost.id);
      }
    });
    this.index.seal();
  }

  private addRule(rule: AnRule, add: (id: string, kind: AnKind, type: string, path: PathPart[], containers: string[], label: string | null, sublabel: string | null, hidden: boolean, change: SceneObject["change"]) => void, inWhole: string[]): void {
    add(rule.id, "rule", "rule", ["rule", "id"], inWhole, rule.label ?? null, null, rule.hidden === true, rule.change ?? null);
    walkTerms(rule.terms, ["rule", "terms"], rule.id, 0, (entry) => {
      const term = entry.term;
      if (term.id === undefined) return;
      add(term.id, "term", "term", [...entry.path, "id"], [entry.parent ?? rule.id], null, null, term.hidden === true, term.change ?? null);
      if (this.termDefs.has(term.id)) return;
      const info: TermInfo = { id: term.id, term, path: entry.path, parent: entry.parent };
      this.termDefs.set(term.id, info);
      this.terms.push(info);
    });
  }

  get(id: string): AnObject | undefined {
    return this.index.get(id);
  }

  kindOf(id: string): AnKind | undefined {
    return this.index.get(id)?.kind;
  }

  owns(id: string): boolean {
    return this.index.get(id) !== undefined;
  }

  get whole(): AnWhole {
    return this.content.whole;
  }

  get rule(): AnRule | null {
    return this.content.rule ?? null;
  }

  get decision(): AnDecision | null {
    return this.content.decision ?? null;
  }

  get threshold(): AnThreshold | null {
    return this.content.threshold ?? null;
  }

  get outcomes(): readonly AnOutcome[] {
    return this.content.decision?.outcomes ?? [];
  }

  term(id: string): TermInfo | undefined {
    return this.termDefs.get(id);
  }

  figureIds(part: string): string[] {
    return FIGURE_NAMES.map((field) => figureId(part, field));
  }

  isFigureLike(id: string): boolean {
    const kind = this.kindOf(id);
    return kind === "figure" || kind === "stored" || kind === "total" || kind === "threshold";
  }

  initialText(id: string): string | null {
    return this.initialTexts.get(id) ?? null;
  }

  figureIdsAll(): string[] {
    return [...this.parts.flatMap((part) => this.figureIds(part)), ...this.readouts];
  }

  caption(field: FigureName): string {
    return this.content.captions?.[field] ?? CAPTIONS[field];
  }

  outcome(id: string): AnOutcome | undefined {
    return this.outcomes.find((outcome) => outcome.id === id);
  }
}
