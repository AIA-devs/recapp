import { PRESENTATION_SCHEMA, type Presentation } from "../presentation.js";
import type { Brief } from "../recap.js";
import type { Stage } from "./index.js";
import { languageRule } from "./language.js";

type Run = Brief["run"];

export type ShowMode = "browser" | "api" | "diagrams";

export function showMode(run: Run | null | undefined): ShowMode {
  if (!run || run.url.trim() === "") return "diagrams";
  if (run.kind === "web_app") return "browser";
  if (run.kind === "api") return "api";
  return "diagrams";
}

const SAY = `- A "say" beat is what you say aloud, in "text". It will be spoken, so write the way a person talks to a colleague: short sentences, no code, no file names, nothing that has to be read out symbol by symbol.`;

const DO = `- A "do" beat is one action in the browser, with a few words in "text" describing it for the caption.
  - action "goto": "value" is the path to open, such as /signup.
  - action "click", "fill", "select" or "hover": say how to find the element with "find". Prefer "role" (with "role" such as button, link, textbox or checkbox, and "query" as its visible name), then "label" or "placeholder" (with "query" as that text), then "text", and "css" only when nothing else identifies it. "value" is what to type or which option to pick.
  - action "press": "value" is the key, such as Enter.
  Leave the fields a beat does not use as empty strings.`;

const DIAGRAMS = `For work that has nothing to click, such as server logic, data or infrastructure, set "visual" to a mermaid diagram of how it works with a one-line caption, and explain it with say beats. Otherwise set the visual kind to "none" with empty strings.`;

function screen(mode: ShowMode, run: Run | null | undefined): string {
  const where = run ? `The brief says the product is of kind "${run.kind}"${run.url ? ` and runs at ${run.url}` : ""}.` : "There is no brief to say how the product runs.";
  if (mode === "browser") {
    return `${where} RECAPP starts it, and the "do" beats run in a real browser against it, so name the elements exactly as they are in the code, which you can read. Put the product on screen from the start: the first point opens it with a goto as its very first beat, or right after one short opening sentence. From then on the screen shows the product's latest state, so whenever a point talks about something that can be seen, show it instead of describing it over a still screen. Later points continue on the page the previous one left.

${DIAGRAMS} A point can have both a diagram and browser beats.`;
  }
  if (mode === "api") {
    return `${where} RECAPP starts it, and "do" beats run in a real browser against it. It is an API, so use a goto only where opening an address shows an answer worth seeing, and explain the rest with diagrams.

${DIAGRAMS} A point can have both a diagram and browser beats.`;
  }
  return `${where} There is nothing to open in a browser, so the show has no "do" beats at all: every point is told with "say" beats and, where it helps, a diagram.

${DIAGRAMS}`;
}

export function withoutBrowserBeats(presentation: Presentation): number {
  let dropped = 0;
  for (const point of presentation.points) {
    const kept = point.beats.filter((beat) => beat.kind !== "do");
    dropped += point.beats.length - kept.length;
    point.beats = kept;
  }
  presentation.points = presentation.points.filter((point) => point.beats.length > 0);
  return dropped;
}

export const CHANGES_SHOW = "This show covers only the changes in the brief, which they asked for while watching an earlier recap. Open the product where each change can be seen and show it as it is now. Do not go through the rest of the thread again.";

export function prompt(language: string | null, run: Run | null | undefined, changesOnly = false): string {
  const mode = showMode(run);
  const intro =
    mode === "diagrams"
      ? "RECAPP will play it to the person like a video with your voice over it: you talk, and diagrams change on screen in front of them."
      : "RECAPP will play it to the person like a video with your voice over it: you talk, a real browser does what you say, and the screen changes in front of them.";
  const opening = mode === "browser" ? "Open with where things stand, with the product already on screen: what works and what does not." : "Open with where things stand: what works and what does not.";
  return `Now prepare the show. ${intro} They can stop you at any point to ask a question.${changesOnly ? `\n\n${CHANGES_SHOW}` : ""}

Split it into points, the few places worth stopping at. Each point is a list of beats in the order they happen:

${mode === "diagrams" ? `${SAY}\n  Every beat is a "say" beat: leave "action", "find", "role", "query" and "value" as empty strings.` : `${SAY}\n${DO}`}

${screen(mode, run)}

How to tell it:
- ${opening}
- Then show each thing they asked for, as it behaves now. In "relatesTo", give the numbers of their messages that the point answers.
- Show what was decided without them and anything that differs from what they asked. Do not skip what is unfinished or unchecked: say it.
- Keep it short: three to seven points, and no beat that does not earn its place.

${languageRule(language)}`;
}

export const script: Stage = {
  name: "script",

  async run(context) {
    const { recap, adapter } = context;
    if (!recap.copyId) throw new Error("There is no copy of the thread to write the show");
    await context.note("The copy is writing the show");
    const answer = await adapter.ask<Presentation>(recap.session, prompt(recap.options.language, recap.brief?.run, recap.scope?.kind === "changes"), PRESENTATION_SCHEMA, {
      copyId: recap.copyId,
      model: recap.options.model ?? undefined,
      signal: context.signal,
    });
    const dropped = showMode(recap.brief?.run) === "diagrams" ? withoutBrowserBeats(answer.data) : 0;
    if (answer.data.points.length === 0) throw new Error("The copy returned a show with no points");
    recap.presentation = answer.data;
    const beats = answer.data.points.reduce((total, point) => total + point.beats.length, 0);
    const removed = dropped > 0 ? `, ${dropped} browser steps left out because there is nothing to open` : "";
    await context.note(`${answer.data.points.length} points, ${beats} beats, written in ${Math.round(answer.durationMs / 1000)} s${removed}`);
  },
};
