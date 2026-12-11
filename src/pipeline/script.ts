import { join } from "node:path";
import { figureRequestsDir } from "../config.js";
import { DIVE_ITEMS, DIVE_OPENING, DIVE_SIZE, DIVE_TELL, diveShow } from "../dive/prompt.js";
import { PICTURES_FOLDER } from "../landing/static/paths.js";
import { pictureRoots, takePictures, type TakenPictures } from "../pictures.js";
import { recordFigureRequests } from "../figures/collect.js";
import { indexSummary, type FigureHint } from "../figures/figure-index.js";
import { requestsOf } from "../figures/request.js";
import { figureRequestRule } from "../figures/rule.js";
import { SHOW_SCHEMA, type Beat, type Point, type Presentation, type ShowAnswer } from "../presentation.js";
import { productDir, type Brief, type RecapLength, type RecapScope } from "../recap.js";
import { handsFrom } from "../turns.js";
import { maxVisuals, normalBeat, templateList } from "../visuals/fill.js";
import { openLibrary, type CatalogEntry } from "../visuals/library.js";
import type { Stage } from "./index.js";
import { DEPTH, instructionBlock, VOICE } from "./instruction.js";
import { languageOf, languageRule, rewritePrompt, wrongLanguage } from "./language.js";
import { MAX_NARRATION_CHARACTERS } from "./narration.js";

type Run = Brief["run"];

export type ShowMode = "browser" | "api" | "diagrams";

export function showMode(run: Run | null | undefined): ShowMode {
  if (!run || run.url.trim() === "") return "diagrams";
  if (run.kind === "web_app") return "browser";
  if (run.kind === "api") return "api";
  return "diagrams";
}

const SAY = `- A "say" beat is what you say aloud, in "text". It will be spoken, so write it the way you would say it to a colleague: one to three short sentences, no code, no file names, nothing that has to be read out symbol by symbol.`;

const DO = `- A "do" beat is one action in the browser. Its "text" is said aloud while the action happens, slowly enough to follow, and is its caption: one short sentence in the first person saying what you do, and why only when the action does not make it plain, such as "I add a second phone number to the same locker". Never a bare label such as "Type another phone". The action waits until the sentence is said, so keep it under twelve words and say anything longer in a say beat.
  - action "goto": "value" is the path to open, such as /signup.
  - action "click", "fill", "select" or "hover": say how to find the element with "find". Prefer "role" (with "role" such as button, link, textbox or checkbox, and "query" as its visible name), then "label" or "placeholder" (with "query" as that text), then "text", and "css" only when nothing else identifies it. "value" is what to type or which option to pick.
  - action "press": "value" is the key, such as Enter.
  - action "viewport": "value" is the size of the browser window from this beat on: "phone" (390 by 844, a touch screen), "tablet" (768 by 1024, a touch screen), "desktop" (1280 by 800, the size every show starts at) or a width and height such as 1440x900. The page stays open and is laid out again at that size, and the viewer sees it at that size. "value" can also list two or three different sizes, such as "phone, tablet, desktop": from that beat on the viewer sees the page at each of them side by side, and every page the show opens after it too. Use a list whenever the work is about how screens look at several sizes, such as a layout that adapts to the width: put the sizes side by side once, then open each page the work changed and say what is different between the sizes, instead of switching from one size to another. Side by side, the first size is the one you act in: a click or typing happens there, and the other sizes then open the address it ends on, without what was clicked or typed. So to show a menu, a dialog or a form being used at one size, go back to that one size first, act, and give the list again afterwards. Use one size alone when only one size matters, and go back to "desktop" when the rest of the show is about the desktop.
  Leave the fields a beat does not use as empty strings.`;

const DIAGRAMS = `For work that has nothing to click and takes more than a sentence or two to explain, such as server logic, data or infrastructure, set "visual" to a mermaid diagram of how it works with a one-line caption, and explain it with say beats. Otherwise set the visual kind to "none" with empty strings. Leave "template" as an empty string. "images" is an empty list on every visual but pictures.`;

