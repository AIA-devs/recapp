import { figureRequestsDir } from "../config.js";
import { recordFigureRequests, sentence } from "../figures/collect.js";
import { indexSummary } from "../figures/figure-index.js";
import { SHOW_SCHEMA, type Beat, type Presentation, type ShowAnswer } from "../presentation.js";
import type { Recap } from "../recap.js";
import { applyFill, bareLongPoints, fillNote, fillVisuals, maxVisuals, selectWanted, type FillResult, type Wanted } from "../visuals/fill.js";
import { openLibrary, type Library } from "../visuals/library.js";
import type { Stage } from "./index.js";
import { instructionReminder } from "./instruction.js";
import { languageOf } from "./language.js";

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Their instruction, word for word, at the end of a prompt for the visuals, so the pictures follow it too. */
export function withInstruction(prompt: string, scope: Recap["scope"]): string {
  const reminder = instructionReminder(scope);
  return reminder === "" ? prompt : `${prompt}\n\n${reminder}`;
}

export function doBeatMoves(before: Beat[], after: Beat[]): Map<number, number> {
  const from = before.flatMap((beat, index) => (beat.kind === "do" ? [index] : []));
  const to = after.flatMap((beat, index) => (beat.kind === "do" ? [index] : []));
  return new Map(from.flatMap((index, ordinal) => (to[ordinal] === undefined ? [] : [[index, to[ordinal]] as [number, number]])));
}

export function placeFill(recap: Pick<Recap, "snapshots" | "failures">, presentation: Presentation, result: FillResult): void {
  for (const filled of result.filled) {
    const point = presentation.points[filled.pointIndex];
    if (!point) continue;
    const moves = doBeatMoves(point.beats, filled.beats);
    for (const taken of [...recap.snapshots, ...recap.failures]) {
      if (taken.pointIndex === filled.pointIndex) taken.beatIndex = moves.get(taken.beatIndex) ?? taken.beatIndex;
    }
  }
  applyFill(presentation, result);
}

export function mergedFill(results: FillResult[]): FillResult {
  return {
    filled: results.flatMap((result) => result.filled).sort((a, b) => a.pointIndex - b.pointIndex),
    dropped: results.flatMap((result) => result.dropped).sort((a, b) => a.pointIndex - b.pointIndex),
    asks: results.reduce((total, result) => total + result.asks, 0),
    error: results.find((result) => result.error !== null)?.error ?? null,
    figureRequests: results.flatMap((result) => result.figureRequests),
  };
}

export const visuals: Stage = {
  name: "visuals",
  optional: true,
  after: ["script"],

  async run(context) {
    const { recap, adapter, runtime } = context;
    const presentation = recap.presentation;
    if (!presentation) throw new Error("There is no show to add visuals to");
    const asked = presentation.points.filter((point) => (point.template ?? "").trim() !== "").length;
    if (asked === 0) {
      await context.note("No point asked for an animated visual");
      return;
    }
    let library: Library | null;
    try {
      library = await openLibrary();
    } catch (error) {
      await context.note(`The visuals library could not be loaded, so the points are told without visuals: ${message(error)}`);
      return;
    }
    if (!library) {
      await context.note("The visuals library is not installed, so the points are told without visuals");
      return;
    }
    const copyId = recap.copyId;
    if (!copyId) throw new Error("There is no copy of the thread to draw the visuals");
    const { wanted, skipped, replaced } = selectWanted(presentation, library.templates, maxVisuals(recap.options.length));
    for (const skip of skipped) runtime.progress.visualSettled(skip.pointIndex);
    const bare = bareLongPoints(presentation);
    if (wanted.length === 0) {
      await context.note(fillNote({ filled: [], dropped: [], asks: 0, error: null, figureRequests: [] }, skipped, 0, replaced, bare));
      return;
    }
    const drawing = `The copy is drawing ${wanted.length === 1 ? "1 visual" : `${wanted.length} visuals, each in a copy of its own`}`;
    await context.note(drawing);
    const started = Date.now();
    const results: FillResult[] = [];
    const filling = library;
    const figures = await indexSummary(figureRequestsDir());
    const draw = async (one: Wanted): Promise<void> => {
      let own: string | null = null;
      try {
        const result = await fillVisuals({
          library: filling,
          wanted: [one],
          language: languageOf(recap),
          length: recap.options.length ?? null,
          figures,
          ask: async (prompt) => {
            const answer = await adapter.ask<ShowAnswer>(recap.session, withInstruction(prompt, recap.scope), SHOW_SCHEMA, {
              copyId: own ?? copyId,
              fork: own === null,
              model: recap.options.model ?? undefined,
              signal: context.signal,
            });
            own = answer.copyId;
            return answer.data;
          },
          onRepair: (points, round) => context.note(`Asking the copy to repair the visual of ${points.map((index) => `point ${index + 1}`).join(" and ")}, attempt ${round}`),
        });
        placeFill(recap, presentation, result);
        results.push(result);
      } finally {
        runtime.progress.visualSettled(one.pointIndex);
      }
      await runtime.progress.publish();
      if (results.length < wanted.length) await context.note(`${drawing}: ${results.length} finished`);
    };
    await Promise.all(wanted.map(draw));
    const result = mergedFill(results);
    const requested = await recordFigureRequests(result.figureRequests, recap.id, (context.runtime.figures ??= new Set()));
    await context.note(`${fillNote(result, skipped, Math.round((Date.now() - started) / 1000), replaced, bare)}${requested === "" ? "" : ` ${sentence(requested)}`}`);
  },
};
