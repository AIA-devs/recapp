import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Presentation } from "../presentation.js";
import { figureRequestRule } from "../figures/rule.js";
import type { Brief } from "../recap.js";
import { VOICE } from "./instruction.js";
import { languageRule } from "./language.js";
import { FULL, PICTURES, picturesNote, prompt, REAL_SCREENS, SHORT, showMode, signInRule, SIZED, withoutBrowserBeats, writtenShow } from "./script.js";

const run = (kind: Brief["run"]["kind"], url = "http://localhost:4870"): Brief["run"] => ({ kind, install: "", start: "npm start", url, portEnv: "PORT", reset: "", notes: "" });
const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act: Beat = { kind: "do", text: "Open", action: "goto", find: "", role: "", query: "", value: "/" };

test("opens the product in a browser only when there is a web product", () => {
  assert.equal(showMode(run("web_app")), "browser");
  assert.equal(showMode(run("api")), "api");
  for (const kind of ["cli", "library", "none"] as const) assert.equal(showMode(run(kind)), "diagrams");
  assert.equal(showMode(run("web_app", "")), "diagrams");
  assert.equal(showMode(null), "diagrams");
});

test("asks for the product on screen first only for a web product", () => {
  const web = prompt(null, run("web_app"));
  assert.match(web, /Put the product on screen from the start/);
  assert.match(web, /runs at http:\/\/localhost:4870/);
  const library = prompt(null, run("library", ""));
  assert.doesNotMatch(library, /goto as its very first beat|on screen from the start|already on screen/);
  assert.match(library, /no "do" beats at all/);
  assert.match(library, /kind "library"/);
  assert.doesNotMatch(prompt(null, run("api")), /on screen from the start/);
});

test("speaks as the one who built the product and says what was unchecked in its place", () => {
  for (const kind of ["web_app", "api", "library"] as const) {
    const text = prompt(null, run(kind));
    assert.ok(text.includes(`How to tell it:\n- ${VOICE}\n`), "every show is told in the voice of a tired senior developer");
    assert.match(VOICE, /like a tired senior developer telling a colleague what changed/);
    assert.match(VOICE, /Say what it was and what it is now/);
    assert.match(VOICE, /Keep only what matters to them: what they will see or use differently, a decision they need to know about, and what is broken, unfinished or unchecked, which you never leave out\./);
    assert.match(VOICE, /Drop the rest, even when it is true and new: detail beyond what they need to follow the change/);
    assert.match(VOICE, /Leave out greetings and introductions, saying what you are about to show/);
    assert.match(VOICE, /praise of the work or of the result, describing what they already see on the screen instead of what changed in it/);
    assert.match(VOICE, /any summary, wrap-up or invitation at the end/);
    assert.match(text, /one to three short sentences, no code, no file names/);
    assert.match(text, /what works and what does not, in a sentence or two\./);
    assert.match(text, /speak as the one who built the product and knows it, never as if you were seeing it for the first time/);
    assert.match(text, /unchecked: say it where that thing is shown or among what is still open, as a fact about how you checked it/);
  }
});

test("asks for every action to be told in one short spoken sentence in the first person, within the spoken limit", () => {
  for (const kind of ["web_app", "api"] as const) {
    const text = prompt(null, run(kind));
    assert.match(text, /A "do" beat is one action in the browser\. Its "text" is said aloud while the action happens/);
    assert.match(text, /one short sentence in the first person saying what you do, and why only when the action does not make it plain, such as "I add a second phone number to the same locker"/);
    assert.match(text, /Never a bare label such as "Type another phone"/);
    assert.match(text, /keep it under twelve words/);
    assert.doesNotMatch(text, /a few words in "text" describing it for the caption/);
    assert.match(text, /Everything in say and do beats is spoken, at most 12,000 characters for the whole show/);
  }
  assert.doesNotMatch(prompt(null, run("library", "")), /Its "text" is said aloud while the action happens/);
});

