import { formOf, isObject } from "./facts.js";
import { isOperator, operatorText } from "./limits.js";
import type { Term, TermObject } from "./types.js";

export interface Reading {
  puts: ReadonlyMap<string, string>;
  strikes: ReadonlySet<string>;
  shown(id: string): boolean;
}

export function symbolText(term: TermObject): string {
  return `${term.sym ?? ""}${term.sub !== undefined ? `_${term.sub}` : ""}${term.sup !== undefined ? `^${term.sup}` : ""}`;
}

export function valueOf(term: TermObject, reading: Reading): string | null {
  if (term.id === undefined) return null;
  const value = reading.puts.get(term.id);
  if (value === undefined) return null;
  return term.unit !== undefined ? `${value} ${term.unit}` : value;
}

function bodyText(term: TermObject, reading: Reading): string {
  switch (formOf(term)) {
    case "text":
      return `${term.text ?? ""}${term.sub !== undefined ? `_${term.sub}` : ""}${term.sup !== undefined ? `^${term.sup}` : ""}${term.unit !== undefined ? ` ${term.unit}` : ""}`;
    case "symbol":
      return valueOf(term, reading) ?? symbolText(term);
    case "fraction":
      return `${side(term.num ?? [], reading)} / ${side(term.den ?? [], reading)}`;
    case "group": {
      const inner = rowText(term.terms ?? [], reading);
      return term.paren === true ? `(${inner})` : inner;
    }
    default:
      return "";
  }
}

export function termText(term: Term, reading: Reading): string | null {
  if (!isObject(term)) return isOperator(term) ? operatorText(term) : term;
  if (term.id !== undefined && !reading.shown(term.id)) return null;
  const body = bodyText(term, reading);
  return term.id !== undefined && reading.strikes.has(term.id) ? `[struck: ${body}]` : body;
}

export function rowText(terms: readonly Term[], reading: Reading): string {
  return terms.flatMap((term) => {
    const text = termText(term, reading);
    return text === null ? [] : [text];
  }).join(" ");
}

function side(terms: readonly Term[], reading: Reading): string {
  const shown = terms.filter((term) => termText(term, reading) !== null);
  const only = shown.length === 1 ? shown[0] : undefined;
  const plain = only !== undefined && (!isObject(only) ? !isOperator(only) : formOf(only) === "text" || formOf(only) === "symbol" || (formOf(only) === "group" && only.paren === true));
  const text = rowText(terms, reading);
  return plain ? text : `(${text})`;
}
