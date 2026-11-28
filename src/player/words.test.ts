import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { frameAt, showOf, wordCues } from "./frame.js";
import { say } from "./testing.js";
import { spokenCount, timeTokens, tokensOf, wordsSpoken } from "./words.js";

const words = [
  { text: "Votes", startMs: 0, endMs: 300 },
  { text: "go", startMs: 350, endMs: 500 },
  { text: "to", startMs: 520, endMs: 600 },
  { text: "ideas", startMs: 650, endMs: 900 },
  { text: "json.", startMs: 950, endMs: 1300 },
];

test("each word of a caption gets the moment it is spoken, also where the caption has formatting the voice did not read", () => {
  assert.deepEqual(tokensOf("  Votes go\nto  "), ["Votes", "go", "to"]);
  assert.deepEqual(
    timeTokens("Votes go to ideas json.", words, 1000).map((token) => token.at),
    [1000, 1350, 1520, 1650, 1950],
  );
  const marked = timeTokens("**Votes** go to `ideas` json.", words);
  assert.deepEqual(
    marked.map((token) => [token.text, token.at]),
    [
      ["**Votes**", 0],
      ["go", 350],
      ["to", 520],
      ["`ideas`", 650],
      ["json.", 950],
    ],
  );
  const joined = timeTokens("Votes go to _ideas_json_.", words);
  assert.deepEqual(
    joined.map((token) => token.at),
    [0, 350, 520, 650],
  );
  assert.deepEqual(timeTokens("No words", []), [
    { text: "No", at: 0 },
    { text: "words", at: 0 },
  ]);
});

test("says how many words have been spoken at a moment", () => {
  const tokens = timeTokens("Votes go to ideas json.", words);
  assert.equal(spokenCount(tokens, -1), 0);
  assert.equal(spokenCount(tokens, 0), 1);
  assert.equal(spokenCount(tokens, 649), 3);
  assert.equal(spokenCount(tokens, 5000), 5);
  assert.equal(wordsSpoken("Votes go to ideas json.", words, 400), 2);
});

const presentation: Presentation = {
  points: [{ title: "Only", relatesTo: [], beats: [say("Votes go to ideas json. Then they show.")], visual: { kind: "none", source: "", caption: "" } }],
};
const clipWords = [...words, { text: "Then", startMs: 1600, endMs: 1800 }, { text: "they", startMs: 1850, endMs: 2000 }, { text: "show.", startMs: 2050, endMs: 2400 }];

test("a spoken beat is shown sentence by sentence and word by word at the times of its recording", () => {
  const timeline = buildTimeline(presentation, [], [], [{ pointIndex: 0, beatIndex: 0, file: `${"a".repeat(64)}.wav`, durationMs: 2500, words: clipWords }]);
  const show = showOf({ presentation, timeline, snapshots: [], failures: [] });
  assert.deepEqual(
    show.cues.map((cue) => [cue.text, cue.start, cue.end]),
    [
      ["Votes go to ideas json.", 0, 1600],
      ["Then they show.", 1600, 2500],
    ],
  );
  const early = frameAt(show, 0);
  assert.equal(early.caption, "Votes go to ideas json.");
  assert.equal(early.spokenWords, 1);
  assert.equal(frameAt(show, 700).spokenWords, 4);
  const second = frameAt(show, 1900);
  assert.equal(second.caption, "Then they show.");
  assert.equal(second.spokenWords, 2);
  assert.equal(frameAt(show, 2700).spokenWords, 3, "in the pad after the recording the whole sentence is shown");
});

test("a beat without word times keeps the sentence timing by share, and shows whole sentences", () => {
  const timeline = buildTimeline(presentation, [], [], [{ pointIndex: 0, beatIndex: 0, file: `${"a".repeat(64)}.wav`, durationMs: 2500 }]);
  const show = showOf({ presentation, timeline, snapshots: [], failures: [] });
  assert.equal(show.cues.length, 2);
  assert.equal(show.cues[0]?.words, undefined);
  assert.equal(frameAt(show, 100).spokenWords, null);
  assert.deepEqual(wordCues("某某，某某。", 0, 1000, [{ text: "某某，某某。", startMs: 0, endMs: 900 }]).length, 1);
});