test("sizes the show to the work, with no floor of points, unless a length was asked for", () => {
  const templates = [{ name: "flow", summary: "Use for a system of services and what travels between them." }];
  for (const kind of ["web_app", "api", "library"] as const) {
    const sized = prompt(null, run(kind), null, templates);
    assert.doesNotMatch(sized, /three to seven points|three to/);
    assert.ok(sized.includes(SIZED));
    assert.match(sized, /A small change, such as a word, a line, a label or one fix, is one point said in about twenty seconds, at most about 300 characters, with no visual\. A feature or a few related changes takes two to four points\. Only a long piece of work with many requests takes more, up to seven\. Whatever the work, a point is at most about 400 characters of speech\./);
    assert.match(sized, /never to a set number of points/);
    assert.match(sized, /A visual is the default: every point that has no "do" beats gets one/);
    assert.match(sized, /At most 12 in the show/);
    assert.match(sized, /A part of the story split into one point per mechanism may take the show up to ten points\./);
    assert.doesNotMatch(sized, /They asked for a (short|full) recap/);
    const short = prompt(null, run(kind), null, templates, "short");
    assert.ok(short.includes(SHORT));
    assert.ok(!short.includes(SIZED));
    assert.match(short, /about a minute, at most about 1,000 characters, in one to three points, however large the work/);
    assert.match(short, /At most 1 in the show/);
    assert.doesNotMatch(short, /up to ten points/);
    const full = prompt(null, run(kind), null, templates, "full");
    assert.ok(full.includes(FULL));
    assert.match(full, /every decision made without them and how each thing was checked, in up to seven points/);
    assert.match(full, /Full means more things covered, not more words for each\./);
    assert.match(full, /At most 12 in the show/);
  }
  assert.match(prompt(null, run("library", "")), /For work that has nothing to click and takes more than a sentence or two to explain/);
});

test("leaves out browser steps when there is nothing to open", () => {
  const presentation: Presentation = {
    points: [
      { title: "Only clicks", relatesTo: [1], beats: [act], visual: { kind: "none", source: "", caption: "" } },
      { title: "Told", relatesTo: [1], beats: [say("Hello"), act], visual: { kind: "none", source: "", caption: "" } },
      { title: "Drawn", relatesTo: [1], beats: [act], visual: { kind: "mermaid", source: "graph LR; a-->b", caption: "Flow" } },
    ],
  };
  assert.equal(withoutBrowserBeats(presentation), 3);
  assert.deepEqual(
    presentation.points.map((point) => [point.title, point.beats.length]),
    [["Told", 1]],
  );
});

