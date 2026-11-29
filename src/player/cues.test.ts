import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat } from "../presentation.js";
import { chipAt, linkedPoint, questionAt, ROLE_PICK_MS, rolesAt } from "./cues.js";

const plain = { kind: "say", text: "Hi.", action: "", find: "", role: "", query: "", value: "" } satisfies Beat;

test("a picked part opens the point its own link or the link of the part around it names", () => {
  const links = { "requests#find": 2, requests: 1 };
  assert.equal(linkedPoint(links, "requests#find"), 2);
  assert.equal(linkedPoint(links, "requests#find.asked"), 2);
  assert.equal(linkedPoint(links, "requests.status"), 1);
  assert.equal(linkedPoint(links, "other"), null);
  assert.equal(linkedPoint(undefined, "requests"), null);
});

test("the chip over the stage is the last one a beat of the point set, until a beat takes it away", () => {
  const beats: Beat[] = [plain, { ...plain, chip: "Live app" }, plain, { ...plain, chip: "" }, plain];
  assert.equal(chipAt(beats, 0), null);
  assert.equal(chipAt(beats, 1), "Live app");
  assert.equal(chipAt(beats, 2), "Live app");
  assert.equal(chipAt(beats, 4), null);
  assert.equal(chipAt(undefined, 0), null);
});

test("the viewer's question shows only while its own beat plays", () => {
  const beats: Beat[] = [plain, { ...plain, question: "Why is Nadia on top?" }, { ...plain, question: "Bank dispute", asker: "Maya clicked" }];
  assert.equal(questionAt(beats, 0), null);
  assert.deepEqual(questionAt(beats, 1), { text: "Why is Nadia on top?", asker: "You asked" });
  assert.deepEqual(questionAt(beats, 2), { text: "Bank dispute", asker: "Maya clicked" });
});

test("an intro with roles offers them for its first seconds, and only the time played fills the show's own role", () => {
  const roles = [{ label: "I build it", demo: "a6326ef1" }, { label: "I run the business", demo: null }];
  const points = [{ roles }];
  const intro = { start: 0 };
  const started = { loading: false, started: true };
  assert.equal(rolesAt(points, intro, 0, { loading: true, started: false }), null);
  assert.deepEqual(rolesAt(points, intro, 0, { loading: false, started: false }), { roles, share: 0 });
  assert.deepEqual(rolesAt(points, intro, ROLE_PICK_MS / 2, started), { roles, share: 0.5 });
  assert.equal(rolesAt(points, intro, ROLE_PICK_MS, started), null);
  assert.equal(rolesAt([{}], intro, 0, started), null);
  assert.equal(rolesAt(points, null, 0, started), null);
});
