import type { AgentAdapter, AskResult } from "../agents/types.js";
import { BRIEF_ANSWER_SCHEMA } from "../pipeline/brief.js";
import { SHOW_SCHEMA } from "../presentation.js";
import { BRIEF_SCHEMA } from "../recap.js";
import { briefAnswer, showAnswer, tourRequests, type Tour } from "./show.js";

export const WRITTEN_BY_HAND = "The steps of this show are written by hand, so RECAPP does not ask for a correction: fix the step in the show definition and build the tour again.";

export function tourAdapter(tour: Tour, copyId: string): AgentAdapter {
  return {
    name: "tour",
    detect: () => null,
    userRequests: async () => tourRequests(tour),
    waitUntilIdle: async () => true,
    async ask<T>(_session: unknown, _prompt: string, schema: object): Promise<AskResult<T>> {
      if (schema === BRIEF_ANSWER_SCHEMA || schema === BRIEF_SCHEMA) return { data: briefAnswer(tour) as T, copyId, durationMs: 0 };
      if (schema === SHOW_SCHEMA) return { data: showAnswer(tour) as T, copyId, durationMs: 0 };
      throw new Error(WRITTEN_BY_HAND);
    },
    async stream() {
      throw new Error("The tour is built from its show definition and answers nothing while it is built");
    },
  };
}
