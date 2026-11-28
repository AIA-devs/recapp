import assert from "node:assert/strict";
import { test } from "node:test";
import { DETECTOR, levelOf, shareOf, SpeechDetector, type DetectorEvent } from "./detector.js";

const FRAME = 20;
const VOICE = 0.1;
const WORD = [0.5, 0.9, 1.2, 1.3, 1.1, 0.9, 1.0, 1.2, 1.1, 0.8, 0.6, 0.5, 0.25, 0.15, 0.15, 0.25];
const OTHER = [0.7, 1.1, 1.3, 1.0, 0.6, 0.9, 1.2, 1.0, 0.4, 0.2, 0.3, 0.8, 1.1];

type Source = (ms: number) => number;

const silent: Source = () => 0;
const steady =
  (level: number): Source =>
  () =>
    level;
const talk =
  (level: number, pattern: readonly number[] = WORD, from = 0, to = Infinity): Source =>
  (ms) =>
    ms < from || ms >= to ? 0 : level * (pattern[Math.floor((ms - from) / FRAME) % pattern.length] ?? 1);

function mix(...sources: Source[]): Source {
  return (ms) => Math.sqrt(sources.reduce((sum, source) => sum + source(ms) ** 2, 0));
}

interface Timed {
  at: number;
  event: DetectorEvent;
}

function play(detector: SpeechDetector, source: Source, totalMs: number, raised = false, offset = 0): Timed[] {
  const timed: Timed[] = [];
  for (let ms = 0; ms < totalMs; ms += FRAME) {
    for (const event of detector.feed(source(ms), FRAME, raised)) timed.push({ at: offset + ms + FRAME, event });
  }
  return timed;
}

function turns(timed: readonly Timed[]): { began: number; ended: number | null; reason: string | null }[] {
  const found: { began: number; ended: number | null; reason: string | null }[] = [];
  for (const { at, event } of timed) {
    if (event.type === "start") found.push({ began: at - event.leadMs, ended: null, reason: null });
    if (event.type === "end") {
      const last = found.at(-1);
      if (last) {
        last.ended = at;
        last.reason = event.reason;
      }
    }
  }
  return found;
}

function ending(turn: { ended: number | null } | undefined, stoppedAt: number): number {
  assert.ok(turn && turn.ended !== null, "the turn did not end");
  return turn.ended - stoppedAt;
}

function run(detector: SpeechDetector, level: number, ms: number, raised = false): DetectorEvent[] {
  return play(detector, steady(level), ms, raised).map((timed) => timed.event);
}

test("the level of a block is its root mean square", () => {
  assert.equal(levelOf(new Float32Array(0)), 0);
  assert.ok(Math.abs(levelOf(new Float32Array([0.5, -0.5, 0.5, -0.5])) - 0.5) < 1e-6);
});

test("the share of what was heard is weighted by time", () => {
  assert.equal(shareOf([], 0.8), 0);
  assert.equal(
    shareOf(
      [
        { level: 0.5, ms: 20 },
        { level: 0.1, ms: 80 },
      ],
      0.8,
    ),
    0.1,
  );
  assert.equal(
    shareOf(
      [
        { level: 0.5, ms: 30 },
        { level: 0.1, ms: 70 },
      ],
      0.8,
    ),
    0.5,
  );
});

test("speech has to last before it counts, and starts where the sound began", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(run(detector, 0.001, DETECTOR.settleMs + 100), []);
  const events = run(detector, 0.1, 400);
  assert.deepEqual(events[0], { type: "maybe" });
  assert.deepEqual(events[1], { type: "start", leadMs: 180 });
  assert.equal(events.length, 2);
  assert.equal(detector.state, "speech");
});

test("nothing starts in the first two seconds after the microphone opens, which is taken as the room", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(run(detector, 0.03, DETECTOR.settleMs), []);
  assert.ok(detector.startThreshold(false) >= 0.03 * DETECTOR.overRoom);
});

test("a click or a cough is dropped", () => {
  const detector = new SpeechDetector();
  run(detector, 0.001, DETECTOR.settleMs + 100);
  assert.deepEqual(run(detector, 0.2, 80), [{ type: "maybe" }]);
  assert.deepEqual(run(detector, 0.001, 400), [{ type: "dropped" }]);
  assert.equal(detector.state, "quiet");
});

test("in a quiet room the turn ends about a second after the viewer stops", () => {
  const detector = new SpeechDetector();
  const found = turns(play(detector, mix(steady(0.002), talk(VOICE, WORD, 3000, 6000)), 10_000));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.began, 3000);
  assert.equal(found[0]?.reason, "silence");
  const after = ending(found[0], 6000);
  assert.ok(after >= 900 && after <= 1300, `ended ${after} ms after`);
});

test("a steady background above the old fixed level no longer keeps the turn open", () => {
  const detector = new SpeechDetector();
  const found = turns(play(detector, mix(steady(0.015), talk(VOICE, WORD, 4000, 7000)), 12_000));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.began, 4000);
  const after = ending(found[0], 7000);
  assert.ok(after >= 900 && after <= 1300, `ended ${after} ms after`);
});

