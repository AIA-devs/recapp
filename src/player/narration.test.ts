import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { audible, audioStep, clipAt, clipsOf, DRIFT_MS, learnedLead, MAX_LEAD_MS, nudgedTo, recordingFiles, SETTLE_MS } from "./narration.js";
import { say } from "./testing.js";

const none = { kind: "none", source: "", caption: "" } as const;
const presentation: Presentation = {
  points: [
    { title: "One", relatesTo: [], beats: [say("First."), { kind: "do", text: "Open", action: "goto", find: "", role: "", query: "", value: "/" }, say("Second.")], visual: none },
    { title: "Two", relatesTo: [], beats: [say("Third."), say("Again.")], visual: none },
  ],
};
const file = (letter: string) => `${letter.repeat(64)}.wav`;
const timeline = buildTimeline(presentation, [], [], [
  { pointIndex: 0, beatIndex: 0, file: file("a"), durationMs: 1000 },
  { pointIndex: 0, beatIndex: 2, file: file("b"), durationMs: 2000 },
  { pointIndex: 1, beatIndex: 0, file: file("c"), durationMs: 1500 },
  { pointIndex: 1, beatIndex: 1, file: file("a"), durationMs: 1000 },
]);
const clips = clipsOf(timeline);

test("lists the recordings in the order they are heard, each file once for loading", () => {
  assert.deepEqual(
    clips.map((clip) => [clip.segmentIndex, clip.file, clip.start, clip.durationMs]),
    [
      [0, file("a"), 0, 1000],
      [2, file("b"), 1250 + 1200, 2000],
      [3, file("c"), timeline.segments[3]?.start, 1500],
      [4, file("a"), timeline.segments[4]?.start, 1000],
    ],
  );
  assert.deepEqual(recordingFiles(timeline), [file("a"), file("b"), file("c")]);
  assert.deepEqual(clipsOf(buildTimeline(presentation, [], [])), []);
});

test("finds what is being said at a moment, and silence between recordings", () => {
  assert.deepEqual(clipAt(clips, 0), { clip: clips[0], offset: 0 });
  assert.equal(clipAt(clips, 999)?.offset, 999);
  assert.equal(clipAt(clips, 1000), null, "the pad after a recording is silent");
  assert.equal(clipAt(clips, 1300), null, "an action is silent");
  const third = clips[2];
  assert.ok(third);
  assert.equal(clipAt(clips, third.start - 100), null, "the pause between points is silent");
  assert.deepEqual(clipAt(clips, third.start + 700), { clip: third, offset: 700 });
  assert.equal(clipAt(clips, -5), null);
  assert.equal(clipAt([], 100), null);
});

test("starts the recording at the right offset when the show plays into it or is played from inside it", () => {
  const silent = { file: null, position: 0, playing: false };
  assert.deepEqual(audioStep(clips, { time: 400, audible: true }, silent), { kind: "start", file: file("a"), at: 400, start: 0 });
  const second = clips[1];
  assert.ok(second);
  assert.deepEqual(audioStep(clips, { time: second.start + 10, audible: true }, { file: file("a"), position: 1000, playing: true }), { kind: "start", file: file("b"), at: 10, start: second.start });
  assert.deepEqual(audioStep(clips, { time: 1100, audible: true }, silent), { kind: "none" });
});

test("stops on pause, between recordings and when sound is not allowed", () => {
  const heard = { file: file("a"), position: 400, playing: true };
  assert.deepEqual(audioStep(clips, { time: 400, audible: false }, heard), { kind: "stop" });
  assert.deepEqual(audioStep(clips, { time: 1100, audible: true }, heard), { kind: "stop" });
  assert.deepEqual(audioStep(clips, { time: 400, audible: false }, { ...heard, playing: false }), { kind: "none" });
});