export const PICTURES = `A point can also show pictures that this thread already took, instead of a diagram: screenshots of the product before and after the work, or of a screen that cannot be opened now. Set its visual kind to "image", put up to four of them in "images" in the order they stand side by side, each with its path (relative to the project folder) and a short label such as "Before, phone" or "After, phone", and a one-line caption; leave "source" and "template" empty. Use only files you have seen exist, and pick the ones that show exactly what the point says. This is how to show what a screen looked like before the work when the old version cannot be opened. Every other visual has an empty "images" list.`;

export const REAL_SCREENS = `A diagram never stands in for a screen. When a point is about how something looks, open it in the product and show it, at the size it is about. When the product cannot show it, such as how a screen looked before this work, show the pictures this thread took; only when there are none, say so in one sentence and move on.`;

export function signInRule(run: Run | null | undefined): string {
  const recipe = run?.signIn;
  if (!recipe || !Array.isArray(recipe.steps) || recipe.steps.length === 0) return "";
  const who = recipe.account.trim() !== "" ? ` as ${recipe.account.trim()}` : "";
  return `RECAPP signs the product in${who} before the show starts, as the brief says, so the show starts signed in: open the pages behind the sign-in directly with a goto, and do not show signing in unless the work is about it. Never say that you cannot sign in.`;
}

function animated(templates: CatalogEntry[], length: RecapLength | null): string {
  return `RECAPP plays an animated visual for what has nothing to click, such as server logic, an algorithm, a limit or a check, stored data, numbers before and after, or how a request travels through the system. A visual is the default: every point that has no "do" beats gets one, unless it is a pure transition of one short sentence. A point with "do" beats keeps the page, and gets a visual beside it only where the logic behind the page is what the point is about. At most ${maxVisuals(length)} in the show. Put the name of a template from this list in "template":

<templates>
${templateList(templates)}
</templates>

One point tells one mechanism, so that its picture can show that mechanism: when a part of the story has several, such as several fixes or several causes, make each its own point with its own visual, and end with a short summary point if it helps. Pick the template that can show the thing itself: for an algorithm the state it keeps as it runs, for numbers the numbers on an axis or in cells. When none of them can, pick the closest one: a picture that shows part of it is always better than none.

You fill the visual in right after the show, with the full description of the template in front of you, and then place its steps between the beats, each with a short sentence said while it plays. A picture of parts and how they connect is planned whole but builds up on screen: each part appears when the narration first gets to it and is lit while it is explained. So tell such a point part by part, in the order the parts should appear, starting where the story starts, such as where a request comes in. For now tell such a point with say beats that make sense with or without a picture, and set its "visual" to a mermaid diagram of the same thing with a one-line caption: the diagram is shown only if the animated visual cannot be drawn. Leave "template" as an empty string on a point without a visual, and set its visual kind to "none" with empty strings. A point that shows pictures, as said below, gets no template. "images" is an empty list on every visual but those pictures.`;
}

function screen(mode: ShowMode, run: Run | null | undefined, templates: CatalogEntry[], length: RecapLength | null): string {
  const visuals = templates.length > 0 ? animated(templates, length) : DIAGRAMS;
  const where = run ? `The brief says the product is of kind "${run.kind}"${run.url ? ` and runs at ${run.url}` : ""}.` : "There is no brief to say how the product runs.";
  if (mode === "browser") {
    const signedIn = signInRule(run);
    return `${where} RECAPP starts it, and the "do" beats run in a real browser against it, so name the elements exactly as they are in the code, which you can read. Put the product on screen from the start: the first point opens it with a goto as its very first beat, or right after one short opening sentence. From then on the screen shows the product's latest state, so whenever a point talks about something that can be seen, show it instead of describing it over a still screen. Later points continue on the page the previous one left.${signedIn ? ` ${signedIn}` : ""}

${REAL_SCREENS}

${visuals} A point can have both a ${templates.length > 0 ? "visual" : "diagram"} and browser beats.

${PICTURES}`;
  }
  if (mode === "api") {
    return `${where} RECAPP starts it, and "do" beats run in a real browser against it. It is an API, so use a goto only where opening an address shows an answer worth seeing, and explain the rest with ${templates.length > 0 ? "visuals" : "diagrams"}.

${visuals} A point can have both a ${templates.length > 0 ? "visual" : "diagram"} and browser beats.

${PICTURES}`;
  }
  return `${where} There is nothing to open in a browser, so the show has no "do" beats at all: every point is told with "say" beats and, where it helps, a ${templates.length > 0 ? "visual" : "diagram"}.

${visuals}

${PICTURES}`;
}

