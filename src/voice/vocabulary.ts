import type { Recap } from "../recap.js";

export const MAX_KEY_TERMS = 100;
const MAX_CHARS = 50;
const MAX_WORDS = 5;
const UNSUPPORTED = /[<>{}[\]\\]/g;
const SPLIT = /[:;,.!?()"“”«»—–|/]+|\s-\s/;
const CAPITAL = /^\p{Lu}[\p{L}\p{N}'’-]*$/u;
const WORD = /^[\p{L}\p{N}'’-]+$/u;
const HAS_LETTERS = /\p{L}{2,}/u;

function fits(term: string): boolean {
  return term.length >= 3 && term.length <= MAX_CHARS && term.split(/\s+/).length <= MAX_WORDS && HAS_LETTERS.test(term);
}

function clean(text: string): string {
  return text.replace(UNSUPPORTED, " ").replace(/\s+/g, " ").trim();
}

function namesIn(piece: string): string[] {
  const words = piece.split(/\s+/);
  const names: string[] = [];
  for (let index = 1; index < words.length; index++) {
    if (!CAPITAL.test(words[index] ?? "")) continue;
    let end = index + 1;
    while (end < words.length && CAPITAL.test(words[end] ?? "")) end++;
    if (end === index + 1 && end < words.length && WORD.test(words[end] ?? "")) end++;
    if (end > index + 1) names.push(words.slice(index, end).join(" "));
    index = end - 1;
  }
  return names;
}

export function termsOf(text: string): string[] {
  const whole = clean(text);
  if (fits(whole)) return [whole];
  const terms: string[] = [];
  for (const piece of whole.split(SPLIT).map((part) => part.trim())) {
    if (fits(piece)) terms.push(piece);
    else terms.push(...namesIn(piece).filter(fits));
  }
  return terms;
}

export function keyTerms(recap: Pick<Recap, "brief" | "presentation">): string[] {
  const points = recap.presentation?.points ?? [];
  const sources = [
    ...points.flatMap((point) => point.beats.filter((beat) => beat.kind === "do" && beat.query.trim() !== "").map((beat) => beat.query)),
    ...points.map((point) => point.title),
    recap.brief?.title ?? "",
  ];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const term of sources.flatMap(termsOf)) {
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(term);
    if (terms.length === MAX_KEY_TERMS) break;
  }
  return terms;
}
