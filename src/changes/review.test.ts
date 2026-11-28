import assert from "node:assert/strict";
import { test } from "node:test";
import { PROMPT_MARK } from "../agents/mark.js";
import { sampleRecap } from "../ask/testing.js";
import { NEW_AGENT } from "../agents/agent-names.js";
import type { LocalAgent } from "../agents/types.js";
import type { Plan } from "./handoff.js";
import { differences, differenceText, freeze, leftOutByDefault, notedSince, sentPrompt } from "./review.js";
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
  agent: null,
  ...extra,
});

const settings = { mode: "auto", summary: "An agent RECAPP starts or continues works in auto mode.", port: 4821 };
const thread: LocalAgent = { id: "11111111-2222-3333-4444-555555555555", kind: "thread", name: "Build the idea board", origin: true, status: "stopped", cwd: "/tmp/recapp-sample", where: null, requests: [], holds: false, problem: null };
const plan: Plan = { agents: [thread, { ...NEW_AGENT }], routes: [] };

test("freezes what the viewer reviews: the chosen requests, the exact text each agent gets, and the mode", () => {
  const recap = sampleRecap();
  const list = [change("a", "Green button"), change("b", "Reset button", { status: "failed", attempts: 1, uncertain: true }), change("c", "Done already", { status: "done" })];
  const left = leftOutByDefault(list);
  assert.deepEqual([...left], ["b"], "a request that may be done already is not ticked by default");
  assert.deepEqual(freeze(recap, list, left, settings).handoffs, [], "nothing is ready before the agents are chosen");
  const frozen = freeze(recap, list, left, settings, plan);
  assert.deepEqual(
    frozen.items.map((item) => item.id),
    ["a"],
  );
  const text = frozen.prompts[thread.id] ?? "";
  assert.ok(text.startsWith(`${PROMPT_MARK}\n\n`), "the agent gets RECAPP's mark first, and the review shows it");
  assert.equal(text, sentPrompt(recap, frozen.items, settings), "the thread continued in place gets the text of the work prompt");
  assert.match(text, /<request number="1">\nGreen button\n<\/request>/);
  assert.match(text, /Send nothing to port 4821 of this machine/);
  assert.deepEqual(frozen.routes, [{ id: "a", agent: thread.id, brief: "" }]);
  assert.equal(frozen.mode, "auto");
  const both = freeze(recap, list, new Set(), settings, plan);
  assert.match(both.prompts[thread.id] ?? "", /Request 2, noted at 0:07 of the show[^\n]*\. It was attempted before and may be done in whole or in part, so look at the project first and do only what is still missing:\n<request number="2">\nReset button/);
  assert.deepEqual(freeze(recap, list, new Set(["a", "b"]), settings, plan).prompts, {});
  const moved = freeze(recap, list, new Set(), settings, plan, new Map([["b", NEW_AGENT.id]]));
  assert.deepEqual(
    moved.handoffs.map((handoff) => [handoff.agent.id, handoff.changes.map((item) => item.id)]),
    [
      [thread.id, ["a"]],
      ["new", ["b"]],
    ],
  );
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
