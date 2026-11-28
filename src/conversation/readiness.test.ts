import assert from "node:assert/strict";
import { test } from "node:test";
import { DENIED, DENIED_FIELD, readinessOf, refusalOf } from "./readiness.js";
import { sampleSource } from "../player/testing.js";

const source = sampleSource();
const ready = { status: "ready" as const, copyId: "copy-1", presentation: source.presentation, timeline: source.timeline };

test("a recap with a show and a copy is ready once its show is loaded", () => {
  assert.deepEqual(readinessOf(ready, true, false), { ready: true });
  assert.deepEqual(readinessOf({ ...ready, status: "preparing" }, true, false), { ready: true });
  assert.deepEqual(readinessOf(ready, false, false), { ready: false, reason: "The show is loading." });
});

test("a recap without a show is not ready, and says whether it is still coming", () => {
  assert.deepEqual(readinessOf({ ...ready, status: "preparing", presentation: null, timeline: null }, false, false), { ready: false, reason: "You can ask once the show is ready." });
  assert.deepEqual(readinessOf({ ...ready, status: "failed", timeline: null }, false, false), {
    ready: false,
    reason: "This recap could not be prepared, so there is no show to ask about.",
  });
  assert.deepEqual(readinessOf({ ...ready, timeline: { ...source.timeline, segments: [] } }, true, false), { ready: false, reason: "You can ask once the show is ready." });
});

test("a recap with no copy of the thread cannot take questions", () => {
  assert.deepEqual(readinessOf({ ...ready, copyId: null }, true, false), { ready: false, reason: "This recap has no copy of the thread to answer questions." });
});

test("a page RECAPP refused cannot ask, whatever the recap", () => {
  assert.deepEqual(readinessOf(ready, true, true), { ready: false, reason: DENIED_FIELD });
});

test("says why a question was refused, in the server's words when it gave them", () => {
  assert.equal(refusalOf(429, "8 questions are already waiting."), "8 questions are already waiting.");
  assert.equal(refusalOf(429, undefined), "Too many questions are waiting. Ask again when one of them is answered.");
  assert.equal(refusalOf(409, "The recap is still being prepared."), "The recap is still being prepared.");
  assert.equal(refusalOf(409, "  "), "The recap is not ready for questions yet.");
  assert.equal(refusalOf(403, "From another machine, RECAPP needs its viewer key."), DENIED);
  assert.equal(refusalOf(404, "No such recap"), "This recap is no longer kept by RECAPP.");
  assert.equal(refusalOf(500, "disk full"), "RECAPP could not take the question: disk full");
  assert.equal(refusalOf(502, null), "RECAPP could not take the question.");
  assert.equal(refusalOf(400, 'The question needs a "text"'), 'The question needs a "text"');
  assert.equal(refusalOf(418, 42), "RECAPP refused the question (418).");
});
