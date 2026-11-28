import assert from "node:assert/strict";
import { test } from "node:test";
import { DETECTOR } from "./detector.js";
import { Listener, type ListenerEvent } from "./listener.js";

const RATE = 16_000;
const BLOCK = 320;

function setup() {
  const events: ListenerEvent[] = [];
  const listener = new Listener(RATE, (event) => {
    if (event.type !== "level") events.push(event);
  });
  const feed = (level: number, ms: number, raised = false) => {
    for (let passed = 0; passed < ms; passed += 20) listener.feed(new Float32Array(BLOCK).fill(level), raised);
  };
  return { events, listener, feed };
}

test("the recording begins before the first sound that counted and ends shortly after the last", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.001, DETECTOR.settleMs + 100);
  feed(0.2, 1000);
  feed(0.001, 1200);
  assert.deepEqual(events.map((event) => event.type), ["maybe", "start", "end"]);
  const end = events[2];
  assert.ok(end?.type === "end");
  const ms = (end.samples.length / RATE) * 1000;
  assert.equal(ms, DETECTOR.preRollMs + 1000 + DETECTOR.trailMs);
  const quietBefore = end.samples.findIndex((sample) => sample > 0.1);
  assert.ok((quietBefore / RATE) * 1000 >= 300, `only ${(quietBefore / RATE) * 1000} ms before the first sound`);
  assert.equal(end.held, false);
});

test("nothing is recorded while the microphone is closed", () => {
  const { events, feed } = setup();
  feed(0.3, 3000);
  assert.deepEqual(events, []);
});

test("held, it records from the press to the release whatever the level", () => {
  const { events, listener, feed } = setup();
  listener.hold();
  feed(0.001, 200);
  feed(0.2, 600);
  listener.release();
  assert.deepEqual(events.map((event) => event.type), ["start", "end"]);
  const end = events[1];
  assert.ok(end?.type === "end");
  assert.equal(end.held, true);
  assert.equal((end.samples.length / RATE) * 1000, 800);
});

test("a press that was too short is dropped", () => {
  const { events, listener, feed } = setup();
  listener.hold();
  feed(0.2, 100);
  listener.release();
  assert.deepEqual(events.map((event) => event.type), ["start", "dropped"]);
});

test("closing the microphone in the middle drops what was being recorded", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.001, DETECTOR.settleMs + 100);
  feed(0.2, 600);
  listener.setOpen(false);
  feed(0.2, 600);
  assert.deepEqual(events.map((event) => event.type), ["maybe", "start", "dropped"]);
  assert.equal(listener.recording, false);
});

test("the page's own sound needs a louder voice to start a recording", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.001, DETECTOR.settleMs + 100);
  feed(0.05, 2000, true);
  assert.equal(events.length, 0);
  feed(0.12, 400, false);
  assert.deepEqual(
    events.map((event) => event.type),
    ["maybe", "start"],
  );
});