test("asks for prose in the chosen language and keeps what must work as it is", () => {
  const rule = languageRule("Russian");
  assert.match(rule, /^Write the prose in Russian, from the first word to the last: titles, summaries, narration, captions, questions and answers\./);
  assert.match(rule, /commands, addresses, paths, code, diagram syntax, and the names of elements on screen/);
  assert.match(languageRule(null), /in the language the person's messages in this thread are written in/);
  assert.doesNotMatch(rule, /not a reply to you/);
});

test("offers the catalog's templates for work with nothing to click, and keeps diagrams without it", () => {
  const templates = [{ name: "flow", summary: "Use for a system of services and what travels between them." }];
  const offered = prompt(null, run("web_app"), null, templates);
  assert.match(offered, /<templates>\n- flow: Use for a system of services and what travels between them\.\n<\/templates>/);
  assert.match(offered, /Put the name of a template from this list in "template"/);
  assert.match(offered, /At most 12 in the show/);
  assert.match(offered, /A visual is the default: every point that has no "do" beats gets one, unless it is a pure transition of one short sentence/);
  assert.match(offered, /One point tells one mechanism/);
  assert.match(offered, /When none of them can, pick the closest one/);
  assert.match(offered, /place its steps between the beats, each with a short sentence said while it plays/);
  assert.match(offered, /A picture of parts and how they connect is planned whole but builds up on screen: each part appears when the narration first gets to it and is lit while it is explained\. So tell such a point part by part, in the order the parts should appear/);
  assert.match(offered, /Set "step" to 0 on every beat and leave "visuals" as an empty list/);
  const plain = prompt(null, run("web_app"));
  assert.doesNotMatch(plain, /<templates>/);
  assert.match(plain, /set "visual" to a mermaid diagram/);
  assert.match(plain, /Leave "template" as an empty string\./);
  assert.match(prompt(null, run("library", ""), null, templates), /where it helps, a visual\./);
});

test("a web show can change the window size or show several sizes side by side, shows real screens instead of diagrams, and can show the thread's pictures", () => {
  const web = prompt(null, run("web_app"));
  assert.match(web, /action "viewport": "value" is the size of the browser window from this beat on: "phone" \(390 by 844, a touch screen\), "tablet" \(768 by 1024, a touch screen\), "desktop" \(1280 by 800, the size every show starts at\)/);
  assert.match(web, /"value" can also list two or three different sizes, such as "phone, tablet, desktop": from that beat on the viewer sees the page at each of them side by side/);
  assert.match(web, /Use a list whenever the work is about how screens look at several sizes/);
  assert.match(web, /Side by side, the first size is the one you act in/);
  assert.doesNotMatch(web, /one after the other/);
  assert.ok(web.includes(REAL_SCREENS));
  assert.match(REAL_SCREENS, /^A diagram never stands in for a screen\./);
  assert.ok(web.includes(PICTURES));
  assert.match(PICTURES, /Set its visual kind to "image", put up to four of them in "images"/);
  assert.doesNotMatch(prompt(null, run("library", "")), /action "viewport"|A diagram never stands in for a screen/);
  assert.ok(prompt(null, run("library", "")).includes(PICTURES), "a show without a browser can still show the pictures the thread took");
});

test("a show whose brief signs in by itself opens the pages behind the sign-in and never says it cannot sign in", () => {
  const plain = run("web_app");
  assert.equal(signInRule(plain), "");
  assert.doesNotMatch(prompt(null, plain), /signs the product in/);
  const step = { action: "cookie" as const, find: "" as const, role: "", query: "sid", value: "{{TOKEN}}" };
  const signed = { ...plain, signIn: { account: "a test exhibitor", where: "the dev API", prepare: "./setup.sh", steps: [step], check: "/portal", cleanup: "./cleanup.sh" } };
  const text = prompt(null, signed);
  assert.match(text, /RECAPP signs the product in as a test exhibitor before the show starts, as the brief says, so the show starts signed in: open the pages behind the sign-in directly with a goto/);
  assert.match(text, /Never say that you cannot sign in\./);
  assert.equal(signInRule({ ...plain, signIn: { ...signed.signIn, steps: [] } }), "");
});

test("the note says how many of the thread's pictures were kept and which were left out", () => {
  assert.equal(picturesNote({ taken: 0, missing: [], emptied: [] }), "");
  assert.equal(picturesNote({ taken: 2, missing: [], emptied: [] }), ", 2 pictures from the thread");
  assert.equal(picturesNote({ taken: 1, missing: ["qa/gone.png"], emptied: [3] }), ", 1 picture from the thread, 1 picture left out because it is not an image in the project: qa/gone.png");
});

test("keeps the show as written, without show beats before there is a visual", () => {
  const written = writtenShow({
    points: [
      {
        title: "Limit",
        relatesTo: [4],
        beats: [{ ...say("Posting is limited."), step: 0 }, { ...say("Too early"), kind: "show", step: 2 }, { ...act, step: 0 }],
        visual: { kind: "none", source: "", caption: "" },
        template: " flow ",
      },
    ],
    visuals: [],
  });
  assert.deepEqual(written.points[0]?.beats, [say("Posting is limited."), act]);
  assert.equal(written.points[0]?.template, "flow");
  const pictured = writtenShow({
    points: [{ title: "Before and after", relatesTo: [1], beats: [say("Here they are.")], visual: { kind: "image", source: "", caption: "Boats", images: [{ path: "qa/a.png", label: "Before" }] }, template: "table" }],
    visuals: [],
  });
  assert.equal(pictured.points[0]?.template, "", "a point that shows pictures gets no animated visual");
});

test("the show prompt grows only by the figure request rule and the list of figures already asked for", () => {
  const templates = [{ name: "flow", summary: "Use for a system of services and what travels between them." }];
  const figures = Array.from({ length: 50 }, (_, number) => ({ slug: `figure-${number}`, summary: `Figure number ${number}, ${"drawn with many words ".repeat(12)}` }));
  for (const kind of ["web_app", "library"] as const) {
    const plain = prompt(null, run(kind), null, templates);
    const listed = prompt(null, run(kind), null, templates, null, figures);
    assert.ok(plain.endsWith(`\n\n${figureRequestRule([])}`));
    assert.ok(listed.endsWith(`\n\n${figureRequestRule(figures)}`));
    assert.equal(listed.slice(0, plain.length - figureRequestRule([]).length), plain.slice(0, plain.length - figureRequestRule([]).length));
    assert.equal(listed.length - plain.length, figureRequestRule(figures).length - figureRequestRule([]).length);
    assert.ok(listed.length - plain.length <= 50 * 140);
    assert.ok(figureRequestRule([]).length < 1200);
  }
  const last = prompt(null, run("web_app"), null, templates, null, figures).split("\n").at(-1) ?? "";
  assert.match(last, /^- figure-49: Figure number 49, drawn with many words .*…$/);
  assert.equal(last.length, "- figure-49: ".length + 120);
});
