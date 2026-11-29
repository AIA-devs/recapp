import type { AnswerEnd, Point } from "../presentation.js";
import type { PlayerState } from "./controller.js";

export interface Answer {
  pointIndex: number;
  ask: string;
  also: string[];
  then: AnswerEnd;
}

export type DockMode = "hidden" | "offer" | "answering" | "held";

export function answersOf(points: readonly Point[]): Answer[] {
  return points.flatMap((point, pointIndex) => (point.ask === undefined ? [] : [{ pointIndex, ask: point.ask, also: point.also ?? [], then: point.then ?? "back" }]));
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
  return answers.find((answer) => [answer.ask, ...answer.also].some((phrase) => plain(phrase) === asked)) ?? null;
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