test("corrects the recording when it is more than 150 ms away from the clock, once it has settled", () => {
  const heard = (position: number) => ({ file: file("a"), position, playing: true });
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, heard(500 - DRIFT_MS)), { kind: "none" });
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, heard(500 + DRIFT_MS + 1)), { kind: "correct", at: 500 });
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, heard(200)), { kind: "correct", at: 500 });
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, heard(200), SETTLE_MS - 1), { kind: "none" }, "a recording just started or moved is given time to settle");
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, { file: file("b"), position: 500, playing: true }, 0), { kind: "start", file: file("a"), at: 500, start: 0 });
});

test("the narration is heard only while the show plays on the snapshots and nothing blocks it", () => {
  assert.equal(audible({ playing: true, live: false, leftShow: false, blocked: false }), true);
  assert.equal(audible({ playing: false, live: false, leftShow: false, blocked: false }), false);
  assert.equal(audible({ playing: true, live: true, leftShow: false, blocked: false }), false);
  assert.equal(audible({ playing: true, live: false, leftShow: true, blocked: false }), false);
  assert.equal(audible({ playing: true, live: false, leftShow: false, blocked: true }), false);
});

test("a recording is started as far ahead as the browser takes to start it", () => {
  const silent = { file: null, position: 0, playing: false };
  const second = clips[1];
  assert.ok(second);
  assert.deepEqual(audioStep(clips, { time: second.start - 150, audible: true }, silent, Number.POSITIVE_INFINITY, 120), { kind: "none" });
  assert.deepEqual(audioStep(clips, { time: second.start - 100, audible: true }, silent, Number.POSITIVE_INFINITY, 120), { kind: "start", file: file("b"), at: 20, start: second.start });
  const early = { file: file("b"), position: 30, playing: true };
  assert.deepEqual(audioStep(clips, { time: second.start - 60, audible: true }, early, 50, 120), { kind: "none" }, "a recording started early is left to play into its beat");
  assert.deepEqual(audioStep(clips, { time: 400, audible: true }, silent, Number.POSITIVE_INFINITY, 120), { kind: "start", file: file("a"), at: 520, start: 0 });
  assert.deepEqual(audioStep(clips, { time: 500, audible: true }, { file: file("a"), position: 200, playing: true }, SETTLE_MS, 120), { kind: "correct", at: 620 });
  assert.deepEqual(audioStep(clips, { time: 990, audible: true }, { file: file("a"), position: 700, playing: true }, SETTLE_MS, 120), { kind: "correct", at: 1000 });
});

test("the lead follows how far behind the recording turned out to be", () => {
  assert.equal(learnedLead(80, 125), 180);
  assert.equal(learnedLead(180, -20), 164);
  assert.equal(learnedLead(20, -100), 0);
  assert.equal(learnedLead(300, 500), MAX_LEAD_MS);
});

test("a recording that ended a little before its beat is not started again, which would play its first word", () => {
  const second = clips[1];
  assert.ok(second);
  const ended = { file: file("b"), position: 0, playing: false, finished: { file: file("b"), start: second.start, position: 1940 } };
  assert.deepEqual(audioStep(clips, { time: second.start + 1960, audible: true }, ended), { kind: "none" });
  assert.deepEqual(audioStep(clips, { time: second.start + 1900, audible: true }, ended), { kind: "none" }, "the clock may run a little behind the sound");
  assert.deepEqual(audioStep(clips, { time: second.start + 500, audible: true }, ended), { kind: "start", file: file("b"), at: 500, start: second.start }, "sought back into it, it plays again");
  const last = clips[3];
  assert.ok(last);
  assert.deepEqual(audioStep(clips, { time: last.start + 980, audible: true }, { file: null, position: 0, playing: false, finished: { file: file("a"), start: 0, position: 960 } }), { kind: "start", file: file("a"), at: 980, start: last.start }, "the same file in another beat is another recording");
});

test("a nudge puts a late recording a little ahead and an early one on the clock, never behind it", () => {
  assert.equal(nudgedTo(1000, 120, 5000), 1060);
  assert.equal(nudgedTo(1000, -300, 5000), 1000);
  assert.equal(nudgedTo(11, -297, 5000), 11);
  assert.equal(nudgedTo(4990, 100, 5000), 5000);
});
