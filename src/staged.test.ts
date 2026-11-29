import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat } from "./presentation.js";
import { chipsOf, findStaged, STAGED_CHIP_WAIT_MS, stagedOf, stagedTexts, StagedError } from "./staged.js";

function say(text: string, extra: Partial<Beat> = {}): Beat {
  return { kind: "say", text, action: "", find: "", role: "", query: "", value: "", ...extra };
}

test("a staged question reads its answer steps and its flags", () => {
  const question = stagedOf(
    {
      viewer: "Can it show first names?",
      who: "Maya",
      answer: [
        { change: "Show first names", understood: "First names in the Owner column" },
        { panel: "changes" },
        { progress: "working" },
        { wait: 800 },
        { apply: "names" },
        { progress: "done", result: "Done" },
        { say: "Done. Look." },
        { panel: null },
        { hover: { css: ".badge" }, text: "Point at it" },
        { goto: "/", text: "Open the inbox" },
      ],
    },
    "beat",
  );
  assert.equal(question.who, "Maya");
  assert.equal(question.typed, false);
  assert.equal(question.chip, false);
  assert.equal(question.wait, STAGED_CHIP_WAIT_MS);
  assert.deepEqual(
    question.answer.map((step) => step.kind),
    ["change", "panel", "progress", "wait", "apply", "progress", "say", "panel", "do", "do"],
  );
  assert.deepEqual(question.answer[8], { kind: "do", text: "Point at it", action: "hover", find: "css", role: "", query: ".badge", value: "" });
  assert.throws(() => stagedOf({ viewer: "Hi?", answer: [{ progress: "sent later" }] }, "beat"), StagedError);
  assert.throws(() => stagedOf({ viewer: "Hi?", answer: [{ point: [] , visual: 1 }] }, "beat"), /must list the ids/);
  assert.throws(() => stagedOf({ viewer: "Hi?", after: -1, answer: [{ say: "Hi." }] }, "beat"), /whole number/);
});

test("chips are typed questions, and only spoken questions and answers need recordings", () => {
  const chips = chipsOf([{ viewer: "What was not tested?", wait: 8000, answer: [{ say: "Two things." }] }], "chips");
  assert.equal(chips[0]?.chip, true);
  assert.equal(chips[0]?.typed, true);
  assert.equal(chips[0]?.wait, 8000);
  const spoken = stagedOf({ viewer: "What is red?", answer: [{ say: "Overdue." }] }, "beat");
  const typed = stagedOf({ viewer: "Can you make coffee?", typed: true, answer: [{ say: "I wish." }] }, "beat");
  const presentation = { points: [{ beats: [say("One.", { viewer: spoken }), say("Two.", { viewer: typed }), say("Now you.", { offers: chips })] }] };
  assert.deepEqual(stagedTexts(presentation), { agent: ["Overdue.", "I wish.", "Two things."], viewer: ["What is red?"] });
  assert.equal(findStaged(presentation, "  Can you make coffee? ")?.typed, true);
  assert.equal(findStaged(presentation, "Something else"), null);
});
