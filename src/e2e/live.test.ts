import assert from "node:assert/strict";
import { test } from "node:test";
import { countVotes } from "./live.js";

test("votes are counted wherever the product's answer keeps them", () => {
  assert.equal(countVotes({ ideas: [{ title: "A", votes: 2, voted: true }, { title: "B", votes: 1 }], votesLeft: 1 }), 3);
  assert.equal(countVotes([{ title: "A", voters: ["x", "y"] }, { title: "B", voters: [] }]), 2);
  assert.equal(countVotes([{ title: "A", voteCount: 4 }]), 4);
});

test("limits and what is left are not votes", () => {
  assert.equal(countVotes({ votesLeft: 3, maxVotes: 3, votesPerVisitor: 3, remainingVotes: 2 }), null);
});

test("an answer without vote counts gives no total", () => {
  assert.equal(countVotes([{ title: "A" }]), null);
  assert.equal(countVotes("nothing"), null);
});
