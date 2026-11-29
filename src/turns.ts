import { TURN_EXPECTS, type Hands, type Turn, type TurnExpect } from "./presentation.js";

type Raw = Record<string, unknown>;

export const MAX_TURN_WAIT_MS = 120_000;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function filled(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

export function isExpect(value: unknown): value is TurnExpect {
  return typeof value === "string" && (TURN_EXPECTS as readonly string[]).includes(value);
}

export function turnProblem(raw: unknown): string | null {
  if (!isRecord(raw)) return "must be an object";
  if (!isExpect(raw.expect)) return `.expect must be one of ${TURN_EXPECTS.join(", ")}`;
  if (!filled(raw.hint)) return ".hint must be a string that is not empty";
  if (!filled(raw.reacts)) return ".reacts must be a string that is not empty";
  if (typeof raw.wait !== "number" || !Number.isInteger(raw.wait) || raw.wait < 0 || raw.wait > MAX_TURN_WAIT_MS) return `.wait must be a whole number of milliseconds from 0 to ${MAX_TURN_WAIT_MS}`;
  if (raw.skip !== undefined && (typeof raw.skip !== "number" || !Number.isInteger(raw.skip) || raw.skip < 0)) return ".skip must be a whole number of beats, 0 or more";
  for (const name of ["place", "node", "question", "change", "mark"] as const) if (raw[name] !== undefined && !filled(raw[name])) return `.${name} must be a string that is not empty or left out`;
  if (raw.match !== undefined && (!Array.isArray(raw.match) || !raw.match.every(filled))) return ".match must be a list of words that are not empty";
  if (raw.free !== undefined && raw.free !== true && raw.free !== false) return ".free must be true or left out";
  if (raw.quiet !== undefined && raw.quiet !== true && raw.quiet !== false) return ".quiet must be true or left out";
  if (raw.auto !== undefined && raw.auto !== true && raw.auto !== false) return ".auto must be true or left out";
  if (raw.auto === true && !filled(raw.question)) return ".auto needs a .question to type";
  return null;
}

export function turnFrom(raw: unknown): Turn | null {
  if (turnProblem(raw) !== null || !isRecord(raw)) return null;
  const turn: Turn = { expect: raw.expect as TurnExpect, hint: String(raw.hint), wait: Number(raw.wait), reacts: String(raw.reacts), skip: typeof raw.skip === "number" ? raw.skip : 0 };
  if (filled(raw.place)) turn.place = raw.place;
  if (filled(raw.node)) turn.node = raw.node;
  if (filled(raw.question)) turn.question = raw.question;
  if (filled(raw.mark)) turn.mark = raw.mark;
  if (filled(raw.change)) turn.change = raw.change;
  if (Array.isArray(raw.match) && raw.match.length > 0) turn.match = raw.match.map((word) => String(word).toLowerCase());
  if (raw.free === true) turn.free = true;
  if (raw.quiet === true) turn.quiet = true;
  if (raw.auto === true) turn.auto = true;
  return turn;
}

export function handsProblem(raw: unknown): string | null {
  if (raw === undefined) return null;
  if (!isRecord(raw)) return "must be an object";
  if (raw.signs !== undefined && raw.signs !== true && raw.signs !== false) return ".signs must be true or left out";
  if (raw.checklist !== undefined && (!Array.isArray(raw.checklist) || !raw.checklist.every(isExpect))) return `.checklist must be a list of ${TURN_EXPECTS.join(", ")}`;
  if (raw.offline !== undefined && !filled(raw.offline)) return ".offline must be a line that is not empty or left out";
  if (raw.tried !== undefined) {
    if (!isRecord(raw.tried)) return ".tried must be an object";
    for (const [key, value] of Object.entries(raw.tried)) if (!isExpect(key) || !filled(value)) return `.tried.${key} must name one of ${TURN_EXPECTS.join(", ")} and give a line that is not empty`;
  }
  return null;
}

export function handsFrom(raw: unknown): Hands | null {
  if (raw === undefined || handsProblem(raw) !== null || !isRecord(raw)) return null;
  const hands: Hands = {};
  if (raw.signs === true) hands.signs = true;
  if (Array.isArray(raw.checklist) && raw.checklist.length > 0) hands.checklist = [...new Set(raw.checklist as TurnExpect[])];
  if (isRecord(raw.tried)) hands.tried = Object.fromEntries(Object.entries(raw.tried).filter(([key, value]) => isExpect(key) && filled(value))) as Hands["tried"];
  if (filled(raw.offline)) hands.offline = raw.offline;
  return Object.keys(hands).length > 0 ? hands : null;
}

export function turnTexts(presentation: { points: { beats: { turn?: Turn }[] }[]; hands?: Hands } | null | undefined): string[] {
  const texts = new Set<string>();
  for (const point of presentation?.points ?? []) for (const beat of point.beats) if (beat.turn) texts.add(beat.turn.reacts);
  for (const line of Object.values(presentation?.hands?.tried ?? {})) if (line) texts.add(line);
  if (presentation?.hands?.offline) texts.add(presentation.hands.offline);
  return [...texts];
}

export function questionMatches(text: string, words: readonly string[] | undefined): boolean {
  if (!words || words.length === 0) return true;
  const said = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  return words.some((word) => said.includes(` ${word.toLowerCase()}`));
}
