import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type BeatWait, type Presentation, type TimelineClip } from "../presentation.js";
import { secondsLeft, shouldStop, stillHandled, waitAt, waitSpots } from "./wait.js";
import { say } from "./testing.js";

const quiet = { kind: "none", source: "", caption: "" } as const;
const WAIT: BeatWait = { ms: 8000, hint: "Your turn", button: "Continue", ask: false, examples: [] };

function waiting(clips: TimelineClip[] = []) {
  const beats: Beat[] = [say("First."), { ...say("Click a ticket. I'll wait."), wait: WAIT }, say("Then on.")];
  const presentation: Presentation = { points: [{ title: "App", relatesTo: [], beats, visual: quiet }] };
  const timeline = buildTimeline(presentation, [], [], clips);
  return { timeline, points: presentation.points };
}

test("a beat that waits stops the show when its line has been said, and is let go at the end of the beat", () => {
  const show = waiting([{ pointIndex: 0, beatIndex: 1, file: "b.mp3", durationMs: 1500 }]);
  const segment = show.timeline.segments[1];
  assert.ok(segment);
  const [spot] = waitSpots(show);
  assert.ok(spot);
  assert.equal(spot.segmentIndex, 1);
  assert.equal(spot.pauseAt, segment.start + 1500);
  assert.equal(spot.resumeAt, segment.end);
  assert.deepEqual(spot.wait, WAIT);
  assert.equal(waitAt([spot], segment.start - 1), null);
  assert.equal(waitAt([spot], segment.start + 10), spot);
  assert.equal(waitAt([spot], segment.end), null);
});

test("without a recording the show stops just before the end of the beat", () => {
  const show = waiting();
  const segment = show.timeline.segments[1];
  const [spot] = waitSpots(show);
  assert.ok(segment && spot);
  assert.ok(spot.pauseAt < segment.end && spot.pauseAt > segment.start);
});

test("the show stops once per pass, and stops again after it was played from before the beat", () => {
  const show = waiting();
  const [spot] = waitSpots(show);
  assert.ok(spot);
  assert.equal(shouldStop(spot, spot.pauseAt - 1, true, null), false);
  assert.equal(shouldStop(spot, spot.pauseAt, false, null), false);
  assert.equal(shouldStop(spot, spot.pauseAt, true, null), true);
  assert.equal(shouldStop(spot, spot.pauseAt, true, spot.segmentIndex), false);
  assert.equal(shouldStop({ ...spot, wait: { ...spot.wait, ask: true } }, spot.pauseAt, true, spot.segmentIndex), true);
  assert.equal(stillHandled([spot], spot.segmentIndex, spot.start), spot.segmentIndex);
  assert.equal(stillHandled([spot], spot.segmentIndex, spot.start - 1), null);
  assert.equal(stillHandled([spot], spot.segmentIndex, spot.resumeAt), null);
});

test("the seconds left round up and never go below zero", () => {
  assert.equal(secondsLeft(null, 0), null);
  assert.equal(secondsLeft(8000, 0), 8);
  assert.equal(secondsLeft(8000, 7100), 1);
  assert.equal(secondsLeft(8000, 9000), 0);
});
