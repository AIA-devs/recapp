export type AnswerPiece = { kind: "text"; text: string } | { kind: "moment"; text: string; time: number };

const TIME = /(\d{1,3})[:：]([0-5]\d)(?:[:：]([0-5]\d))?/g;
const ADDRESS = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S*/gi;
const BEFORE_BLOCKS = /[\p{N}_:：.\/\\@#=?&%+$~]/u;
const AFTER_BLOCKS = /[\p{N}_\/\\@]/u;
const LETTER = /\p{L}/u;
const NO_SPACES = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;
const DIGIT = /\d/;
const CLOCK_AFTER = /^\s?(?:[ap]\.?\s?m\b\.?|o['’]clock\b|utc\b|gmt\b)/i;
const CLOCK_BEFORE = /(?:午前|午後)\s?$/;

export function momentLimit(duration: number): number {
  return Math.ceil(Math.max(0, duration) / 1000) * 1000;
}

function addressSpans(text: string): [number, number][] {
  return [...text.matchAll(ADDRESS)].map((match) => [match.index, match.index + match[0].length]);
}

function inWord(char: string): boolean {
  return LETTER.test(char) && !NO_SPACES.test(char);
}

function standsAlone(text: string, start: number, end: number): boolean {
  const before = text[start - 1];
  if (before !== undefined && (BEFORE_BLOCKS.test(before) || inWord(before))) return false;
  const after = text[end];
  if (after === undefined) return true;
  if (AFTER_BLOCKS.test(after) || inWord(after)) return false;
  if ((after === "." || after === "," || after === ":" || after === "：") && DIGIT.test(text[end + 1] ?? "")) return false;
  return true;
}

function timeOfDay(text: string, start: number, end: number): boolean {
  return CLOCK_AFTER.test(text.slice(end, end + 12)) || CLOCK_BEFORE.test(text.slice(Math.max(0, start - 4), start));
}

function msOf(first: string, second: string, third: string | undefined): number {
  const seconds = third === undefined ? Number(first) * 60 + Number(second) : Number(first) * 3600 + Number(second) * 60 + Number(third);
  return seconds * 1000;
}

export function answerPieces(text: string, duration: number): AnswerPiece[] {
  const pieces: AnswerPiece[] = [];
  const spans = addressSpans(text);
  const limit = momentLimit(duration);
  let last = 0;
  for (const match of text.matchAll(TIME)) {
    const start = match.index;
    const end = start + match[0].length;
    const inAddress = spans.some(([from, to]) => start < to && end > from);
    const time = msOf(match[1] ?? "0", match[2] ?? "0", match[3]);
    if (inAddress || !standsAlone(text, start, end) || timeOfDay(text, start, end) || time > limit) continue;
    if (start > last) pieces.push({ kind: "text", text: text.slice(last, start) });
    pieces.push({ kind: "moment", text: match[0], time: Math.min(time, Math.max(0, duration)) });
    last = end;
  }
  if (last < text.length) pieces.push({ kind: "text", text: text.slice(last) });
  return pieces;
}
