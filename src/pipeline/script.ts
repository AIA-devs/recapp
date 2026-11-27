import { PRESENTATION_SCHEMA, type Presentation } from "../presentation.js";
import type { Stage } from "./index.js";

function prompt(language: string | null): string {
  const written = language ? `Write in ${language}.` : "Write in the language the person wrote in.";
  return `Now prepare the show. RECAPP will play it to the person like a video with your voice over it: you talk, a real browser does what you say, and the screen changes in front of them. They can stop you at any point to ask a question.

Split it into points, the few places worth stopping at. Each point is a list of beats in the order they happen:

- A "say" beat is what you say aloud, in "text". It will be spoken, so write the way a person talks to a colleague: short sentences, no code, no file names, nothing that has to be read out symbol by symbol.
- A "do" beat is one action in the browser, with a few words in "text" describing it for the caption.
  - action "goto": "value" is the path to open, such as /signup.
  - action "click", "fill", "select" or "hover": say how to find the element with "find". Prefer "role" (with "role" such as button, link, textbox or checkbox, and "query" as its visible name), then "label" or "placeholder" (with "query" as that text), then "text", and "css" only when nothing else identifies it. "value" is what to type or which option to pick.
  - action "press": "value" is the key, such as Enter.
  Leave the fields a beat does not use as empty strings.

The actions run in a real browser against the running product, so name the elements exactly as they are in the code, which you can read. Start the first point that uses the browser with a goto. Later points continue on the page the previous one left.

For work that has nothing to click, such as server logic, data or infrastructure, set "visual" to a mermaid diagram of how it works with a one-line caption, and explain it with say beats. A point can have both a diagram and browser beats. Otherwise set the visual kind to "none" with empty strings.

How to tell it:
- Open with where things stand: what works and what does not.
- Then show each thing they asked for, as it behaves now. In "relatesTo", give the numbers of their messages that the point answers.
- Show what was decided without them and anything that differs from what they asked. Do not skip what is unfinished or unchecked: say it.
- Keep it short: three to seven points, and no beat that does not earn its place.

${written}`;
}

export const script: Stage = {
  name: "script",

  async run(context) {
    const { recap, adapter } = context;
    if (!recap.copyId) throw new Error("There is no copy of the thread to write the show");
    await context.note("The copy is writing the show");
    const answer = await adapter.ask<Presentation>(recap.session, prompt(recap.options.language), PRESENTATION_SCHEMA, {
      copyId: recap.copyId,
      model: recap.options.model ?? undefined,
    });
    if (answer.data.points.length === 0) throw new Error("The copy returned a show with no points");
    recap.presentation = answer.data;
    const beats = answer.data.points.reduce((total, point) => total + point.beats.length, 0);
    await context.note(`${answer.data.points.length} points, ${beats} beats, written in ${Math.round(answer.durationMs / 1000)} s`);
  },
};
