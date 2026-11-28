import assert from "node:assert/strict";
import { test } from "node:test";
import type { Question } from "../ask/types.js";
import { actionsSeen } from "./acting.js";

function question(id: string, actions: number): Question {
  return {
    id,
    text: "What happens if I vote again?",
    at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: 0, url: null },
    askedAt: "2026-11-28T00:00:00.000Z",
    status: "answering",
    answer: "",
    actions: Array.from({ length: actions }, (_, index) => ({ text: `step ${index}`, snapshotFile: null })),
    error: null,
  };
}

test("a new action on a question this tab asked is noticed", () => {
  const asked = new Set(["mine"]);
  let state = actionsSeen(new Map(), [question("mine", 0)], asked);
  assert.equal(state.acted, false);
  state = actionsSeen(state.seen, [question("mine", 1)], asked);
  assert.equal(state.acted, true);
  state = actionsSeen(state.seen, [question("mine", 1)], asked);
  assert.equal(state.acted, false);
  state = actionsSeen(state.seen, [question("mine", 2)], asked);
  assert.equal(state.acted, true);
});

test("actions on questions another tab asked change nothing", () => {
  let state = actionsSeen(new Map(), [question("theirs", 0)], new Set(["mine"]));
  state = actionsSeen(state.seen, [question("theirs", 3)], new Set(["mine"]));
  assert.equal(state.acted, false);
});

test("actions that were already there when the questions were loaded change nothing", () => {
  const asked = new Set(["mine"]);
  let state = actionsSeen(new Map(), [question("mine", 2)], asked);
  assert.equal(state.acted, false);
  state = actionsSeen(state.seen, [question("mine", 2)], asked);
  assert.equal(state.acted, false);
});

test("a question seen before this tab knew it asked it still counts once it is known", () => {
  const asked = new Set<string>();
  let state = actionsSeen(new Map(), [question("mine", 0)], asked);
  asked.add("mine");
  state = actionsSeen(state.seen, [question("mine", 1)], asked);
  assert.equal(state.acted, true);
});
