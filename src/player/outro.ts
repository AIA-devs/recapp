import type { Show, ShowSource } from "./frame.js";
import { mainEnd } from "./timeline.js";
import { cueTokens, typedLines, type IntroLine, type IntroSource } from "./intro.js";
import { spokenCount, tokensOf } from "./words.js";

export const OUTRO_HOLD_MS = 3000;
export const OUTRO_LEAD_IN_MS = 600;
export const OUTRO_NAME_LEAD_MS = 150;

const NAME = /^recapp[.!]?$/i;

export interface OutroSign {
  lead: string;
  named: boolean;
  caret: boolean;
}

function signs(words: readonly string[]): boolean {
  return words.length >= 2 && NAME.test(words[words.length - 1] ?? "");
}

export function leadIn(source: ShowSource, ms = OUTRO_LEAD_IN_MS): ShowSource {
  const { timeline } = source;
  const points = source.presentation.points;
  const answers = points.findIndex((point) => point.ask !== undefined);
  const pointIndex = (answers < 0 ? points.length : answers) - 1;
  const beats = points[pointIndex]?.beats ?? [];
  const closing = beats.flatMap((beat, beatIndex) => (beat.outro === true ? [beatIndex] : []));
  const [beatIndex] = closing;
  const beat = beatIndex === undefined ? undefined : beats[beatIndex];
  if (closing.length !== 1 || beatIndex === undefined || !beat || beat.kind !== "say" || beat.mic === true || !signs(tokensOf(beat.text))) return source;
  const at = timeline.segments.findIndex((segment) => segment.pointIndex === pointIndex && segment.beatIndex === beatIndex);
  const found = timeline.segments[at];
  if (!found || found.leadMs !== undefined || ms <= 0) return source;
  const from = found.start;
  const segments = timeline.segments.map((segment, index) => {
    if (index < at) return segment;
    if (index === at) return { ...segment, end: segment.end + ms, leadMs: ms };
    return { ...segment, start: segment.start + ms, end: segment.end + ms };
  });
  const moved = timeline.points.map((range) => ({ start: range.start > from ? range.start + ms : range.start, end: range.end > from ? range.end + ms : range.end }));
  const led = { ...timeline, segments, points: moved, duration: timeline.duration + ms };
  if (timeline.main !== undefined) led.main = timeline.main > from ? timeline.main + ms : timeline.main;
  if (timeline.prepared !== undefined) led.prepared = timeline.prepared > from ? timeline.prepared + ms : timeline.prepared;
  return { ...source, timeline: led };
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
  if (!signs(words)) return null;
  const said = spokenCount(line.tokens, time);
  const named = spokenCount(line.tokens, time + OUTRO_NAME_LEAD_MS) >= words.length;
  return { lead: words.slice(0, Math.min(said, words.length - 1)).join(" ").replace(/'/g, "’"), named, caret: said > 0 && !named };
}

export function outroAt(outro: Outro | null, time: number): OutroView {
  if (!outro || time < outro.start || time > outro.end) return NO_OUTRO;
  const view: OutroView = { shown: true, ...typedLines(outro.lines, time), ended: time >= outro.end };
  const sign = signOf(outro, time);
  if (sign) view.sign = sign;
  return outro.mic ? { ...view, mic: true } : view;
}
