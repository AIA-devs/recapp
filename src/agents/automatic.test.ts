import assert from "node:assert/strict";
import { test } from "node:test";
import { prompt as briefPrompt } from "../pipeline/brief.js";
import { prompt as showPrompt } from "../pipeline/script.js";
import { fromPerson, isAutomatic } from "./automatic.js";

const DELEGATED =
  "Delegated task node:delegated-task:command%3Amcp%3A0151610f-020d-4f74-839f-ad341a64cb71%3Adelegate-task%3A8cb9a559-9a34-4c81-bfde-81e128c82aa2 (S1 · Demo project and end-to-end harness) [completed]:\nS1 is done and verified.";
const PULL_REQUEST =
  "Update on pull request #110 (https://github.com/example/web/pull/110), which T3 Code is watching for you:\n- 1 new comment:";
const HANDOFF = "Context handoff (delta_since_target_last_seen):\nProvider context handoff. Thread: mcp:339a1a88. Covered app runs: 114-114.";
const ASKED =
  "The person is watching the recap of this thread that you prepared, and they stopped the show to ask you something.\n\n<question>\nWhy?\n</question>";
const SCHEDULED =
  "Scheduled check, every 30 minutes. You are the RECAPP core orchestrator for the night of 2026-11-27 to 2026-11-28.\n\nRead docs/PLAN.md and docs/STATUS.md";

test("recognises the turns a harness or RECAPP sends by how they start", () => {
  for (const text of [DELEGATED, PULL_REQUEST, HANDOFF, ASKED, `\n${DELEGATED}`]) assert.equal(isAutomatic(text), true, text.slice(0, 40));
  assert.equal(isAutomatic(briefPrompt([{ index: 1, text: "Build it", timestamp: null }], null)), true);
  assert.equal(isAutomatic(showPrompt(null, null)), true);
});

test("leaves to the copy what cannot be told for certain", () => {
  for (const text of [
    SCHEDULED,
    "Бардан ты лучший, я в тебя верю. Давай трахает этот хакатон",
    "Look at the delegated task node: is it done?",
    "Delegated task node: the S1 review said the e2e is flaky. Fix that first.",
    "Delegated task node:delegated-task:abc (S1) [completed]: pasted on one line, then my own ask",
    "Now prepare the slides for tomorrow",
    "RECAPP is great, now add an install command",
  ]) {
    assert.equal(isAutomatic(text), false, text.slice(0, 40));
  }
});

const turns = [1, 2, 3, 4].map((index) => ({ index, text: `message ${index}` }));

test("keeps only the messages the copy did not name", () => {
  assert.deepEqual(fromPerson(turns, [2, 4]), { kept: [turns[0], turns[2]], dropped: [2, 4], ignored: false });
});

test("ignores numbers that are not in the list", () => {
  assert.deepEqual(fromPerson(turns, [9, 3, 3, -1]), { kept: [turns[0], turns[1], turns[3]], dropped: [3], ignored: false });
});

test("keeps every message when the copy names them all", () => {
  assert.deepEqual(fromPerson(turns, [1, 2, 3, 4]), { kept: turns, dropped: [], ignored: true });
  assert.deepEqual(fromPerson(turns, []), { kept: turns, dropped: [], ignored: false });
});
