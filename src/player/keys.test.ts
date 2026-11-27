import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameClock } from "./clock.js";
import { PlayerController } from "./controller.js";
import { actionForKey, runAction, type KeyPress } from "./keys.js";
import { sampleShow, TestFrames } from "./testing.js";

function press(key: string, extra: Partial<KeyPress> = {}): KeyPress {
  return { key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...extra };
}

test("Space and k play and pause", () => {
  assert.equal(actionForKey(press(" "), "page", "paused"), "toggle");
  assert.equal(actionForKey(press(" "), "page", "playing"), "toggle");
  assert.equal(actionForKey(press("k"), "page", "paused"), "toggle");
  assert.equal(actionForKey(press("K", { shiftKey: true }), "page", "playing"), "toggle");
});

test("Space and Enter on a focused control are left to the control", () => {
  assert.equal(actionForKey(press(" "), "control", "paused"), null);
  assert.equal(actionForKey(press("Enter"), "control", "waiting"), null);
  assert.equal(actionForKey(press("k"), "control", "paused"), "toggle");
  assert.equal(actionForKey(press("ArrowRight"), "control", "paused"), "nextBeat");
});

test("Enter continues at the end of a point and plays otherwise", () => {
  assert.equal(actionForKey(press("Enter"), "page", "waiting"), "proceed");
  assert.equal(actionForKey(press("Enter"), "page", "paused"), "play");
});

test("arrows step between beats, and between points with Shift or at the end of a point", () => {
  assert.equal(actionForKey(press("ArrowRight"), "page", "paused"), "nextBeat");
  assert.equal(actionForKey(press("ArrowLeft"), "page", "paused"), "previousBeat");
  assert.equal(actionForKey(press("ArrowRight", { shiftKey: true }), "page", "playing"), "nextPoint");
  assert.equal(actionForKey(press("ArrowLeft", { shiftKey: true }), "page", "playing"), "previousPoint");
  assert.equal(actionForKey(press("ArrowRight"), "page", "waiting"), "nextPoint");
  assert.equal(actionForKey(press("ArrowLeft"), "page", "waiting"), "previousBeat");
});

test("typing, held keys, shortcuts with modifiers and other keys do nothing", () => {
  assert.equal(actionForKey(press(" "), "text", "paused"), null);
  assert.equal(actionForKey(press("ArrowLeft"), "text", "paused"), null);
  assert.equal(actionForKey(press(" ", { repeat: true }), "page", "paused"), null);
  assert.equal(actionForKey(press("ArrowRight", { repeat: true }), "page", "paused"), null);
  assert.equal(actionForKey(press("ArrowLeft", { metaKey: true }), "page", "paused"), null);
  assert.equal(actionForKey(press("k", { ctrlKey: true }), "page", "paused"), null);
  assert.equal(actionForKey(press("ArrowRight", { altKey: true }), "page", "paused"), null);
  assert.equal(actionForKey(press("j"), "page", "paused"), null);
  assert.equal(actionForKey(press("Escape"), "page", "playing"), null);
});

test("each action drives the player", () => {
  const { timeline } = sampleShow();
  const second = timeline.points[1];
  assert.ok(second);
  const player = new PlayerController(timeline, new FrameClock(new TestFrames()));
  runAction(player, "nextBeat");
  assert.equal(player.getState().time, timeline.segments[1]?.start);
  runAction(player, "previousBeat");
  assert.equal(player.getState().time, 0);
  runAction(player, "nextPoint");
  assert.deepEqual(player.getState(), { time: second.start, status: "playing" });
  runAction(player, "toggle");
  assert.equal(player.getState().status, "paused");
  runAction(player, "previousPoint");
  assert.equal(player.getState().time, 0);
  runAction(player, "play");
  assert.equal(player.getState().status, "playing");
  runAction(player, "proceed");
  assert.equal(player.getState().status, "playing");
});
