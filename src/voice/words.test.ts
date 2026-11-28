import assert from "node:assert/strict";
import { test } from "node:test";
import { evenWords, wordsFromAlignment } from "./words.js";

test("words are the characters between spaces, from the first one's start to the last one's end", () => {
  const characters = [..."Hi, there  you."];
  const starts = characters.map((_, index) => index * 0.1);
  const ends = characters.map((_, index) => index * 0.1 + 0.08);
  assert.deepEqual(wordsFromAlignment({ characters, character_start_times_seconds: starts, character_end_times_seconds: ends }), [
    { text: "Hi,", startMs: 0, endMs: 280 },
    { text: "there", startMs: 400, endMs: 880 },
    { text: "you.", startMs: 1100, endMs: 1480 },
  ]);
  assert.deepEqual(wordsFromAlignment(null), []);
  assert.deepEqual(wordsFromAlignment({ characters: [" ", " "], character_start_times_seconds: [0, 0.1], character_end_times_seconds: [0.1, 0.2] }), []);
});

test("words can be spread evenly over a length", () => {
  assert.deepEqual(evenWords(" One  two three ", 900), [
    { text: "One", startMs: 0, endMs: 300 },
    { text: "two", startMs: 300, endMs: 600 },
    { text: "three", startMs: 600, endMs: 900 },
  ]);
  assert.deepEqual(evenWords("   ", 900), []);
});
