import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Presentation } from "../presentation.js";
import type { Brief } from "../recap.js";
import { languageRule } from "./language.js";
import { prompt, showMode, withoutBrowserBeats } from "./script.js";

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
  assert.match(rule, /^Write the prose in Russian: titles, summaries, narration, captions, questions and answers\./);
  assert.match(rule, /commands, addresses, paths, code, diagram syntax, and the names of elements on screen/);
  assert.match(languageRule(null), /in the language the person's messages in this thread are written in/);
  assert.doesNotMatch(rule, /not a reply to you/);
});
