import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameClock } from "./clock.js";
import { PlayerController, type PlayerOptions } from "./controller.js";
import { ManualClock, sampleShow, say, TestFrames, timelineOf } from "./testing.js";

const { timeline } = sampleShow();
const [first, second, third] = timeline.points;
if (!first || !second || !third) throw new Error("The sample show needs three points");

function setup(options: PlayerOptions = {}, maxStepMs?: number) {
  const frames = new TestFrames();
  const clock = new FrameClock(frames, maxStepMs);
  const player = new PlayerController(timeline, clock, options);
  return { frames, clock, player };
}

test("opens paused at the start", () => {
  const { player } = setup();
  assert.deepEqual(player.getState(), { time: 0, status: "paused" });
});

test("opens at the moment it is given, kept inside the show", () => {
  assert.equal(setup({ time: 2500 }).player.getState().time, 2500);
  assert.deepEqual(setup({ time: timeline.duration + 100 }).player.getState(), { time: timeline.duration, status: "ended" });
});

test("cannot play until the snapshots are loaded", () => {
  const { player, frames } = setup({ loading: true });
  assert.equal(player.getState().status, "loading");
  player.play();
  frames.advance(500);
  assert.deepEqual(player.getState(), { time: 0, status: "loading" });
  player.setLoading(false);
  assert.equal(player.getState().status, "paused");
  player.play();
  frames.advance(480);
  assert.deepEqual(player.getState(), { time: 480, status: "playing" });
});

test("plays, pauses and toggles", () => {
  const { player, frames } = setup();
  player.toggle();
  frames.advance(320);
  assert.deepEqual(player.getState(), { time: 320, status: "playing" });
  player.toggle();
  frames.advance(320);
  assert.deepEqual(player.getState(), { time: 320, status: "paused" });
  player.pause();
  assert.equal(player.getState().status, "paused");
});

test("stops at the end of a point and waits there", () => {
  const { player, frames } = setup({ time: first.end - 400 });
  player.play();
  frames.advance(1000);
  assert.deepEqual(player.getState(), { time: first.end - 1, status: "waiting" });
  frames.advance(1000);
  assert.equal(player.getState().time, first.end - 1);
});

test("play goes on from the start of the next point when it waits", () => {
  const { player, frames } = setup({ time: first.end - 400 });
  player.play();
  frames.advance(1000);
  player.play();
  assert.deepEqual(player.getState(), { time: second.start, status: "playing" });
  frames.advance(160);
  assert.deepEqual(player.getState(), { time: second.start + 160, status: "playing" });
});

test("toggle, which Space and k use, also goes on when it waits", () => {
  const { player, frames } = setup({ time: first.end - 400 });
  player.toggle();
  frames.advance(1000);
  assert.equal(player.getState().status, "waiting");
  player.toggle();
  assert.deepEqual(player.getState(), { time: second.start, status: "playing" });
});

test("proceed goes on only when it waits", () => {
  const { player, frames } = setup({ time: 1000 });
  player.proceed();
  assert.deepEqual(player.getState(), { time: 1000, status: "paused" });
  player.seek(first.end - 300);
  player.play();
  frames.advance(400);
  player.proceed();
  assert.deepEqual(player.getState(), { time: second.start, status: "playing" });
});

test("an address that names the end of a point opens waiting there", () => {
  const { player } = setup({ time: second.end - 1 });
  assert.equal(player.getState().status, "waiting");
  player.play();
  assert.deepEqual(player.getState(), { time: third.start, status: "playing" });
});

test("ends at the end of the show and plays again from the start", () => {
  const { player, frames } = setup({ time: timeline.duration - 300 });
  player.play();
  frames.advance(1000);
  assert.deepEqual(player.getState(), { time: timeline.duration, status: "ended" });
  player.play();
  assert.deepEqual(player.getState(), { time: 0, status: "playing" });
});

test("a long jump of the clock still stops at the end of the point it was in", () => {
  const { player, frames } = setup({ time: first.start + 100 }, 1_000_000);
  player.play();
  frames.advance(100_000, 100_000);
  assert.deepEqual(player.getState(), { time: first.end - 1, status: "waiting" });
});

test("seeking while playing keeps playing and stops at the end of the new point", () => {
  const { player, frames } = setup();
  player.play();
  frames.advance(100);
  player.seek(second.end - 200);
  assert.equal(player.getState().status, "playing");
  frames.advance(400);
  assert.deepEqual(player.getState(), { time: second.end - 1, status: "waiting" });
});

test("seeking while waiting leaves it paused at the new moment", () => {
  const { player, frames } = setup({ time: first.end - 100 });
  player.play();
  frames.advance(200);
  player.seek(500);
  assert.deepEqual(player.getState(), { time: 500, status: "paused" });
});

test("steps between beats without starting or stopping", () => {
  const { player, frames } = setup();
  player.nextBeat();
  const firstBeatEnd = timeline.segments[0]?.end;
  assert.deepEqual(player.getState(), { time: firstBeatEnd, status: "paused" });
  player.play();
  frames.advance(32);
  player.previousBeat();
  assert.deepEqual(player.getState(), { time: 0, status: "playing" });
  player.seek(timeline.duration);
  player.nextBeat();
  assert.equal(player.getState().time, timeline.duration);
});

