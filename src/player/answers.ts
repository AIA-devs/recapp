import type { AnswerEnd, Point, Timeline } from "../presentation.js";
import type { PlayerState } from "./controller.js";

export interface Answer {
  pointIndex: number;
  ask: string;
  also: string[];
  then: AnswerEnd;
  chapter?: true;
}

export type DockMode = "hidden" | "offer" | "answering" | "held";

export function answersOf(points: readonly Point[]): Answer[] {
  const prepared = points.flatMap((point, pointIndex): Answer[] => (point.ask === undefined ? [] : [{ pointIndex, ask: point.ask, also: point.also ?? [], then: point.then ?? "back" }]));
  const asks = new Set(prepared.map((answer) => answer.ask));
  const offered = prepared.length > 0 || points.some((point) => point.beats.some((beat) => beat.chips === true));
  const chapters = !offered ? [] : points.flatMap((point, pointIndex): Answer[] => {
    const first = point.ask === undefined ? point.beats[0] : undefined;
    return first?.asked && !asks.has(first.text) ? [{ pointIndex, ask: first.text, also: [], then: "back", chapter: true }] : [];
  });
  return [...chapters, ...prepared];
}

function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function matchAnswer(text: string, answers: readonly Answer[]): Answer | null {
  const asked = plain(text);
  if (asked === "") return null;
  const words = new Set(asked.split(" "));
  return answers.find((answer) => [answer.ask, ...answer.also].some((phrase) => plain(phrase) === asked)) ?? answers.find((answer) => answer.also.some((phrase) => !plain(phrase).includes(" ") && words.has(plain(phrase)))) ?? null;
}

export interface DockMoment {
  state: PlayerState;
  fresh: boolean;
  chips: boolean;
  away: boolean;
}

export function dockMode(moment: DockMoment): DockMode {
  const { state } = moment;
  if (state.answering !== undefined) return state.held ? "held" : "answering";
  if (moment.away || moment.fresh || state.status === "loading" || state.status === "ended") return "hidden";
  if (moment.chips || state.status === "paused") return "offer";
  return "hidden";
}

export function askedQuestion(points: readonly Point[], pointIndex: number, beatIndex: number): string | null {
  const beat = points[pointIndex]?.beats[beatIndex];
  return beat?.asked ? beat.text : null;
}

export interface AnswerView {
  answering: number | null;
  question: string | null;
  asking: string | null;
  chips: boolean;
  time: number;
  length: number;
  barTime: number;
}

export function answerView(answers: readonly Answer[], points: readonly Point[], timeline: Timeline, state: PlayerState, at: { pointIndex: number; beatIndex: number }, back: number | null): AnswerView {
  const answering = state.answering ?? null;
  const question = answering === null ? null : (answers.find((answer) => answer.pointIndex === answering)?.ask ?? null);
  const asking = askedQuestion(points, at.pointIndex, at.beatIndex);
  const chips = points[at.pointIndex]?.beats[at.beatIndex]?.chips === true || (asking !== null && answers.some((answer) => answer.ask === asking));
  const range = answering === null ? null : (timeline.points[answering] ?? null);
  const end = timeline.main ?? timeline.duration;
  return {
    answering,
    question,
    asking,
    chips,
    time: range ? Math.max(0, state.time - range.start) : state.time,
    length: range ? range.end - range.start : end,
    barTime: answering === null ? state.time : (back ?? end),
  };
}
