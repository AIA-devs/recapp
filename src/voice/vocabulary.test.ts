import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import { keyTerms, MAX_KEY_TERMS, termsOf } from "./vocabulary.js";

test("the words the show uses are the words the transcription expects", () => {
  assert.deepEqual(keyTerms(sampleRecap()), ["Dark mode", "Where things stand", "Taking a vote back", "Voting on the idea board"]);
});

test("a long title gives its parts and the names inside them", () => {
  assert.deepEqual(termsOf("Idea board: voting, Top idea badge, vote take-back, post limit"), ["Idea board", "voting", "Top idea badge", "vote take-back", "post limit"]);
  assert.deepEqual(termsOf("The server now refuses a fourth vote from the same visitor and says so with the Votes Left counter in red"), ["Votes Left"]);
  assert.deepEqual(termsOf("ok"), []);
  assert.deepEqual(termsOf("Post [idea] {now}"), ["Post idea now"]);
});

test("terms are not repeated and stay within what the service takes", () => {
  const recap = sampleRecap();
  const points = recap.presentation?.points ?? [];
  for (let index = 0; index < 250; index++) points.push({ ...(points[0] as (typeof points)[number]), title: index % 2 === 0 ? `Feature number ${index}` : "taking a VOTE back", beats: [] });
  const terms = keyTerms(recap);
  assert.equal(terms.length, MAX_KEY_TERMS);
  assert.equal(new Set(terms.map((term) => term.toLowerCase())).size, terms.length);
  assert.ok(terms.every((term) => term.length <= 50 && term.split(" ").length <= 5 && !/[<>{}[\]\\]/.test(term)));
});
