import assert from "node:assert/strict";
import { test } from "node:test";
import { DETECTOR } from "./detector.js";
import { Listener, type ListenerEvent } from "./listener.js";
import { brownNoise, burst, gained, heardIn, mixed, pinkNoise, samplesIn, soundEndMs, voice, type Heard } from "./testing.js";

const RATE = 16_000;
const BLOCK = 320;
const LEAD_MS = 1500;
const SPEECH_MS = 2000;

function toneBlock(level: number): Float32Array {
  const block = new Float32Array(BLOCK);
  for (let index = 0; index < BLOCK; index++) block[index] = Math.SQRT2 * level * Math.sin((2 * Math.PI * 1000 * index) / RATE);
  return block;
}

function setup() {
  const events: ListenerEvent[] = [];
  const listener = new Listener(RATE, (event) => {
    if (event.type !== "level") events.push(event);
  });
  const feed = (level: number, ms: number, raised = false) => {
    for (let passed = 0; passed < ms; passed += 20) listener.feed(toneBlock(level), raised);
  };
  return { events, listener, feed };
}

function spoken(bed: (ms: number) => Float32Array, tailMs = 5000, level = -26): { audio: Float32Array; endMs: number } {
  const speech = voice(SPEECH_MS, level);
  return { audio: mixed(bed(LEAD_MS + SPEECH_MS + tailMs), speech, LEAD_MS), endMs: LEAD_MS + soundEndMs(speech) };
}

function silence(ms: number): Float32Array {
  return new Float32Array(samplesIn(ms));
}

function only(heard: Heard[], type: Heard["type"]): Heard[] {
  return heard.filter((event) => event.type === type);
}

test("the recording begins before the first sound that counted and ends shortly after the last", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.001, 1000);
  feed(0.2, 1000);
  feed(0.001, 1200);
  assert.deepEqual(events.map((event) => event.type), ["maybe", "start", "end"]);
  const end = events[2];
  assert.ok(end?.type === "end");
  const ms = (end.samples.length / RATE) * 1000;
  assert.equal(ms, DETECTOR.preRollMs + 1000 + DETECTOR.trailMs);
  const quietBefore = end.samples.findIndex((sample) => sample > 0.1);
  assert.ok((quietBefore / RATE) * 1000 >= 300, `only ${(quietBefore / RATE) * 1000} ms before the first sound`);
});

test("nothing is recorded while the microphone is closed", () => {
  const { events, feed } = setup();
  feed(0.3, 3000);
  assert.deepEqual(events, []);
});

test("closing the microphone in the middle of speech sends what was said up to that moment", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.001, 1000);
  feed(0.2, 600);
  listener.setOpen(false);
  feed(0.2, 600);
  assert.deepEqual(events.map((event) => event.type), ["maybe", "start", "end"]);
  const end = events[2];
  assert.ok(end?.type === "end");
  assert.equal((end.samples.length / RATE) * 1000, DETECTOR.preRollMs + 600);
  assert.equal(listener.recording, false);
});

test("closing the microphone during a sound that has not counted yet drops it", () => {
  const { events, listener, feed } = setup();
  listener.setOpen(true);
  feed(0.2, 100);
  listener.setOpen(false);
  assert.deepEqual(events.map((event) => event.type), ["maybe", "dropped"]);
});

test("the page's own sound needs a louder voice to start a recording", () => {
  const speech = voice(SPEECH_MS, -32);
  const audio = mixed(pinkNoise(LEAD_MS + SPEECH_MS + 2000, -50), speech, LEAD_MS);
  assert.deepEqual(heardIn(audio, { raisedUntilMs: Number.POSITIVE_INFINITY }), []);
  assert.deepEqual(only(heardIn(audio), "start").length, 1);
});

for (const [name, bed] of [
  ["digital silence", (ms: number) => silence(ms)],
  ["pink noise at -50 dBFS", (ms: number) => pinkNoise(ms, -50)],
  ["pink noise at -45 dBFS", (ms: number) => pinkNoise(ms, -45)],
  ["pink noise at -40 dBFS", (ms: number) => pinkNoise(ms, -40)],
  ["brown noise at -45 dBFS", (ms: number) => brownNoise(ms, -45)],
  ["brown noise at -40 dBFS", (ms: number) => brownNoise(ms, -40)],
] as const) {
  test(`over ${name} the speech is sent within a second of silence, whole`, () => {
    const { audio, endMs } = spoken(bed);
    const heard = heardIn(audio);
    assert.equal(only(heard, "start").length, 1, JSON.stringify(heard));
    assert.equal(only(heard, "dropped").length, 0, JSON.stringify(heard));
    const ends = only(heard, "end");
    assert.equal(ends.length, 1, JSON.stringify(heard));
    const afterMs = (ends[0]?.atMs ?? 0) - endMs;
    assert.ok(afterMs >= 500 && afterMs <= 1000, `sent ${Math.round(afterMs)} ms after the speech ended`);
    const recordedMs = ends[0]?.recordedMs ?? 0;
    assert.ok(recordedMs >= endMs - LEAD_MS && recordedMs <= endMs - LEAD_MS + DETECTOR.preRollMs + DETECTOR.trailMs + 100, `recorded ${Math.round(recordedMs)} ms of ${Math.round(endMs - LEAD_MS)} ms of speech`);
  });
}