export function picturesNote(pictures: TakenPictures): string {
  const taken = pictures.taken === 0 ? "" : `, ${pictures.taken === 1 ? "1 picture" : `${pictures.taken} pictures`} from the thread`;
  const missing = pictures.missing.length === 0 ? "" : `, ${pictures.missing.length === 1 ? "1 picture" : `${pictures.missing.length} pictures`} left out because ${pictures.missing.length === 1 ? "it is" : "they are"} not an image in the project: ${pictures.missing.join(", ")}`;
  return taken + missing;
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

export function writtenBeats(beats: Beat[]): Beat[] {
  return beats.map(normalBeat).filter((beat) => beat.kind !== "show");
}

export function writtenShow(answer: ShowAnswer): Presentation {
  const hands = handsFrom(answer.hands);
  return {
    ...(hands ? { hands } : {}),
    points: answer.points.map((point) => ({
      title: point.title,
      relatesTo: point.relatesTo,
      beats: writtenBeats(point.beats),
      visual: point.visual,
      template: point.visual.kind === "image" ? "" : (point.template ?? "").trim(),
      ...(point.intro === true ? { intro: true as const } : {}),
      ...(typeof point.ask === "string" ? { ask: point.ask, then: point.then ?? "back", ...(point.also ? { also: [...point.also] } : {}) } : {}),
      ...(point.intro === true && point.chat ? { chat: point.chat } : {}),
      ...(typeof point.tag === "string" && point.tag.trim() !== "" ? { tag: point.tag.trim() } : {}),
      ...(point.roles && point.roles.length > 0 ? { roles: point.roles.map((role) => ({ ...role })) } : {}),
      ...(point.links && Object.keys(point.links).length > 0 ? { links: { ...point.links } } : {}),
      ...(point.prepared && point.prepared.length > 0 ? { prepared: point.prepared.map((item) => ({ ...item })) } : {}),
    })),
  };
}

export function showProse(points: readonly Pick<Point, "title" | "beats" | "visual">[]): string[] {
  return points.flatMap((point) => [point.title, ...point.beats.map((beat) => beat.text), point.visual?.caption ?? ""]);
}

export const CHANGES_SHOW = "This show covers only the changes in the brief, which they asked for while watching an earlier recap. Open the product where each change can be seen and show it as it is now. Do not go through the rest of the thread again.";

export const FOCUS_SHOW =
  "Follow it in the show, in what the show covers and in how it tells it: it comes before RECAPP's defaults below. Where it narrows what to cover, show that and nothing else, and do not go through the rest of the thread.";

export const PR_SHOW =
  "Unless it says otherwise, this show covers only the pull or merge requests in the brief. Show what they change, as it behaves with the code the product runs from, and do not go through the rest of the thread.";

export function focusShow(scope: Extract<RecapScope, { kind: "focus" }>): string {
  const prs = scope.prs.length > 0 || (scope.links ?? []).length > 0 ? ` ${PR_SHOW}` : "";
  return `They started this recap with an instruction. Here it is again, word for word:

${instructionBlock(scope.text)}

${FOCUS_SHOW}${prs}`;
}

export function itemsShow(scope: Extract<RecapScope, { kind: "items" }>): string {
  const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
  const before = scope.since ? ", which an earlier recap of this thread already showed" : "";
  return `They chose what this show covers. Show only these items of the brief:
${list(scope.kept)}

Leave these out, even though they are in the brief${before}:
${list(scope.left)}

Do not show them or go through them: mention one only where what you show cannot be followed without it, and bring up decisions, questions and risks only where they belong to what you show.`;
}

export function scopeShow(scope: RecapScope | null | undefined): string {
  if (!scope) return "";
  if (scope.kind === "changes") return CHANGES_SHOW;
  if (scope.kind === "items") return itemsShow(scope);
  if (scope.kind === "dive") return diveShow(scope);
  return focusShow(scope);
}

export const SIZED =
  "Size the show to the work, never to a set number of points. It is spoken at about 1,000 characters a minute. A small change, such as a word, a line, a label or one fix, is one point said in about twenty seconds, at most about 300 characters, with no visual. A feature or a few related changes takes two to four points. Only a long piece of work with many requests takes more, up to seven. Whatever the work, a point is at most about 400 characters of speech. Within that, give each thing the time it is worth: what they can see on the screen needs a sentence, not an explanation, and a beat that does not earn its place goes.";

export const SHORT =
  "They asked for a short recap. Keep the whole show to about a minute, at most about 1,000 characters, in one to three points, however large the work, and shorter when the work is small. Say what they have now, what differs from what they asked and what is still open or unchecked, a sentence each, and leave out how it was built.";

export const FULL =
  "They asked for a full recap. Go through every thing they asked for, every decision made without them and how each thing was checked, in up to seven points, and take the time that needs. Full means more things covered, not more words for each. Do not stretch a small change to fill it: it stays a point or two.";

export function sizeRule(length: RecapLength | null | undefined): string {
  if (length === "short") return SHORT;
  if (length === "full") return FULL;
  return SIZED;
}

const BUILT_TELL =
  "- You did this work and you are showing it to them: speak as the one who built the product and knows it, never as if you were seeing it for the first time or only now finding out how it looks.";

const BUILT_ITEMS = `- Then show each thing they asked for, as it behaves now. In "relatesTo", give the numbers of their messages that the point answers.
- Show what was decided without them that matters to them and anything that differs from what they asked. Do not skip what is unfinished or unchecked: say it where that thing is shown or among what is still open, as a fact about how you checked it, such as "I checked this with requests to the server, not by clicking through the page".`;

/** For a recap made from what was written after /recapp alone: the copy explains work that someone else did. */
export const EXPLAINING_TELL =
  "- This work was not done in this thread and not by you: you read it, in the linked changes or in the project's code, and you are explaining it to them. Speak as someone who has studied it and knows it well, never as the one who built it or decided it: say what the change or the code does, not what you did.";

const EXPLAINING_ITEMS = `- Then go through each item of the brief, as the code does it now. In "relatesTo", give 1, their instruction, for every point.
- Show the decisions inside it, with their reasons, and anything that does not do what its description promises. Do not skip what is unfinished or unchecked: say it where that thing is shown or among what is still open, as a fact about how it was checked, such as "this was read in the code, not run".`;

export function prompt(language: string | null, run: Run | null | undefined, scope: RecapScope | null = null, templates: CatalogEntry[] = [], length: RecapLength | null = null, figures: FigureHint[] = [], explaining = false): string {
  const narrowed = scopeShow(scope);
  const mode = showMode(run);
  const intro =
    mode === "diagrams"
      ? "RECAPP will play it to the person like a video with your voice over it: you talk, and diagrams change on screen in front of them."
      : "RECAPP will play it to the person like a video with your voice over it: you talk, a real browser does what you say, and the screen changes in front of them.";
  const dive = scope?.kind === "dive";
  const recapOpening = mode === "browser"
    ? "Open with where things stand, with the product already on screen: what works and what does not, in a sentence or two."
    : "Open with where things stand: what works and what does not, in a sentence or two.";
  const opening = dive ? DIVE_OPENING : recapOpening;
  return `Now prepare the show. ${intro} They can stop you at any point to ask a question.${narrowed ? `\n\n${narrowed}` : ""}

Split it into points, the places worth stopping at, as few as the work needs. Each point is a list of beats in the order they happen:

${mode === "diagrams" ? `${SAY}\n  Every beat is a "say" beat: leave "action", "find", "role", "query" and "value" as empty strings.` : `${SAY}\n${DO}`}

${screen(mode, run, templates, length)}

Set "step" to 0 on every beat and leave "visuals" as an empty list: both are for a later step.

How to tell it:
- ${VOICE}
${dive ? DIVE_TELL : explaining ? EXPLAINING_TELL : BUILT_TELL}
- ${opening}
${dive ? DIVE_ITEMS : explaining ? EXPLAINING_ITEMS : BUILT_ITEMS}
- ${dive ? DIVE_SIZE : sizeRule(length)}${dive || length === "short" ? "" : " A part of the story split into one point per mechanism may take the show up to ten points."}
- ${DEPTH.replace(/\n/g, "\n  ")}
- Everything in say and do beats is spoken, at most ${MAX_NARRATION_CHARACTERS.toLocaleString("en-US")} characters for the whole show; what goes beyond that plays without voice.

${languageRule(language)}

${figureRequestRule(figures)}`;
}

export const script: Stage = {
  name: "script",
  after: ["brief", "choice"],

  async run(context) {
    const { recap, adapter } = context;
    if (!recap.copyId) throw new Error("There is no copy of the thread to write the show");
    await context.note("The copy is writing the show");
    const library = await openLibrary().catch(() => null);
    const templates = library?.templates ?? [];
    const language = languageOf(recap);
    const figures = await indexSummary(figureRequestsDir());
    const copyId = recap.copyId;
    const write = (text: string) => adapter.ask<ShowAnswer>(recap.session, text, SHOW_SCHEMA, { copyId, model: recap.options.model ?? undefined, signal: context.signal });
    let answer = await write(prompt(language, recap.brief?.run, recap.scope ?? null, templates, recap.options.length ?? null, figures, recap.fromInstruction === true));
    const requests = requestsOf(answer.data);
    let took = answer.durationMs;
    const wrote = wrongLanguage(language, showProse(answer.data.points));
    if (language && wrote) {
      await context.note(`The copy wrote the show in ${wrote}, so it is asked to write it again in ${language}`);
      answer = await write(rewritePrompt(language, wrote));
      took += answer.durationMs;
      requests.push(...requestsOf(answer.data));
    }
    const show = writtenShow(answer.data);
    const dropped = showMode(recap.brief?.run) === "diagrams" ? withoutBrowserBeats(show) : 0;
    const pictures = await takePictures(show, recap.session.cwd, pictureRoots([recap.session.cwd, productDir(recap)]), join(context.runtime.dir, PICTURES_FOLDER));
    if (show.points.length === 0) throw new Error("The copy returned a show with no points");
    recap.presentation = show;
    context.runtime.progress.showWritten();
    const beats = show.points.reduce((total, point) => total + point.beats.length, 0);
    const removed = dropped > 0 ? `, ${dropped} browser steps left out because there is nothing to open` : "";
    const asked = show.points.filter((point) => point.template !== "").length;
    const visuals = asked > 0 ? `, ${asked === 1 ? "1 point asks" : `${asked} points ask`} for a visual` : "";
    const requested = await recordFigureRequests(requests, recap.id, (context.runtime.figures ??= new Set()));
    const figureNote = requested === "" ? "" : `, ${requested}`;
    await context.note(`${show.points.length} points, ${beats} beats, written in ${Math.round(took / 1000)} s${removed}${visuals}${picturesNote(pictures)}${figureNote}`);
  },
};
