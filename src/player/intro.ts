import { frameAt, type Show, type ShowCue } from "./frame.js";
import { swapTime } from "./timeline.js";
import { spokenCount, tokensOf, type TimedToken } from "./words.js";

export const INTRO_FADE_MS = 600;

const MARKED = /\b(recapp)\b/i;

export interface IntroSource {
  muted: boolean;
  tokens: TimedToken[];
}

export interface Intro {
  pointIndex: number;
  start: number;
  end: number;
  reveal: number;
  next: number | null;
  lines: IntroSource[];
  chat?: true;
}

export type IntroCentre = "loading" | "play" | null;

export interface IntroStart {
  loading: boolean;
  started: boolean;
}

export interface IntroPiece {
  text: string;
  mark: boolean;
}

export interface IntroLine {
  muted: boolean;
  said: IntroPiece[];
  rest: IntroPiece[];
  caret: boolean;
}

export interface IntroView {
  shown: boolean;
  centre: IntroCentre;
  typing: boolean;
  lines: IntroLine[];
  text: string;
  skipTo: number | null;
  side?: true;
}

export const NO_INTRO: IntroView = { shown: false, centre: null, typing: false, lines: [], text: "", skipTo: null };

export function cueTokens(cue: ShowCue): TimedToken[] {
  if (cue.words && cue.words.length > 0) return cue.words;
  const tokens = tokensOf(cue.text);
  const length = tokens.reduce((sum, token) => sum + token.length + 1, 0) - 1;
  let used = 0;
  return tokens.map((text) => {
    const at = cue.start + (cue.end - cue.start) * (length > 0 ? used / length : 0);
    used += text.length + 1;
    return { text, at };
  });
}

function drawn(show: Show, time: number): boolean {
  const frame = frameAt(show, time);
  return frame.picture !== null || frame.scene !== null || frame.diagram !== null || frame.gallery !== null;
}

function revealOf(show: Show, from: number, until: number): number {
  for (const segment of show.timeline.segments) {
    if (segment.start < from || segment.start >= until) continue;
    const moments = segment.kind === "do" ? [segment.start, swapTime(show.points, segment)] : [segment.start];
    const found = moments.find((time) => drawn(show, time));
    if (found !== undefined) return found;
  }
  return from;
}

export function introOf(show: Show): Intro | null {
  const pointIndex = 0;
  const point = show.points[pointIndex];
  if (point?.intro !== true) return null;
  const range = show.timeline.points[pointIndex];
  if (!range || range.end <= range.start) return null;
  const nextIndex = show.timeline.points.findIndex((candidate, index) => index > pointIndex && candidate.end > candidate.start);
  const following = nextIndex < 0 ? undefined : show.timeline.points[nextIndex];
  const lines: IntroSource[] = [];
  show.timeline.segments.forEach((segment, segmentIndex) => {
    if (segment.pointIndex !== pointIndex || segment.kind !== "say") return;
    const cues = show.cues.filter((cue) => cue.segmentIndex === segmentIndex && !cue.acting);
    const tokens = slashed(cues.flatMap(cueTokens));
    if (tokens.length > 0) lines.push({ muted: point.beats[segment.beatIndex]?.muted === true || point.beats[segment.beatIndex]?.asked === true, tokens });
  });
  return {
    pointIndex,
    start: range.start,
    end: range.end,
    reveal: following ? revealOf(show, following.start, following.end) : range.end,
    next: following ? following.start : null,
    lines,
    ...(point.chat ? { chat: true as const } : {}),
  };
}

function slashed(tokens: TimedToken[]): TimedToken[] {
  const merged: TimedToken[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (!token) continue;
    if (next && token.text.toLowerCase() === "slash" && /^\p{L}/u.test(next.text)) {
      merged.push({ ...token, text: `/${next.text}` });
      index++;
    } else merged.push(token);
  }
  return merged;
}

export function introPieces(text: string): IntroPiece[] {
  return text
    .split(MARKED)
    .map((part, index) => ({ text: part, mark: index % 2 === 1 }))
    .filter((piece) => piece.text !== "");
}

export function introAt(intro: Intro | null, time: number, start: IntroStart): IntroView {
  if (!intro || time < intro.start || time >= intro.reveal) return NO_INTRO;
  const centre: IntroCentre = start.loading ? "loading" : start.started ? null : "play";
  const skipTo = start.loading ? null : intro.next;
  if (centre !== null) return { shown: true, centre, typing: false, lines: [], text: "", skipTo };
  const typed = typedLines(intro.lines, time);
  if (!intro.chat) return { shown: true, centre, typing: true, ...typed, skipTo };
  return { shown: true, centre, typing: true, lines: typed.lines.filter((line) => line.caret), text: typed.text, skipTo, side: true };
}

export function typedLines(sources: IntroSource[], time: number): { lines: IntroLine[]; text: string } {
  let caret = 0;
  const typed: string[] = [];
  const lines = sources.map((line, index): IntroLine => {
    const count = spokenCount(line.tokens, time);
    const words = line.tokens.map((token) => token.text);
    const said = words.slice(0, count).join(" ");
    const rest = words.slice(count).join(" ");
    if (count > 0) {
      caret = index;
      typed.push(said);
    }
    return { muted: line.muted, said: introPieces(said), rest: introPieces(said !== "" && rest !== "" ? ` ${rest}` : rest), caret: false };
  });
  const last = lines[caret];
  if (last) last.caret = true;
  return { lines, text: typed.join("\n") };
}