for (const [name, share] of [
  ["a third", 1 / 3],
  ["a half", 1 / 2],
] as const) {
  test(`talk in the room at ${name} of the viewer's level starts no turn and does not keep one open`, () => {
    const detector = new SpeechDetector();
    const room = talk(VOICE * share, OTHER);
    const found = turns(play(detector, mix(room, talk(VOICE, WORD, 6000, 9000)), 40_000));
    assert.equal(found.length, 1, JSON.stringify(found));
    assert.ok(Math.abs((found[0]?.began ?? 0) - 6000) <= 200, `began at ${found[0]?.began}`);
    assert.equal(found[0]?.reason, "silence");
    const after = ending(found[0], 9000);
    assert.ok(after >= 900 && after <= 1500, `ended ${after} ms after`);
  });
}

test("talk in the room that begins while the viewer speaks, at a third of the viewer's level, does not keep the turn open", () => {
  const detector = new SpeechDetector();
  const found = turns(play(detector, mix(steady(0.002), talk(VOICE, WORD, 3000, 6000), talk(VOICE / 3, OTHER, 4000)), 30_000));
  assert.equal(found.length, 1, JSON.stringify(found));
  const after = ending(found[0], 6000);
  assert.ok(after >= 900 && after <= 1500, `ended ${after} ms after`);
});

test("once the viewer has spoken, talk at a third of that level starts no turn even after quiet", () => {
  const detector = new SpeechDetector();
  const first = turns(play(detector, mix(steady(0.002), talk(VOICE, WORD, 3000, 6000)), 10_000));
  assert.equal(first.length, 1);
  const later = turns(play(detector, mix(steady(0.002), talk(VOICE / 3, OTHER, 2000, 20_000)), 25_000));
  assert.deepEqual(later, []);
});

test("without a viewer heard yet, talk that begins after quiet can start a turn: the limit of telling by level", () => {
  const detector = new SpeechDetector();
  const found = turns(play(detector, mix(steady(0.002), talk(VOICE / 3, OTHER, 3000, 40_000)), 45_000));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.reason, "limit");
});

test("a pause of half a second inside a sentence does not end the turn", () => {
  const detector = new SpeechDetector();
  const voice = mix(steady(0.002), talk(VOICE, WORD, 3000, 5000), talk(VOICE, WORD, 5500, 7000));
  const found = turns(play(detector, voice, 11_000));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.began, 3000);
  const after = ending(found[0], 7000);
  assert.ok(after >= 900 && after <= 1300, `ended ${after} ms after`);
});

test("a pause of half a second inside a sentence does not end the turn with talk in the room", () => {
  const detector = new SpeechDetector();
  const voice = mix(talk(VOICE / 3, OTHER), talk(VOICE, WORD, 6000, 8000), talk(VOICE, WORD, 8500, 10_000));
  const found = turns(play(detector, voice, 20_000));
  assert.equal(found.length, 1, JSON.stringify(found));
  const after = ending(found[0], 10_000);
  assert.ok(after >= 900 && after <= 1500, `ended ${after} ms after`);
});

test("a turn is cut at twenty seconds and what came after it is taken as the room", () => {
  const detector = new SpeechDetector();
  const found = turns(play(detector, mix(steady(0.002), talk(VOICE, WORD, 3000, 28_000)), 32_000));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.began, 3000);
  assert.equal(found[0]?.reason, "limit");
  assert.equal(found[0]?.ended, 3000 + DETECTOR.maxMs);
});

test("while the page makes sound the threshold is higher and speech must last longer", () => {
  const detector = new SpeechDetector();
  run(detector, 0.001, DETECTOR.settleMs + 100);
  assert.deepEqual(run(detector, 0.04, 2000, true), []);
  const events = run(detector, 0.2, 400, true);
  assert.deepEqual(events, [{ type: "maybe" }, { type: "start", leadMs: 320 }]);
});

test("the page's own sound heard at the microphone does not start a turn and is taken as the room", () => {
  const detector = new SpeechDetector();
  assert.deepEqual(turns(play(detector, talk(0.05, OTHER), 10_000, true)), []);
  assert.ok(detector.startThreshold(false) >= 0.05 * DETECTOR.overRoom);
});

test("closing the microphone forgets the room and the voice", () => {
  const detector = new SpeechDetector();
  play(detector, mix(talk(0.04, OTHER), talk(VOICE, WORD, 6000, 8000)), 12_000);
  assert.ok(detector.startThreshold(false) > DETECTOR.level);
  detector.clear();
  assert.equal(detector.startThreshold(false), DETECTOR.level);
});

test("the viewer's level is forgotten after a while", () => {
  const detector = new SpeechDetector();
  play(detector, mix(steady(0.002), talk(VOICE, WORD, 3000, 6000)), 10_000);
  assert.ok(detector.knownVoice() > 0);
  play(detector, steady(0.002), DETECTOR.voiceForgetMs);
  assert.equal(detector.knownVoice(), 0);
});
