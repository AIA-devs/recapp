import assert from "node:assert/strict";
import { test } from "node:test";
import { PROMPT_MARK } from "../agents/mark.js";
import { sampleRecap } from "../ask/testing.js";
import { differences, differenceText, freeze, leftOutByDefault, notedSince } from "./review.js";
import type { ChangeRequest } from "./types.js";

const change = (id: string, text: string, extra: Partial<ChangeRequest> = {}): ChangeRequest => ({
  id,
  text,
  at: { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" },
  picture: null,
  questionId: null,
  notedAt: "2026-11-28T01:00:00.000Z",
  status: "noted",
  result: null,
  attempts: 0,
  uncertain: false,
  ...extra,
});

const settings = { mode: "auto", summary: "The copy works in auto mode.", port: 4821 };

test("freezes what the viewer reviews: the chosen requests, the exact text the copy gets, and the mode", () => {
  const recap = sampleRecap();
  const list = [change("a", "Green button"), change("b", "Reset button", { status: "failed", attempts: 1, uncertain: true }), change("c", "Done already", { status: "done" })];
  const left = leftOutByDefault(list);
  assert.deepEqual([...left], ["b"], "a request that may be done already is not ticked by default");
  const frozen = freeze(recap, list, left, settings);
  assert.deepEqual(
    frozen.items.map((item) => item.id),
    ["a"],
  );
  assert.ok(frozen.prompt.startsWith(`${PROMPT_MARK}\n\n`), "the copy gets RECAPP's mark first, and the review shows it");
  assert.match(frozen.prompt, /<request number="1">\nGreen button\n<\/request>/);
  assert.match(frozen.prompt, /Send nothing to port 4821 of this machine/);
  assert.equal(frozen.mode, "auto");
  const both = freeze(recap, list, new Set(), settings);
  assert.match(both.prompt, /Request 2, noted at 0:07 of the show[^\n]*\. It was attempted before and may be done in whole or in part, so look at the project first and do only what is still missing:\n<request number="2">\nReset button/);
  assert.equal(freeze(recap, list, new Set(["a", "b"]), settings).prompt, "");
});

test("a request noted while the review is open does not join it", () => {
  const recap = sampleRecap();
  const opened = [change("a", "Green button")];
  const frozen = freeze(recap, opened, new Set(), settings);
  const now = [...opened, change("n", "Noted meanwhile")];
  assert.deepEqual(
    frozen.items.map((item) => item.id),
    ["a"],
  );
  assert.deepEqual(
    notedSince(frozen, new Set(["a"]), now).map((item) => item.id),
    ["n"],
  );
  assert.deepEqual(differences(frozen.items, now), []);
});

test("names what changed after the review: edited, removed, or already sent", () => {
  const reviewed = [
    { id: "a", text: "Green button" },
    { id: "b", text: "Bigger title" },
    { id: "c", text: "Smaller footer" },
  ];
  const now = [change("a", "Green button, and delete the database"), change("c", "Smaller footer", { status: "sent" })];
  const found = differences(reviewed, now);
  assert.deepEqual(found, [
    { id: "a", reason: "edited", text: "Green button, and delete the database" },
    { id: "b", reason: "removed", text: null },
    { id: "c", reason: "sent", text: "Smaller footer" },
  ]);
  assert.equal(differenceText(found, reviewed), '"Green button" was edited. "Bigger title" was removed from the list. "Smaller footer" was already sent.');
});