test("the next point plays from its start, the previous point keeps the state", () => {
  const { player } = setup();
  player.nextPoint();
  assert.deepEqual(player.getState(), { time: second.start, status: "playing" });
  player.pause();
  player.previousPoint();
  assert.deepEqual(player.getState(), { time: first.start, status: "paused" });
  player.seek(third.start + 10);
  player.nextPoint();
  assert.deepEqual(player.getState(), { time: third.start + 10, status: "paused" });
});

test("a chapter plays from its start", () => {
  const { player } = setup();
  player.playPoint(2);
  assert.deepEqual(player.getState(), { time: third.start, status: "playing" });
  player.playPoint(7);
  assert.deepEqual(player.getState(), { time: third.start, status: "playing" });
});

test("loading again stops the show", () => {
  const { player, frames } = setup();
  player.play();
  frames.advance(64);
  player.setLoading(true);
  frames.advance(64);
  assert.deepEqual(player.getState(), { time: 64, status: "loading" });
});

test("tells subscribers about changes only", () => {
  const { player, frames } = setup();
  let calls = 0;
  const stop = player.subscribe(() => calls++);
  player.pause();
  assert.equal(calls, 0);
  player.play();
  assert.equal(calls, 1);
  frames.advance(48);
  assert.equal(calls, 4);
  stop();
  frames.advance(48);
  assert.equal(calls, 4);
});

test("stops for good when destroyed", () => {
  const { player, frames } = setup();
  player.play();
  frames.advance(32);
  player.destroy();
  frames.advance(320);
  assert.equal(frames.waiting, 0);
  assert.equal(player.getState().time, 32);
});

test("follows the clock when it stops by itself", () => {
  const clock = new ManualClock();
  const player = new PlayerController(timeline, clock);
  let calls = 0;
  player.subscribe(() => calls++);
  player.play();
  clock.runOn(300);
  assert.deepEqual(player.getState(), { time: 300, status: "playing" });
  clock.stopByItself();
  assert.deepEqual(player.getState(), { time: 300, status: "paused" });
  assert.ok(calls >= 3);
  player.play();
  assert.equal(player.getState().status, "playing");
});

test("stays paused when the clock refuses to play", () => {
  const clock = new ManualClock();
  clock.refuse = true;
  const player = new PlayerController(timeline, clock);
  player.play();
  assert.deepEqual(player.getState(), { time: 0, status: "paused" });
  player.toggle();
  assert.equal(player.getState().status, "paused");
});

test("a clock that ran on without ticks is stopped at the end of its point on the next tick", () => {
  const clock = new ManualClock();
  const player = new PlayerController(timeline, clock, { time: first.end - 500 });
  player.play();
  clock.runOn(5000, false);
  clock.runOn(16);
  assert.deepEqual(player.getState(), { time: first.end - 1, status: "waiting" });
});

test("a show with one point plays to its end and never waits", () => {
  const single = timelineOf([{ title: "Only", relatesTo: [], beats: [say("One."), say("Two.")], visual: { kind: "none", source: "", caption: "" } }]);
  const frames = new TestFrames();
  const player = new PlayerController(single, new FrameClock(frames));
  player.play();
  frames.advance(single.duration + 500);
  assert.deepEqual(player.getState(), { time: single.duration, status: "ended" });
  player.nextPoint();
  assert.equal(player.getState().status, "ended");
});

const quietVisual = { kind: "none", source: "", caption: "" } as const;

test("an empty last point does not make the show loop", () => {
  const gapped = timelineOf([
    { title: "Real", relatesTo: [], beats: [say("Something to say.")], visual: quietVisual },
    { title: "Empty", relatesTo: [], beats: [], visual: quietVisual },
  ]);
  const frames = new TestFrames();
  const player = new PlayerController(gapped, new FrameClock(frames));
  player.play();
  frames.advance(gapped.duration + 500);
  assert.deepEqual(player.getState(), { time: gapped.duration, status: "ended" });
  player.play();
  assert.deepEqual(player.getState(), { time: 0, status: "playing" });
});

test("an empty point in the middle is skipped by continue, next point and its chapter", () => {
  const gapped = timelineOf([
    { title: "First", relatesTo: [], beats: [say("First thing.")], visual: quietVisual },
    { title: "Empty", relatesTo: [], beats: [], visual: quietVisual },
    { title: "Third", relatesTo: [], beats: [say("Third thing.")], visual: quietVisual },
  ]);
  const [one, , three] = gapped.points;
  assert.ok(one && three);
  const frames = new TestFrames();
  const player = new PlayerController(gapped, new FrameClock(frames), { time: one.end - 100 });
  player.play();
  frames.advance(400);
  assert.deepEqual(player.getState(), { time: one.end - 1, status: "waiting" });
  player.play();
  assert.deepEqual(player.getState(), { time: three.start, status: "playing" });
  frames.advance(three.end - three.start + 500);
  assert.deepEqual(player.getState(), { time: gapped.duration, status: "ended" });
  player.seek(0);
  player.nextPoint();
  assert.equal(player.getState().time, three.start);
  player.pause();
  player.seek(500);
  player.playPoint(1);
  assert.deepEqual(player.getState(), { time: 500, status: "paused" });
  player.seek(three.start + 100);
  player.previousPoint();
  assert.equal(player.getState().time, one.start);
});
