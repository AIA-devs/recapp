import assert from "node:assert/strict";
import { test } from "node:test";
import { guideAllowed, guideQuery, guideTargetOf, insideLine, pickedLine, spokenLabel } from "./guide.js";

test("the agent's own lines name where the viewer is and invite a question", () => {
  assert.equal(insideLine("Orders API"), "We are inside Orders API. Ask what you want to know.");
  assert.equal(pickedLine("Mailer"), "You picked Mailer. What do you want to know about it?");
  assert.equal(spokenLabel("Idea board → Votes API"), "Idea board to Votes API");
  assert.equal(spokenLabel("api->db"), "api to db");
  assert.equal(pickedLine("is it revoked?"), "You picked is it revoked? What do you want to know about it?");
  assert.equal(insideLine("Checkout…"), "We are inside Checkout… Ask what you want to know.");
});

test("the line is never said over a question, an answer being spoken or the way back to the show", () => {
  assert.equal(guideAllowed(null, false, false), true);
  assert.equal(guideAllowed("idle", false, false), true);
  assert.equal(guideAllowed("answered", false, false), true);
  for (const phase of ["hearing", "transcribing", "thinking", "answering"] as const) assert.equal(guideAllowed(phase, false, false), false);
  assert.equal(guideAllowed("answered", true, false), false);
  assert.equal(guideAllowed("idle", false, true), false);
});

test("what the line is about travels as a query and is read back exactly", () => {
  const inside = guideQuery(2, { kind: "inside", openPath: ["api", "a,b"] });
  assert.equal(inside, "point=2&open=api&open=a%2Cb");
  assert.deepEqual(guideTargetOf(new URLSearchParams(inside)), { pointIndex: 2, target: { kind: "inside", openPath: ["api", "a,b"] } });
  const picked = guideQuery(0, { kind: "picked", id: "mailer" });
  assert.deepEqual(guideTargetOf(new URLSearchParams(picked)), { pointIndex: 0, target: { kind: "picked", id: "mailer" } });
  for (const query of ["", "point=x&pick=a", "point=1", "point=1&pick=", "point=1&open=", "point=1&pick=a&open=b", "point=1&pick=a&pick=b", "point=99999&pick=a"]) {
    assert.equal(guideTargetOf(new URLSearchParams(query)), null, query);
  }
});
