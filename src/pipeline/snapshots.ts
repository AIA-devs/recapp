import { join } from "node:path";
import { BEATS_SCHEMA, buildTimeline, SHOW_PACE, type Beat, type Point } from "../presentation.js";
import { Recorder, StepError } from "../recorder.js";
import { beatIssues } from "../visuals/fill.js";
import type { Stage, StageContext } from "./index.js";

const MAX_REPAIRS_PER_POINT = 2;

function repairPrompt(pointNumber: number, title: string, beat: Beat, error: StepError): string {
  return `A step of the show did not work in the real browser.

Point ${pointNumber}, "${title}". The step: ${JSON.stringify(beat)}
Error: ${error.message}
The browser is at ${error.url}. This is what the page contains, as an accessibility tree:

${error.aria || "(the page could not be read)"}

Give the remaining beats of this point again, starting from the failed step, corrected so they work on this page. Keep the narration unless it no longer matches what happens.`;
}

async function repair(context: StageContext, pointNumber: number, title: string, beat: Beat, error: StepError): Promise<Beat[] | null> {
  const { recap, adapter } = context;
  if (!recap.copyId) return null;
  await context.note(`Point ${pointNumber}: "${beat.text}" did not work, asking the copy to fix it`);
  const answer = await adapter
    .ask<{ beats: Beat[] }>(recap.session, repairPrompt(pointNumber, title, beat, error), BEATS_SCHEMA, {
      copyId: recap.copyId,
      model: recap.options.model ?? undefined,
      signal: context.signal,
    })
    .catch(() => null);
  return answer && answer.data.beats.length > 0 ? answer.data.beats : null;
}

export function repairBeats(point: Point, beatIndex: number, fixed: Beat[]): number[] {
  const shows = point.beats.slice(beatIndex).filter((beat) => beat.kind === "show");
  point.beats.splice(beatIndex, point.beats.length - beatIndex, ...fixed.filter((beat) => beat.kind !== "show"), ...shows);
  if (!point.scene || beatIssues(point.beats, point.scene.visual.steps.length).length === 0) return [];
  point.scene = null;
  const removed = point.beats.flatMap((beat, index) => (beat.kind === "show" && index < beatIndex ? [index] : []));
  const kept = point.beats.filter((beat) => beat.kind !== "show");
  point.beats.splice(0, point.beats.length, ...kept);
  return removed;
}

export function shiftedIndex(index: number, removed: number[]): number {
  return index - removed.filter((gone) => gone < index).length;
}

export const snapshots: Stage = {
  name: "snapshots",

  async run(context) {
    const { recap, runtime } = context;
    const presentation = recap.presentation;
    if (!presentation) throw new Error("There is no show to record");
    recap.snapshots = [];
    recap.failures = [];
    const app = runtime.app;

    if (!app) {
      presentation.points.forEach((point, pointIndex) => {
        point.beats.forEach((beat, beatIndex) => {
          if (beat.kind === "do") recap.failures.push({ pointIndex, beatIndex, message: "The product was not running" });
        });
      });
    } else {
      const recorder = await Recorder.open(join(runtime.dir, "snapshots"), app.url, [recap.brief?.run.url ?? ""]);
      try {
        for (const [pointIndex, point] of presentation.points.entries()) {
          let repairs = 0;
          for (let beatIndex = 0; beatIndex < point.beats.length; beatIndex++) {
            const beat = point.beats[beatIndex];
            if (!beat || beat.kind !== "do") continue;
            await context.note(`Point ${pointIndex + 1} of ${presentation.points.length}: ${beat.text}`);
            try {
              recap.snapshots.push(await recorder.run(pointIndex, beatIndex, beat, app.url));
            } catch (error) {
              if (error instanceof StepError && repairs < MAX_REPAIRS_PER_POINT) {
                repairs++;
                const fixed = await repair(context, pointIndex + 1, point.title, beat, error);
                if (fixed) {
                  const removed = repairBeats(point, beatIndex, fixed);
                  for (const taken of [...recap.snapshots, ...recap.failures]) {
                    if (taken.pointIndex === pointIndex) taken.beatIndex = shiftedIndex(taken.beatIndex, removed);
                  }
                  beatIndex = shiftedIndex(beatIndex, removed) - 1;
                  continue;
                }
              }
              recap.failures.push({ pointIndex, beatIndex, message: error instanceof Error ? error.message : String(error) });
            }
          }
        }
      } finally {
        await recorder.close();
      }
    }

    recap.timeline = buildTimeline(presentation, recap.snapshots, recap.failures, [], SHOW_PACE);
    const failed = recap.failures.length > 0 ? `, ${recap.failures.length} steps could not be shown` : "";
    await context.note(`${recap.snapshots.length} snapshots${failed}`);
  },
};
