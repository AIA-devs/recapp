import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameClock } from "./clock.js";
import { PlayerController } from "./controller.js";
import { actionForKey, runAction, SEEK_STEP_MS, togglesOnSpace, typedInto, type KeyPress } from "./keys.js";
import { sampleShow, TestFrames } from "./testing.js";

function press(key: string, extra: Partial<KeyPress> = {}): KeyPress {
  return { key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...extra };
}

test("Space and k play and pause", () => {
  assert.equal(actionForKey(press(" "), "page"), "toggle");
  assert.equal(actionForKey(press("k"), "page"), "toggle");
  assert.equal(actionForKey(press("K", { shiftKey: true }), "page"), "toggle");
});

test("Enter on a focused control is left to the control, Space still plays and pauses", () => {
  assert.equal(actionForKey(press(" "), "control"), "toggle");
  assert.equal(actionForKey(press("Enter"), "control"), null);
  assert.equal(actionForKey(press("k"), "control"), "toggle");
  assert.equal(actionForKey(press("ArrowRight"), "control"), "seekForward");
});

test("Enter plays, and there is nothing to continue at the end of a point", () => {
  assert.equal(actionForKey(press("Enter"), "page"), "play");
});

test("arrows seek five seconds, Shift with them steps between points, comma and period between beats", () => {
  assert.equal(actionForKey(press("ArrowRight"), "page"), "seekForward");
  assert.equal(actionForKey(press("ArrowLeft"), "page"), "seekBack");
  assert.equal(actionForKey(press("ArrowRight", { shiftKey: true }), "page"), "nextPoint");
  assert.equal(actionForKey(press("ArrowLeft", { shiftKey: true }), "page"), "previousPoint");
  assert.equal(actionForKey(press("."), "page"), "nextBeat");
  assert.equal(actionForKey(press(","), "page"), "previousBeat");
});

test("a held arrow repeats, other held keys do not", () => {
  assert.equal(actionForKey(press("ArrowRight", { repeat: true }), "page"), "seekForward");
  assert.equal(actionForKey(press("ArrowLeft", { repeat: true }), "page"), "seekBack");
  assert.equal(actionForKey(press("ArrowRight", { repeat: true, shiftKey: true }), "page"), null);
  assert.equal(actionForKey(press("."), "page"), "nextBeat");
  assert.equal(actionForKey(press(".", { repeat: true }), "page"), null);
});

test("arrow seeks move five seconds, clamp, and keep playing or paused", () => {
  const { timeline } = sampleShow();
  const mid = Math.floor(timeline.duration / 2);
  const player = new PlayerController(timeline, new FrameClock(new TestFrames()), { time: mid });
  runAction(player, "seekForward");
  assert.equal(player.getState().time, Math.min(timeline.duration, mid + SEEK_STEP_MS));
  runAction(player, "seekBack");
  assert.equal(player.getState().time, mid);
  assert.equal(player.getState().status, "paused");
  runAction(player, "seekBack");
  runAction(player, "seekBack");
  runAction(player, "seekBack");
  runAction(player, "seekBack");
  assert.equal(player.getState().time, 0);
  player.seek(timeline.duration - 1000);
  runAction(player, "seekForward");
  assert.equal(player.getState().time, timeline.duration);
  const playing = new PlayerController(timeline, new FrameClock(new TestFrames()), { time: mid });
  playing.play();
  runAction(playing, "seekBack");
  assert.equal(playing.getState().status, "playing");
  assert.equal(playing.getState().time, Math.max(0, mid - SEEK_STEP_MS));
});

test("arrows do nothing while typing or with a modifier", () => {
  assert.equal(actionForKey(press("ArrowRight"), "text"), null);
  assert.equal(actionForKey(press("ArrowLeft"), "text"), null);
  for (const modifier of ["ctrlKey", "altKey", "metaKey"] as const) {
    assert.equal(actionForKey(press("ArrowRight", { [modifier]: true }), "page"), null);
    assert.equal(actionForKey(press("ArrowLeft", { [modifier]: true }), "page"), null);
  }
});

test("typing, held keys, shortcuts with modifiers and other keys do nothing", () => {
  assert.equal(actionForKey(press(" "), "text"), null);
  assert.equal(actionForKey(press("ArrowLeft"), "text"), null);
  assert.equal(actionForKey(press(" ", { repeat: true }), "page"), null);
  assert.equal(actionForKey(press("ArrowLeft", { metaKey: true }), "page"), null);
  assert.equal(actionForKey(press("k", { ctrlKey: true }), "page"), null);
  assert.equal(actionForKey(press("ArrowRight", { altKey: true }), "page"), null);
  assert.equal(actionForKey(press("j"), "page"), null);
  assert.equal(actionForKey(press("Escape"), "page"), null);
});

test("Space plays and pauses everywhere but in a field that takes typing", () => {
  assert.equal(togglesOnSpace(press(" "), false), true);
  assert.equal(togglesOnSpace(press(" ", { repeat: true }), false), true);
  assert.equal(togglesOnSpace(press(" "), true), false);
  assert.equal(togglesOnSpace(press(" ", { ctrlKey: true }), false), false);
  assert.equal(togglesOnSpace(press(" ", { metaKey: true }), false), false);
  assert.equal(togglesOnSpace(press("k"), false), false);
  assert.equal(typedInto("input", null, false), true);
  assert.equal(typedInto("INPUT", "email", false), true);
  assert.equal(typedInto("TEXTAREA", null, false), true);
  assert.equal(typedInto("SELECT", null, false), true);
  assert.equal(typedInto("DIV", null, true), true);
  assert.equal(typedInto("INPUT", "range", false), false);
  assert.equal(typedInto("INPUT", "checkbox", false), false);
  assert.equal(typedInto("BUTTON", null, false), false);
  assert.equal(typedInto("DIV", null, false), false);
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
  assert.deepEqual(player.getState(), { time: second.start, status: "paused" });
  runAction(player, "toggle");
  assert.equal(player.getState().status, "playing");
  runAction(player, "toggle");
  assert.equal(player.getState().status, "paused");
  runAction(player, "previousPoint");
  assert.equal(player.getState().time, 0);
  runAction(player, "play");
  assert.equal(player.getState().status, "playing");
});
