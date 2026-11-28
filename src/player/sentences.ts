export interface Cue {
  text: string;
  start: number;
  end: number;
}

export type CueSource = (text: string, start: number, end: number) => Cue[];

export const MAX_CUE_CHARS = 160;

const TERMINATORS = ".!?…。！？";
const WIDE_TERMINATORS = "。！？";
const CLOSERS = "\"'”’»)]}」』";
const CLAUSE_BREAKS = [", ", "; ", ": ", " — ", " – ", "，", "；", "、"];
const ABBREVIATIONS = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "sr",
  "jr",
  "st",
  "vs",
  "e.g",
  "i.e",
  "cf",
  "approx",
  "no",
  "nos",
  "fig",
  "inc",
  "ltd",
  "co",
  "vol",
  "ch",
  "p",
  "pp",
  "al",
  "т.е",
  "т.д",
  "т.п",
  "т.к",
  "т.н",
  "др",
  "г",
  "гг",
  "ул",
  "см",
  "напр",
  "z.b",
  "bzw",
  "usw",
]);

function wordBefore(text: string, index: number): string {
  let from = index;
  while (from > 0 && /[\p{L}\p{N}.]/u.test(text.charAt(from - 1))) from--;
  return text.slice(from, index);
}

function endsSentence(text: string, start: number, end: number): boolean {
  const run = text.slice(start, end);
  if ([...run].some((char) => WIDE_TERMINATORS.includes(char))) return true;
  if (text.charAt(end) !== " ") return false;
  if (/[!?]/.test(run)) return true;
  const next = text.charAt(end + 1);
  if (/\p{Ll}/u.test(next)) return false;
  const word = wordBefore(text, start);
  if (ABBREVIATIONS.has(word.toLowerCase())) return false;
  if (/^\p{Lu}$/u.test(word)) return false;
  return true;
}

function splitLong(sentence: string, maxLength: number): string[] {
  if (sentence.length <= maxLength) return [sentence];
  const window = sentence.slice(0, maxLength + 1);
  let cut = -1;
  for (const mark of CLAUSE_BREAKS) {
    const at = window.lastIndexOf(mark);
    if (at > maxLength / 3) cut = Math.max(cut, at + mark.trimEnd().length);
  }
  if (cut < 0) {
    const space = window.lastIndexOf(" ");
    if (space > maxLength / 3) cut = space;
  }
  if (cut < 0) return [sentence];
  const head = sentence.slice(0, cut).trim();
  const rest = sentence.slice(cut).trim();
  return rest === "" ? [head] : [head, ...splitLong(rest, maxLength)];
}

export function splitSentences(text: string, maxLength = MAX_CUE_CHARS): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  const sentences: string[] = [];
  let start = 0;
  let index = 0;
  while (index < normalized.length) {
    if (!TERMINATORS.includes(normalized.charAt(index))) {
      index++;
      continue;
    }
    let end = index + 1;
    while (end < normalized.length && TERMINATORS.includes(normalized.charAt(end))) end++;
    while (end < normalized.length && CLOSERS.includes(normalized.charAt(end))) end++;
    if (end >= normalized.length || endsSentence(normalized, index, end)) {
      sentences.push(normalized.slice(start, end).trim());
      start = end;
    }
    index = end;
  }
  if (start < normalized.length) sentences.push(normalized.slice(start).trim());
  return sentences.filter((sentence) => sentence !== "").flatMap((sentence) => splitLong(sentence, maxLength));
}

export function estimateCues(text: string, start: number, end: number): Cue[] {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [{ text: "", start, end }];
  const total = sentences.reduce((sum, sentence) => sum + sentence.length, 0);
  let used = 0;
  return sentences.map((sentence, index) => {
    const from = start + (end - start) * (used / total);
    used += sentence.length;
    const to = index === sentences.length - 1 ? end : start + (end - start) * (used / total);
    return { text: sentence, start: from, end: to };
  });
}
