import type { PathPart } from "../../core/issues.js";
import type { Term, TermObject } from "./types.js";

export type TermForm = "text" | "symbol" | "fraction" | "group";

export const OPERATORS: ReadonlySet<string> = new Set(["=", "≈", "≠", "<", ">", "≤", "≥", "+", "−", "-", "×", "·", "÷", "/", "→", "⇒", "(", ")"]);

export function isOperator(term: Term): term is string {
  return typeof term === "string" && OPERATORS.has(term);
}

export function operatorText(value: string): string {
  return value === "-" ? "−" : value;
}

export function isEquals(term: Term): boolean {
  return term === "=" || term === "≈";
}

export function formsOf(term: TermObject): TermForm[] {
  const out: TermForm[] = [];
  if (term.text !== undefined) out.push("text");
  if (term.sym !== undefined) out.push("symbol");
  if (term.num !== undefined || term.den !== undefined) out.push("fraction");
  if (term.terms !== undefined) out.push("group");
  return out;
}

export function formOf(term: TermObject): TermForm {
  return formsOf(term)[0] ?? "text";
}

export interface TermEntry {
  term: TermObject;
  path: PathPart[];
  parent: string | null;
  depth: number;
}

function children(term: TermObject): { key: "num" | "den" | "terms"; list: Term[] }[] {
  const out: { key: "num" | "den" | "terms"; list: Term[] }[] = [];
  if (Array.isArray(term.num)) out.push({ key: "num", list: term.num });
  if (Array.isArray(term.den)) out.push({ key: "den", list: term.den });
  if (Array.isArray(term.terms)) out.push({ key: "terms", list: term.terms });
  return out;
}

export function walkTerms(terms: readonly Term[], path: PathPart[], parent: string | null, depth: number, visit: (entry: TermEntry) => void): void {
  terms.forEach((term, i) => {
    if (typeof term === "string") return;
    const at: PathPart[] = [...path, i];
    visit({ term, path: at, parent, depth });
    for (const child of children(term)) walkTerms(child.list, [...at, child.key], term.id ?? parent, depth + 1, visit);
  });
}

export function nesting(terms: readonly Term[], depth = 0): number {
  let deepest = depth;
  for (const term of terms) {
    if (typeof term === "string") continue;
    const inner = children(term);
    if (inner.length === 0) continue;
    for (const child of inner) deepest = Math.max(deepest, nesting(child.list, depth + 1));
  }
  return deepest;
}

export function scripts(term: TermObject, base: string): string {
  return `${base}${term.sub !== undefined ? `_${term.sub}` : ""}${term.sup !== undefined ? `^${term.sup}` : ""}`;
}

export interface LinearOptions {
  hidden(id: string): boolean;
  figureText(term: TermObject): string | null | undefined;
}

function single(term: Term): boolean {
  return typeof term !== "string" && (formOf(term) === "text" || formOf(term) === "symbol");
}

function side(terms: readonly Term[], options: LinearOptions): string {
  const text = linearRow(terms, options);
  const only = terms.length === 1 ? terms[0] : undefined;
  if (only !== undefined && (single(only) || (typeof only !== "string" && only.paren === true))) return text;
  return `(${text})`;
}

export function linearTerm(term: Term, options: LinearOptions): string {
  if (typeof term === "string") return operatorText(term);
  if (term.id !== undefined && options.hidden(term.id)) return "";
  const form = formOf(term);
  if (form === "fraction") return `${side(term.num ?? [], options)} / ${side(term.den ?? [], options)}`;
  if (form === "group") {
    const inner = linearRow(term.terms ?? [], options);
    return term.paren === true ? `(${inner})` : inner;
  }
  if (form === "symbol") {
    const shown = options.figureText(term);
    if (shown !== undefined) return shown ?? "—";
    return scripts(term, term.sym ?? "");
  }
  return `${scripts(term, term.text ?? "")}${term.unit !== undefined ? ` ${term.unit}` : ""}`;
}

export function linearRow(terms: readonly Term[], options: LinearOptions): string {
  return terms.map((term) => linearTerm(term, options)).filter((text) => text !== "").join(" ");
}
