import type { Show } from "./frame.js";
import { mainEnd } from "./timeline.js";
import { cueTokens, typedLines, type IntroLine, type IntroSource } from "./intro.js";
import { spokenCount } from "./words.js";

export const OUTRO_HOLD_MS = 2500;

const NAME = /^recapp[.!]?$/i;

export interface OutroSign {
  lead: string;
  named: boolean;
}

export interface Outro {
  start: number;
  end: number;
  lines: IntroSource[];
  mic?: true;
}

export interface OutroView {
  shown: boolean;
  lines: IntroLine[];
  text: string;
  ended: boolean;
  mic?: true;
  sign?: OutroSign;
}

export const NO_OUTRO: OutroView = { shown: false, lines: [], text: "", ended: false };

export function outroOf(show: Show): Outro | null {
  const answers = show.points.findIndex((point) => point.ask !== undefined);
  const pointIndex = (answers < 0 ? show.points.length : answers) - 1;
  const point = show.points[pointIndex];
  if (!point) return null;
  let start: number | null = null;
  let mic = false;
  const lines: IntroSource[] = [];
  show.timeline.segments.forEach((segment, segmentIndex) => {
    if (segment.pointIndex !== pointIndex || segment.kind !== "say" || point.beats[segment.beatIndex]?.outro !== true) return;
    start ??= segment.start;
    if (point.beats[segment.beatIndex]?.mic === true) mic = true;
    const tokens = show.cues.filter((cue) => cue.segmentIndex === segmentIndex && !cue.acting).flatMap(cueTokens);
    if (tokens.length > 0) lines.push({ muted: false, tokens });
  });
  if (start === null || lines.length === 0) return null;
  return mic ? { start, end: mainEnd(show.timeline), lines, mic: true } : { start, end: mainEnd(show.timeline), lines };
}

export function signOf(outro: Outro, time: number): OutroSign | null {
  const [line] = outro.lines;
  if (outro.mic || outro.lines.length !== 1 || !line || line.tokens.length < 2) return null;
  const words = line.tokens.map((token) => token.text);
  if (!NAME.test(words[words.length - 1] ?? "")) return null;
  const said = spokenCount(line.tokens, time);
  return { lead: words.slice(0, Math.min(said, words.length - 1)).join(" ").replace(/'/g, "’"), named: said >= words.length };
}

export function outroAt(outro: Outro | null, time: number): OutroView {
  if (!outro || time < outro.start || time > outro.end) return NO_OUTRO;
  const view: OutroView = { shown: true, ...typedLines(outro.lines, time), ended: time >= outro.end };
  const sign = signOf(outro, time);
  if (sign) view.sign = sign;
  return outro.mic ? { ...view, mic: true } : view;
}
