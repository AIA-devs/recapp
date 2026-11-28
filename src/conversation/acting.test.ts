import assert from "node:assert/strict";
import { test } from "node:test";
import type { Question, QuestionStatus } from "../ask/types.js";
import { ActingFollower } from "./acting.js";

function question(id: string, actions: number, status: QuestionStatus = "answering"): Question {
  return {
    id,
    text: "What happens if I vote again?",
    at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: 0, url: null },
    askedAt: "2026-11-28T00:00:00.000Z",
    status,
    answer: "",
    actions: Array.from({ length: actions }, (_, index) => ({ text: `step ${index}`, snapshotFile: null })),
    error: null,
  };
}

test("each new action on a question this tab asked brings the live page up while the viewer stays with it", () => {
  const follower = new ActingFollower();
  const asked = new Set(["mine"]);
  assert.equal(follower.update([question("mine", 0)], asked), false);
  assert.equal(follower.update([question("mine", 1)], asked), true);
  assert.equal(follower.update([question("mine", 1)], asked), false);
  assert.equal(follower.update([question("mine", 2)], asked), true);
});

test("once the viewer leaves the live page while the answer goes on, later actions of that answer leave the stage alone", () => {
  const follower = new ActingFollower();
  const asked = new Set(["mine", "next"]);
  follower.update([question("mine", 0), question("next", 0, "waiting")], asked);
  assert.equal(follower.update([question("mine", 1), question("next", 0, "waiting")], asked), true);
  follower.left([question("mine", 1), question("next", 0, "waiting")]);
  assert.equal(follower.update([question("mine", 2), question("next", 0, "waiting")], asked), false);
  assert.equal(follower.update([question("mine", 3, "done"), question("next", 0, "answering")], asked), false);
  assert.equal(follower.update([question("mine", 3, "done"), question("next", 1, "answering")], asked), true);
});

test("leaving after an answer is done changes nothing for the questions that come later", () => {
  const follower = new ActingFollower();
  const asked = new Set(["mine"]);
  follower.update([question("mine", 0)], asked);
  follower.update([question("mine", 1, "done")], asked);
  follower.left([question("mine", 1, "done")]);
  assert.equal(follower.update([question("mine", 1, "done")], asked), false);
});

test("actions on questions another tab asked, or already there when the questions were loaded, change nothing", () => {
  const follower = new ActingFollower();
  follower.update([question("theirs", 0), question("old", 2)], new Set(["old"]));
  assert.equal(follower.update([question("theirs", 3), question("old", 2)], new Set(["old"])), false);
});

test("a question seen before this tab knew it asked it still counts once it is known", () => {
  const follower = new ActingFollower();
  const asked = new Set<string>();
  follower.update([question("mine", 0)], asked);
  asked.add("mine");
  assert.equal(follower.update([question("mine", 1)], asked), true);
});
