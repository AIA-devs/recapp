import type { PathPart } from "../../core/issues.js";
import { numberText } from "../../core/words.js";
import type { FormulaContent, FormulaFields, FormulaLine, PutValue, Term, TermObject } from "./types.js";

export type Form = "text" | "symbol" | "fraction" | "group";

export function formOf(term: TermObject): Form | null {
  const forms: Form[] = [];
  if (term.text !== undefined) forms.push("text");
  if (term.sym !== undefined) forms.push("symbol");
  if (term.num !== undefined || term.den !== undefined) forms.push("fraction");
  if (term.terms !== undefined) forms.push("group");
  return forms.length === 1 ? (forms[0] ?? null) : null;
}

export function isObject(term: Term): term is TermObject {
  return typeof term !== "string";
}

export function putText(value: string | number): string {
  if (typeof value !== "number") return value;
  const plain = numberText(value);
  const negative = plain.startsWith("-");
  const [whole = "", fraction] = (negative ? plain.slice(1) : plain).split(".");
  const grouped = whole.length >= 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  return `${negative ? "−" : ""}${grouped}${fraction !== undefined ? `.${fraction}` : ""}`;
}

export interface TermVisit {
  term: Term;
  path: PathPart[];
  depth: number;
  holder: string;
  parent: TermObject | null;
}

export function childLists(term: TermObject): { key: "num" | "den" | "terms"; terms: Term[] }[] {
  const out: { key: "num" | "den" | "terms"; terms: Term[] }[] = [];
  if (term.num !== undefined) out.push({ key: "num", terms: term.num });
  if (term.den !== undefined) out.push({ key: "den", terms: term.den });
  if (term.terms !== undefined) out.push({ key: "terms", terms: term.terms });
  return out;
}

export function visitTerms(terms: readonly Term[], path: PathPart[], holder: string, depth: number, parent: TermObject | null, visit: (entry: TermVisit) => void): void {
  terms.forEach((term, i) => {
    const at: PathPart[] = [...path, i];
    visit({ term, path: at, depth, holder, parent });
    if (!isObject(term)) return;
    const inner = term.id ?? holder;
    for (const list of childLists(term)) visitTerms(list.terms, [...at, list.key], inner, depth + 1, term, visit);
  });
}

export function visitLine(line: FormulaLine, index: number, visit: (entry: TermVisit) => void): void {
  visitTerms(line.terms, ["lines", index, "terms"], line.id, 0, null, visit);
}

export interface StepFacts extends FormulaFields {
  mark?: Record<string, string> | undefined;
  set?: Record<string, { badge?: string | null | undefined; label?: string | null | undefined }> | undefined;
  callout?: readonly unknown[] | undefined;
}

export interface FormulaFacts {
  looks: Map<string, string[]>;
  marked: Set<string>;
  labels: Map<string, string[]>;
  badges: Map<string, string[]>;
  callouts: boolean;
}

export function formulaFacts(content: FormulaContent, steps: readonly StepFacts[]): FormulaFacts {
  const looks = new Map<string, string[]>();
  const marked = new Set<string>();
  const labels = new Map<string, string[]>();
  const badges = new Map<string, string[]>();
  const lineIds = new Set<string>();
  content.lines.forEach((line, i) => {
    lineIds.add(line.id);
    if (line.label !== undefined) labels.set(line.id, [line.label]);
    if (line.change !== undefined) marked.add(line.id);
    visitLine(line, i, ({ term }) => {
      if (isObject(term) && term.id !== undefined && term.change !== undefined) marked.add(term.id);
    });
  });
  const add = (map: Map<string, string[]>, key: string, value: string): void => {
    const list = map.get(key) ?? [];
    if (!list.includes(value)) list.push(value);
    map.set(key, list);
  };
  for (const step of steps) {
    for (const [id, value] of Object.entries(step.put ?? {})) {
      if (typeof value === "number" || typeof value === "string") add(looks, id, putText(value as Exclude<PutValue, null>));
    }
    for (const [id, value] of Object.entries(step.mark ?? {})) if (value !== "none") marked.add(id);
    for (const [id, patch] of Object.entries(step.set ?? {})) {
      if (!lineIds.has(id)) continue;
      if (typeof patch.label === "string") add(labels, id, patch.label);
      if (typeof patch.badge === "string") add(badges, id, patch.badge);
    }
  }
  return { looks, marked, labels, badges, callouts: steps.some((step) => (step.callout?.length ?? 0) > 0) };
}