test("quiet speech over noise is still heard and sent within a second", () => {
  const { audio, endMs } = spoken((ms) => pinkNoise(ms, -45), 5000, -31);
  const heard = heardIn(audio);
  const ends = only(heard, "end");
  assert.equal(only(heard, "start").length, 1, JSON.stringify(heard));
  assert.equal(ends.length, 1, JSON.stringify(heard));
  assert.ok((ends[0]?.atMs ?? 0) - endMs <= 1000, `sent ${Math.round((ends[0]?.atMs ?? 0) - endMs)} ms after the speech ended`);
});

for (const [name, bed, db] of [
  ["pink noise at -48 dBFS raised by 18 dB", (ms: number) => pinkNoise(ms, -48), 18],
  ["brown noise at -48 dBFS raised by 15 dB", (ms: number) => brownNoise(ms, -48), 15],
] as const) {
  test(`${name} after speech, as a gain control does, neither keeps the microphone listening nor starts another question`, () => {
    const { audio, endMs } = spoken(bed, 8000);
    const heard = heardIn(gained(audio, endMs + 200, 2000, db));
    assert.equal(only(heard, "start").length, 1, JSON.stringify(heard));
    const ends = only(heard, "end");
    assert.equal(ends.length, 1, JSON.stringify(heard));
    const afterMs = (ends[0]?.atMs ?? 0) - endMs;
    assert.ok(afterMs >= 500 && afterMs <= 1000, `sent ${Math.round(afterMs)} ms after the speech ended`);
  });
}

for (const ms of [40, 120, 160]) {
  for (const [name, bed] of [
    ["-45", (length: number) => pinkNoise(length, -45)],
    ["-40", (length: number) => pinkNoise(length, -40)],
  ] as const) {
    test(`a noise burst of ${ms} ms over pink noise at ${name} dBFS starts nothing`, () => {
      const heard = heardIn(mixed(bed(4000), burst(ms, -15), 1500));
      assert.equal(only(heard, "start").length, 0, JSON.stringify(heard));
      assert.equal(only(heard, "end").length, 0, JSON.stringify(heard));
    });
  }
}

test("muting while speaking sends what was said up to the mute", () => {
  const { audio } = spoken((ms) => pinkNoise(ms, -45));
  const closeAtMs = LEAD_MS + 1200;
  const heard = heardIn(audio, { closeAtMs });
  assert.deepEqual(
    heard.map((event) => event.type),
    ["maybe", "start", "end"],
  );
  const end = heard[2];
  assert.ok((end?.atMs ?? 0) >= closeAtMs && (end?.atMs ?? 0) < closeAtMs + 30);
  const recordedMs = end?.recordedMs ?? 0;
  assert.ok(recordedMs >= 1200 && recordedMs <= 1200 + DETECTOR.preRollMs + 50, `recorded ${Math.round(recordedMs)} ms`);
});

test("muting right after speaking sends the whole utterance at once, without waiting for the silence", () => {
  const { audio, endMs } = spoken((ms) => pinkNoise(ms, -45));
  const heard = heardIn(audio, { closeAtMs: endMs + 300 });
  assert.deepEqual(
    heard.map((event) => event.type),
    ["maybe", "start", "end"],
  );
  const end = heard[2];
  assert.ok((end?.atMs ?? 0) < endMs + 330);
  const recordedMs = end?.recordedMs ?? 0;
  assert.ok(recordedMs >= endMs - LEAD_MS && recordedMs <= endMs - LEAD_MS + DETECTOR.preRollMs + DETECTOR.trailMs + 50, `recorded ${Math.round(recordedMs)} ms of ${Math.round(endMs - LEAD_MS)} ms of speech`);
});

test("muting with nothing said sends nothing", () => {
  assert.deepEqual(heardIn(pinkNoise(4000, -45), { closeAtMs: 3000 }), []);
  assert.deepEqual(
    heardIn(mixed(pinkNoise(4000, -45), burst(400, -15), 1500), { closeAtMs: 1560 }).map((event) => event.type),
    ["maybe", "dropped"],
  );
});
