import assert from "node:assert/strict";
import { test } from "node:test";
import { DETECTOR, levelOf, SpeechDetector, type DetectorEvent } from "./detector.js";

const FRAME = 20;

function run(detector: SpeechDetector, level: number, ms: number, raised = false): DetectorEvent[] {
  const events: DetectorEvent[] = [];
  for (let passed = 0; passed < ms; passed += FRAME) events.push(...detector.feed(level, FRAME, raised));
  return events;
}

test("the level of a block is its root mean square", () => {
  assert.equal(levelOf(new Float32Array(0)), 0);
  assert.ok(Math.abs(levelOf(new Float32Array([0.5, -0.5, 0.5, -0.5])) - 0.5) < 1e-6);
});

test("speech has to last before it counts, and starts where the sound began", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(run(detector, 0.001, 500), []);
  const events = run(detector, 0.1, 400);
  assert.deepEqual(events[0], { type: "maybe" });
  assert.deepEqual(events[1], { type: "start", leadMs: 240 });
  assert.equal(events.length, 2);
  assert.equal(detector.state, "speech");
});

test("a steady sound under the level never opens a question, and a knock shorter than a word is dropped", () => {
  const quiet = new SpeechDetector();
  assert.deepEqual(run(quiet, 0.022, 2000), []);
  const knock = new SpeechDetector();
  assert.deepEqual(run(knock, 0.2, 200), [{ type: "maybe" }]);
  assert.deepEqual(run(knock, 0.001, 400), [{ type: "dropped" }]);
});

test("a click or a cough is dropped", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(run(detector, 0.2, 80), [{ type: "maybe" }]);
  assert.deepEqual(run(detector, 0.001, 400), [{ type: "dropped" }]);
  assert.equal(detector.state, "quiet");
});

test("a pause inside a sentence does not end it, a long one does", () => {
  const detector = new SpeechDetector();
  run(detector, 0.1, 400);
  assert.deepEqual(run(detector, 0.001, 600), []);
  assert.deepEqual(run(detector, 0.1, 200), []);
  const ended = run(detector, 0.001, 1000);
  assert.deepEqual(ended, [{ type: "end", reason: "silence", quietMs: DETECTOR.hangoverMs }]);
});

test("speech that got quieter still counts until it falls under half the threshold", () => {
  const detector = new SpeechDetector();
  run(detector, 0.1, 400);
  assert.deepEqual(run(detector, 0.015, 2000), []);
  assert.equal(run(detector, 0.01, 1000).length, 1);
});

test("while the page makes sound the threshold is higher and speech must last longer", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(run(detector, 0.04, 2000, true), []);
  const events = run(detector, 0.2, 400, true);
  assert.deepEqual(events, [{ type: "maybe" }, { type: "start", leadMs: 320 }]);
});

test("an utterance is cut at the limit", () => {
  const detector = new SpeechDetector();
  const events: DetectorEvent[] = [];
  for (let passed = 0; passed < 61_000; passed += 300) events.push(...run(detector, 0.1, 200), ...run(detector, 0.002, 100));
  assert.deepEqual(events.map((event) => event.type), ["maybe", "start", "end", "maybe", "start"]);
  assert.equal(events[2]?.type === "end" && events[2].reason, "limit");
});

test("a single click in the silence after speech does not restart the wait", () => {
  const detector = new SpeechDetector();
  run(detector, 0.1, 400);
  assert.deepEqual(run(detector, 0.001, 400), []);
  assert.deepEqual(run(detector, 0.3, 20), []);
  assert.deepEqual(run(detector, 0.001, 600)[0], { type: "end", reason: "silence", quietMs: DETECTOR.hangoverMs });
});

test("steady noise lifts both thresholds above itself, speech does not", () => {
  const detector = new SpeechDetector();
  for (let index = 0; index < 150; index++) detector.feed(index % 2 === 0 ? 0.013 : 0.0146, FRAME);
  assert.equal(detector.state, "quiet");
  const noisy = detector.thresholds();
  assert.ok(noisy.off > 0.0146 && noisy.on > noisy.off, JSON.stringify(noisy));
  for (let passed = 0; passed < 3000; passed += 300) {
    run(detector, 0.1, 200);
    run(detector, 0.002, 100);
  }
  assert.ok(detector.thresholds().off <= noisy.off);
});

test("cutting ends speech where it is, drops a sound that has not counted yet, and is nothing in quiet", () => {
  const detector = new SpeechDetector();
  assert.equal(detector.cut(), null);
  run(detector, 0.1, 80);
  assert.deepEqual(detector.cut(), { type: "dropped" });
  run(detector, 0.1, 400);
  run(detector, 0.001, 300);
  assert.deepEqual(detector.cut(), { type: "end", reason: "cut", quietMs: 300 });
  assert.equal(detector.state, "quiet");
});
