import assert from "node:assert/strict";
import { test } from "node:test";
import { briefText, clock, momentText, outline, parseClock, questionPrompt } from "./context.js";
import { sampleRecap } from "./fixtures.js";
import type { LiveStatus } from "./live.js";
import type { Moment } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };

test("writes and reads moments as m:ss", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(63_500), "1:03");
  assert.equal(clock(63_500, "up"), "1:04");
  assert.equal(clock(600_000), "10:00");
  assert.equal(parseClock("1:03"), 63_000);
  assert.equal(parseClock(" 0:07 "), 7000);
  assert.equal(parseClock("1:75"), null);
  assert.equal(parseClock("63"), null);
  assert.equal(parseClock("1:3"), null);
});

test("outlines the show with the time every point and beat starts, rounded into the beat", () => {
  const recap = sampleRecap();
  assert.ok(recap.presentation && recap.timeline);
  assert.equal(
    outline(recap.presentation, recap.timeline, [{ pointIndex: 0, beatIndex: 0, message: "no page" }], at),
    [
      "0:00 Point 1. Where things stand",
      "  0:00 do, could not be shown: Open the idea board",
      "  0:02 say: Voting works, and every idea starts at zero.",
      "0:05 Point 2. Taking a vote back",
      "  0:05 say: Clicking again takes the vote back.",
      "  0:07 do: Take the vote back   <- asked here",
      "  0:09 say: The vote is returned.",
      "0:10 End of the show",
    ].join("\n"),
  );
  for (const segment of recap.timeline.segments) {
    const shown = parseClock(clock(segment.start, "up")) ?? -1;
    assert.ok(shown >= segment.start && shown < segment.end, `${shown} is inside ${segment.start}-${segment.end}`);
  }
});

test("says what the brief said", () => {
  const text = briefText(sampleRecap().brief);
  assert.match(text, /^Title: Voting on the idea board$/m);
  assert.match(text, /^- Add voting \[done\] Visitors vote\. Checked: Checked with curl\.$/m);
  assert.match(text, /^- Visitors are told apart by a cookie Because: There is no sign-in$/m);
  assert.match(text, /^- Nobody opened the page in a browser$/m);
  assert.equal(briefText(null), "There is no brief.");
});

test("describes the moment, the page and the live session", () => {
  const recap = sampleRecap();
  const unavailable = momentText(recap, at, null);
  assert.match(unavailable, /They asked at 0:07 of the show, in point 2 of 2, "Taking a vote back", during this action: "Take the vote back"\./);
  assert.match(unavailable, /The screen showed the product at http:\/\/localhost:4870\/ \(snapshot 1\)\./);
  assert.match(unavailable, /The live page is not available right now, so the page tools will not work\. Do not mention it unless/);
  const touched: LiveStatus = { state: "ready", snapshotId: 1, offScript: true, url: "http://localhost:4870/?sort=new", error: null };
  const live = momentText(recap, { ...at, url: null, snapshotId: null }, touched);
  assert.match(live, /The screen showed no page of the product at that moment\./);
  assert.match(live, /used the live page themselves\. It is now at http:\/\/localhost:4870\/\?sort=new\./);
  assert.doesNotMatch(live, /not available/);
});

test("gives the copy the question, the rules, the outline and the brief", () => {
  const prompt = questionPrompt(sampleRecap(), "Why only one vote per idea?", at, null);
  assert.match(prompt, /<question>\nWhy only one vote per idea\?\n<\/question>/);
  assert.match(prompt, /Answer in the language the question is written in/);
  assert.match(prompt, /read aloud/);
  assert.match(prompt, /written as m:ss/);
  assert.match(prompt, /point_at_moment/);
  assert.match(prompt, /look_at_page/);
  assert.match(prompt, /act_on_page/);
  assert.match(prompt, /not about this work.*one short sentence, and say nothing else/);
  assert.match(prompt, /You cannot change the project/);
  assert.match(prompt, / {2}0:07 do: Take the vote back {3}<- asked here/);
  assert.match(prompt, /Decided without asking them:/);
});
