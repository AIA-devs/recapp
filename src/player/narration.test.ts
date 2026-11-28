import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { clipAt, clipsOf, FAR_MS, HOLD_MS, Narrator, recordingFiles, type NarrationNote, type Voice } from "./narration.js";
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
      [2, file("b"), timeline.segments[2]?.start, 2000],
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

class FakeVoice implements Voice {
  at = 0;
  running = false;
  places: number[] = [];
  moves = 0;
  plays = 0;
  stuck = false;

  constructor(readonly length: number) {}

  position(): number {
    return this.at;
  }

  paused(): boolean {
    return !this.running;
  }

  ended(): boolean {
    return this.at >= this.length;
  }

  play(): void {
    this.plays++;
    if (this.ended()) this.at = 0;
    this.running = true;
  }

  pause(): void {
    this.running = false;
  }

  place(ms: number): void {
    this.places.push(ms);
    if (this.running) this.moves++;
    this.at = ms;
  }

  advance(ms: number): void {
    if (!this.running || this.stuck) return;
    this.at = Math.min(this.length, this.at + ms);
    if (this.ended()) this.running = false;
  }
}

class Stage {
  readonly voices = new Map<string, FakeVoice>();
  readonly notes: NarrationNote[] = [];
  readonly narrator: Narrator;
  time = 0;
  now = 0;

  constructor(lengths: Record<string, number> = { [file("a")]: 950, [file("b")]: 1940, [file("c")]: 1450 }) {
    for (const [name, length] of Object.entries(lengths)) this.voices.set(name, new FakeVoice(length));
    this.narrator = new Narrator(clips, (name) => this.voices.get(name) ?? null, (note) => this.notes.push(note));
  }

  voice(letter: string): FakeVoice {
    const found = this.voices.get(file(letter));
    assert.ok(found);
    return found;
  }

  run(ms: number, frame = 16): void {
    let left = ms;
    while (left > 0) {
      const step = Math.min(frame, left);
      left -= step;
      this.now += step;
      for (const voice of this.voices.values()) voice.advance(step);
      this.time = this.narrator.next(this.time, Math.min(250, step), this.now);
    }
  }

  movesWhilePlaying(): number {
    return [...this.voices.values()].reduce((sum, voice) => sum + voice.moves, 0);
  }

  plays(): number {
    return [...this.voices.values()].reduce((sum, voice) => sum + voice.plays, 0);
  }
}

function whys(stage: Stage): string[] {
  return stage.notes.flatMap((note) => (note.kind === "begin" || note.kind === "place" ? [note.why] : []));
}

test("a recording begins when the clock reaches its beat, and the clock then takes its time from the sound", () => {
  const stage = new Stage();
  stage.run(16);
  assert.equal(stage.voice("a").plays, 1);
  assert.equal(stage.time, 0, "the clock waits for the sound to start");
  stage.run(400);
  assert.equal(stage.time, stage.voice("a").position());
  assert.deepEqual(stage.voice("a").places, [], "a fresh recording at its start is not moved at all");
});

test("slow and uneven frames never move a playing recording", () => {
  const stage = new Stage();
  const second = clips[1];
  assert.ok(second);
  for (const frame of [16, 250, 33, 400, 16, 700, 90]) stage.run(frame * 4, frame);
  stage.run(second.start + 3000, 230);
  assert.equal(stage.movesWhilePlaying(), 0);
  const begun = stage.notes.flatMap((note) => (note.kind === "begin" ? [note.clip.start] : []));
  assert.deepEqual(begun, [...new Set(begun)], "each recording is started once");
  assert.equal(stage.plays(), begun.length);
  assert.ok(stage.time > second.start + 1000);
});

test("a recording that ended before its beat did is not started again, and the clock goes on by itself", () => {
  const stage = new Stage();
  stage.run(1200);
  assert.equal(stage.voice("a").plays, 1);
  assert.ok(stage.notes.some((note) => note.kind === "end"));
  assert.ok(stage.time >= 1100 && stage.time <= 1200);
  const second = clips[1];
  assert.ok(second);
  stage.run(second.start + 500 - stage.time);
  assert.equal(stage.voice("a").plays, 1);
  assert.equal(stage.voice("b").plays, 1);
});

