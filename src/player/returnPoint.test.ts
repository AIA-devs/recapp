import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameClock } from "./clock.js";
import { PlayerController } from "./controller.js";
import { ReturnPoint } from "./returnPoint.js";
import { sampleShow, TestFrames } from "./testing.js";

const { timeline } = sampleShow();

function setup(initial: number | null = null) {
  const frames = new TestFrames();
  const player = new PlayerController(timeline, new FrameClock(frames));
  const point = new ReturnPoint(player, initial);
  return { frames, player, point };
}

test("leaving the show pauses it and keeps the moment it was left at", () => {
  const { frames, player, point } = setup();
  player.play();
  frames.advance(800);
  point.leave(800);
  assert.equal(player.getState().status, "paused");
  assert.equal(point.get(), 800);
});

test("leaving again keeps the first moment", () => {
  const { point } = setup();
  point.leave(800);
  point.leave(1500);
  assert.equal(point.get(), 800);
});

test("seeking for the viewer, as a moment link or the copy does, keeps the moment", () => {
  const { player, point } = setup();
  point.leave(800);
  point.seek(2500);
  assert.equal(player.getState().time, 2500);
  assert.equal(point.get(), 800);
});

test("going back plays the show from the moment and forgets it", () => {
  const { frames, player, point } = setup();
  point.leave(800);
  point.seek(2500);
  point.back();
  assert.equal(point.get(), null);
  frames.advance(100);
  assert.equal(player.getState().status, "playing");
  assert.equal(player.getState().time, 900);
});

test("playing the show by any other means forgets the moment", () => {
  const { player, point } = setup();
  point.leave(800);
  player.play();
  assert.equal(point.get(), null);
});

test("the viewer's own seek forgets the moment, so the next question keeps a new one", () => {
  const { player, point } = setup();
  point.leave(800);
  player.seek(4000);
  assert.equal(point.get(), null);
  point.leave(4000);
  assert.equal(point.get(), 4000);
});

test("starts from a moment kept earlier, tells its listeners, and stops listening once destroyed", () => {
  const { player, point } = setup(1200);
  assert.equal(point.get(), 1200);
  const seen: (number | null)[] = [];
  point.subscribe(() => seen.push(point.get()));
  point.forget();
  point.leave(300);
  assert.deepEqual(seen, [null, 300]);
  point.destroy();
  player.play();
  assert.equal(point.get(), 300);
  point.back();
  assert.equal(point.get(), null);
});

test("going back with no moment kept does nothing", () => {
  const { player, point } = setup();
  point.back();
  assert.equal(player.getState().status, "paused");
  assert.equal(player.getState().time, 0);
});

test("going back plays from where the return point is told to resume, and keeps the true moment until then", () => {
  const frames = new TestFrames();
  const player = new PlayerController(timeline, new FrameClock(frames));
  const point = new ReturnPoint(player, null, (time) => time - 700);
  point.leave(2500);
  assert.equal(point.get(), 2500);
  point.back();
  assert.deepEqual(player.getState(), { time: 1800, status: "playing" });
  assert.equal(point.get(), null);
});

test("going back exactly plays from the moment itself, when nothing happened in between", () => {
  const frames = new TestFrames();
  const player = new PlayerController(timeline, new FrameClock(frames));
  const point = new ReturnPoint(player, null, (time) => time - 700);
  point.leave(2500);
  point.back(true);
  assert.deepEqual(player.getState(), { time: 2500, status: "playing" });
  assert.equal(point.get(), null);
});

test("with a bridge set, going back hands it the moment to resume at instead of playing, except when the exact moment is asked for", () => {
  const { player } = setup();
  const bridged: number[] = [];
  const point = new ReturnPoint(player, null, (time) => Math.floor(time / 1000) * 1000);
  point.setBridge((target) => bridged.push(target));
  player.seek(2600);
  point.leave(2600);
  point.back();
  assert.deepEqual(bridged, [2000]);
  assert.equal(point.get(), null);
  assert.notEqual(player.getState().status, "playing");
  point.leave(2600);
  point.back(true);
  assert.deepEqual(bridged, [2000]);
  assert.equal(player.getState().status, "playing");
  assert.equal(Math.round(player.getState().time), 2600);
  player.pause();
  point.setBridge(null);
  point.leave(player.getState().time);
  point.back();
  assert.equal(player.getState().status, "playing");
});

test("pressing play after the page was used goes through the bridge, and a plain play does not", () => {
  const { player } = setup();
  const bridged: number[] = [];
  let used = false;
  const point = new ReturnPoint(player, null, (time) => Math.floor(time / 1000) * 1000);
  point.setBridge(
    (target) => bridged.push(target),
    () => used,
  );
  player.seek(2600);
  point.leave(2600);
  player.play();
  assert.deepEqual(bridged, []);
  assert.equal(player.getState().status, "playing");
  assert.equal(point.get(), null);

  player.pause();
  player.seek(2600);
  point.leave(2600);
  used = true;
  player.play();
  assert.deepEqual(bridged, [2000]);
  assert.notEqual(player.getState().status, "playing");
  assert.equal(point.get(), null);

  player.play();
  assert.deepEqual(bridged, [2000]);
  assert.equal(player.getState().status, "playing");
});
