import type { Show } from "./frame.js";
import { mainEnd } from "./timeline.js";
import { cueTokens, typedLines, type IntroLine, type IntroSource } from "./intro.js";

export const OUTRO_HOLD_MS = 2500;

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

export function outroAt(outro: Outro | null, time: number): OutroView {
  if (!outro || time < outro.start || time > outro.end) return NO_OUTRO;
  const view = { shown: true, ...typedLines(outro.lines, time), ended: time >= outro.end };
  return outro.mic ? { ...view, mic: true } : view;
}