test("the beat after a recording waits for the recording to finish when it runs longer", () => {
  const third = clips[2];
  const second = clips[1];
  assert.ok(third && second);
  const extra = new Stage({ [file("a")]: 950, [file("b")]: third.start - second.start + 400, [file("c")]: 1450 });
  extra.time = second.start;
  extra.run(third.start - second.start + 200);
  assert.equal(extra.time, third.start, "held at the next recording while the last one still speaks");
  assert.equal(extra.voice("c").plays, 0);
  extra.run(400);
  assert.equal(extra.voice("c").plays, 1);
  assert.equal(extra.movesWhilePlaying(), 0);
});

test("a seek starts the recording at the right place, and a seek back into an ended one plays it again", () => {
  const stage = new Stage();
  stage.time = 400;
  stage.run(100);
  assert.deepEqual(stage.voice("a").places, [400]);
  assert.deepEqual(whys(stage), ["join"]);
  stage.run(1000);
  assert.ok(stage.voice("a").ended());
  stage.time = 200;
  stage.run(100);
  assert.equal(stage.voice("a").plays, 2);
  assert.deepEqual(stage.voice("a").places, [400, 200]);
});

test("pause and play at the same place go on without moving the sound; play at another place moves it once", () => {
  const stage = new Stage();
  stage.run(500);
  stage.narrator.stop();
  assert.equal(stage.voice("a").running, false);
  const paused = stage.time;
  stage.now += 5000;
  stage.run(300);
  assert.deepEqual(stage.voice("a").places, []);
  assert.equal(stage.voice("a").plays, 2);
  assert.ok(stage.time > paused);
  stage.narrator.stop();
  stage.time = 100;
  stage.run(50);
  assert.deepEqual(stage.voice("a").places, [100]);
});

test("a stuck recording holds the clock a moment, then the clock goes on; the sound is moved only when it is far behind", () => {
  const stage = new Stage({ [file("a")]: 950, [file("b")]: 8000, [file("c")]: 1450 });
  const second = clips[1];
  assert.ok(second);
  stage.time = second.start;
  stage.run(300);
  stage.voice("b").stuck = true;
  const held = stage.time;
  stage.run(HOLD_MS - 50);
  assert.ok(stage.time - held < 20, "held while the sound does not move");
  stage.run(300);
  assert.ok(stage.time - held > 200, "then the show goes on");
  stage.voice("b").stuck = false;
  stage.run(32);
  assert.equal(stage.movesWhilePlaying(), 0, "less than half a second behind: the clock goes back to the sound");
  stage.voice("b").stuck = true;
  stage.run(HOLD_MS + FAR_MS + 200);
  stage.voice("b").stuck = false;
  stage.run(32);
  assert.equal(stage.movesWhilePlaying(), 1);
  assert.deepEqual(whys(stage), ["start", "far"]);
});

test("a tab that stopped drawing frames catches up with the sound instead of moving it", () => {
  const stage = new Stage();
  const second = clips[1];
  assert.ok(second);
  stage.time = second.start;
  stage.run(200);
  stage.voice("b").advance(900);
  stage.run(16);
  assert.ok(Math.abs(stage.time - (second.start + stage.voice("b").position())) < 1);
  assert.equal(stage.movesWhilePlaying(), 0);
});

test("when sound is not allowed the clock goes by itself, and the sound joins where the show is when it is", () => {
  const stage = new Stage();
  stage.run(200);
  stage.narrator.allow(false);
  assert.equal(stage.voice("a").running, false);
  stage.run(300);
  assert.ok(stage.time >= 480);
  stage.narrator.allow(true);
  stage.run(16);
  assert.equal(stage.voice("a").places.length, 1);
  assert.deepEqual(whys(stage), ["start", "join"]);
});

test("a recording paused from outside the page is reported, so the show can pause too", () => {
  const stage = new Stage();
  stage.run(300);
  stage.voice("a").pause();
  stage.run(16);
  assert.equal(stage.notes.at(-1)?.kind, "stopped");
  assert.deepEqual(stage.voice("a").places, []);
});

test("without recordings, or with sound refused, the clock runs by its frames", () => {
  const silent = new Narrator([], () => null);
  assert.equal(silent.next(100, 16, 0), 116);
  const stage = new Stage();
  stage.voices.clear();
  stage.run(500);
  assert.equal(stage.time, 500);
});
