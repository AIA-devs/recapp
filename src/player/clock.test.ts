import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameClock } from "./clock.js";
import { TestFrames } from "./testing.js";

test("does not move until played, then moves with the frames", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  frames.advance(500);
  assert.equal(clock.now(), 0);
  clock.play();
  frames.advance(480);
  assert.equal(clock.now(), 480);
});

test("stops moving when paused and keeps the time", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  clock.play();
  frames.advance(320);
  clock.pause();
  frames.advance(1000);
  assert.equal(clock.now(), 320);
  assert.equal(frames.waiting, 0);
});

test("seeks while paused and while playing", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  clock.seek(5000);
  assert.equal(clock.now(), 5000);
  clock.play();
  frames.advance(160);
  clock.seek(100);
  frames.advance(160);
  assert.equal(clock.now(), 260);
});

test("tells every listener the time on each frame, until it unsubscribes", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  const seen: number[] = [];
  const stop = clock.tick((time) => seen.push(time));
  clock.play();
  frames.advance(48);
  assert.deepEqual(seen, [16, 32, 48]);
  stop();
  frames.advance(48);
  assert.equal(seen.length, 3);
});

test("does not count the time the page spent without frames", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames, 250);
  clock.play();
  frames.advance(16);
  frames.idle(60_000);
  frames.advance(16);
  assert.equal(clock.now(), 16 + 250);
});

test("playing twice asks for one frame at a time", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  clock.play();
  clock.play();
  assert.equal(frames.waiting, 1);
  frames.advance(100);
  assert.equal(clock.now(), 100);
});

test("a listener that pauses the clock stops further frames", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  clock.tick((time) => {
    if (time >= 64) clock.pause();
  });
  clock.play();
  frames.advance(500);
  assert.equal(clock.now(), 64);
  assert.equal(frames.waiting, 0);
});

test("reports whether it runs and tells listeners when it stops", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  let stops = 0;
  const stop = clock.stopped(() => stops++);
  assert.equal(clock.playing(), false);
  clock.pause();
  assert.equal(stops, 0);
  clock.play();
  assert.equal(clock.playing(), true);
  clock.pause();
  assert.equal(clock.playing(), false);
  assert.equal(stops, 1);
  stop();
  clock.play();
  clock.pause();
  assert.equal(stops, 1);
});

test("takes its time from a leader while it has one, and tells it when it stops", () => {
  const frames = new TestFrames();
  const clock = new FrameClock(frames);
  const asked: [number, number][] = [];
  let stops = 0;
  clock.follow({
    next: (time, step) => {
      asked.push([time, step]);
      return time + step * 2;
    },
    stop: () => stops++,
  });
  clock.play();
  frames.advance(32);
  assert.deepEqual(asked, [
    [0, 16],
    [32, 16],
  ]);
  assert.equal(clock.now(), 64);
  frames.advance(1000, 1000);
  assert.equal(asked.at(-1)?.[1], 250, "a leader is given the same limited step");
  clock.pause();
  assert.equal(stops, 1);
  clock.follow(null);
  clock.play();
  const before = clock.now();
  frames.advance(16);
  assert.equal(clock.now(), before + 16);
});
