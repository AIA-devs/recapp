import { figureRequestsDir } from "../config.js";
import { recordFigureRequests, sentence } from "../figures/collect.js";
import { indexSummary } from "../figures/figure-index.js";
import { SHOW_SCHEMA, type ShowAnswer } from "../presentation.js";
import { applyFill, bareLongPoints, fillNote, fillVisuals, selectWanted } from "../visuals/fill.js";
import { openLibrary, type Library } from "../visuals/library.js";
import type { Stage } from "./index.js";

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const visuals: Stage = {
  name: "visuals",
  optional: true,

  async run(context) {
    const { recap, adapter } = context;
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
    const { wanted, skipped, replaced } = selectWanted(presentation, library.templates);
    const bare = bareLongPoints(presentation);
    if (wanted.length === 0) {
      await context.note(fillNote({ filled: [], dropped: [], asks: 0, error: null, figureRequests: [] }, skipped, 0, replaced, bare));
      return;
    }
    await context.note(`The copy is drawing ${wanted.length === 1 ? "1 visual" : `${wanted.length} visuals`}`);
    const started = Date.now();
    const result = await fillVisuals({
      library,
      wanted,
      language: recap.options.language,
      figures: await indexSummary(figureRequestsDir()),
      ask: async (prompt) =>
        (
          await adapter.ask<ShowAnswer>(recap.session, prompt, SHOW_SCHEMA, {
            copyId,
            model: recap.options.model ?? undefined,
            signal: context.signal,
          })
        ).data,
      onRepair: (points, round) => context.note(`Asking the copy to repair the visual of ${points.map((index) => `point ${index + 1}`).join(" and ")}, attempt ${round}`),
    });
    applyFill(presentation, result);
    const requested = await recordFigureRequests(result.figureRequests, recap.id, (context.runtime.figures ??= new Set()));
    await context.note(`${fillNote(result, skipped, Math.round((Date.now() - started) / 1000), replaced, bare)}${requested === "" ? "" : ` ${sentence(requested)}`}`);
  },
};
