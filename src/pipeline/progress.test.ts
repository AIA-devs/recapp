import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { linesToSay, type Line } from "./narration.js";
import { Progress, type Voice } from "./progress.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const open = (text: string): Beat => ({ kind: "do", text, action: "goto", find: "", role: "", query: "", value: "/" });
const none = { kind: "none", source: "", caption: "" } as const;

function show(): Presentation {
  return {
    points: [
      { title: "Where it stands", relatesTo: [1], beats: [open("I open the board."), say("Voting works.")], visual: none, template: "" },
      { title: "The limit", relatesTo: [2], beats: [say("Posting is limited.")], visual: none, template: "flow" },
      { title: "What is open", relatesTo: [3], beats: [say("Nobody clicked through it.")], visual: none, template: "" },
    ],
  };
}

function recapOf(names = ["brief", "script", "visuals", "app", "snapshots", "narration"]): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-30T10:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: "/tmp" },
    options: { model: null, language: null, reset: false },
    stages: names.map((name) => ({ name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: "copy",
    presentation: show(),
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  };
}

function voice(): Voice & { made: Set<string>; broken: boolean } {
  const spoken = {
    provider: "fake",
    model: "m",
    voiceId: "v",
    made: new Set<string>(),
    broken: false,
    lines: (presentation: Presentation): Line[] => linesToSay(presentation).lines,
    clip: (text: string) => (spoken.made.has(text) ? { file: `${text.length}.wav`, durationMs: text.length * 50, words: [] } : null),
    stopped: () => spoken.broken,
  };
  return spoken;
}

function shown(recap: Recap): Recap["timeline"] {
  return recap.timeline;
}

const taken: Snapshot = { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4870/", status: 200, box: null, before: null };

function started(recap: Recap): { progress: Progress; saves: () => number } {
  let saves = 0;
  const progress = new Progress(recap, async () => void saves++);
  progress.showWritten();
  return { progress, saves: () => saves };
}

test("the first point can be played as soon as it is recorded and spoken, while the next one waits for its visual", async () => {
  const recap = recapOf();
  const { progress, saves } = started(recap);
  const spoken = voice();
  await progress.publish();
  assert.equal(shown(recap), null, "nothing is recorded yet");

  recap.snapshots.push(taken);
  progress.pointRecorded(0);
  await progress.publish();
  assert.equal(shown(recap), null, "nobody said whether there is a voice");

  progress.speakWith(spoken);
  await progress.publish();
  assert.equal(shown(recap), null, "the first point is not spoken yet");

  spoken.made.add("I open the board.").add("Voting works.").add("Nobody clicked through it.");
  await progress.publish();
  const first = shown(recap);
  assert.ok(first);
  assert.equal(first.points.length, 3, "the timeline holds every point of the show");
  assert.equal(first.prepared, first.points[1]?.start);
  assert.deepEqual(
    recap.narration?.clips.map((clip) => [clip.pointIndex, clip.beatIndex]),
    [
      [0, 0],
      [0, 1],
    ],
    "only what can be played is offered to the page",
  );
  assert.equal(saves(), 1);

  progress.pointRecorded(1);
  progress.pointRecorded(2);
  await progress.publish();
  assert.equal(shown(recap), first, "the third point is ready, but the second still waits for its visual");
});

test("what was prepared keeps its place when the rest comes in, and the finished show has no unprepared part", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  const spoken = voice();
  progress.speakWith(spoken);
  recap.snapshots.push(taken);
  for (const line of linesToSay(show()).lines) spoken.made.add(line.text);
  progress.pointRecorded(0);
  await progress.publish();
  const first = shown(recap);
  assert.ok(first && first.prepared !== undefined);

  const second = recap.presentation?.points[1];
  assert.ok(second);
  second.beats = [say("Posting is limited."), { ...say("The fourth idea is refused."), kind: "show", step: 0 }];
  second.scene = { visual: { template: "flow", data: {}, steps: [{}] }, stepMs: [900] };
  spoken.made.add("The fourth idea is refused.");
  progress.pointRecorded(2);
  progress.visualSettled(1);
  await progress.publish();
  const whole = shown(recap);
  assert.ok(whole);
  assert.equal(whole.prepared, undefined);
  assert.deepEqual(whole.points[0], first.points[0]);
  assert.deepEqual(
    whole.segments.filter((segment) => segment.pointIndex === 0),
    first.segments.filter((segment) => segment.pointIndex === 0),
  );
  assert.equal(recap.narration?.clips.length, 5);
});

test("without a voice the points are ready once they are recorded and drawn", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  progress.speakWith(null);
  progress.pointRecorded(0);
  await progress.publish();
  assert.equal(shown(recap)?.prepared, shown(recap)?.points[1]?.start);
  assert.equal(recap.narration, undefined);
  progress.stageSettled("visuals");
  progress.pointRecorded(2);
  await progress.publish();
  assert.ok(shown(recap));
  assert.equal(shown(recap)?.prepared, undefined);
});

test("a voice that stopped does not hold the show back", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  const spoken = voice();
  spoken.made.add("I open the board.");
  spoken.broken = true;
  progress.speakWith(spoken);
  progress.stageSettled("visuals");
  progress.pointRecorded(2);
  await progress.publish();
  assert.ok(shown(recap));
  assert.equal(shown(recap)?.prepared, undefined);
  assert.equal(recap.narration?.clips.length, 1);
});

test("a narration step that ended without saying whether there is a voice counts as no voice", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  progress.stageSettled("visuals");
  progress.pointRecorded(2);
  progress.stageSettled("narration");
  await progress.publish();
  assert.ok(shown(recap));
});

test("a recap that failed while only its first part was ready keeps no half of a show", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  progress.speakWith(null);
  progress.pointRecorded(0);
  await progress.publish();
  assert.ok(shown(recap)?.prepared !== undefined);
  await progress.close(true);
  assert.equal(shown(recap), null);
});

test("a step waiting for a visual goes on when that visual is drawn or the visuals step ends", async () => {
  const recap = recapOf();
  const { progress } = started(recap);
  assert.equal(progress.awaitsVisual(1), true);
  assert.equal(progress.awaitsVisual(0), false);
  let drawn = false;
  const waiting = progress.whenDrawn(1).then(() => (drawn = true));
  await Promise.resolve();
  assert.equal(drawn, false);
  progress.visualSettled(1);
  await waiting;
  assert.equal(progress.awaitsVisual(1), false);

  const other = started(recapOf()).progress;
  const later = other.whenDrawn(1);
  other.stageSettled("visuals");
  await later;
});

test("a recap without a visuals step waits for no visual", () => {
  const recap = recapOf(["brief", "script", "app", "snapshots", "narration"]);
  const { progress } = started(recap);
  assert.equal(progress.awaitsVisual(1), false);
});

test("a show that is recorded again is already written, waits for no visual and is ready point by point", async () => {
  const recap = recapOf();
  const second = recap.presentation?.points[1];
  assert.ok(second);
  const progress = new Progress(recap, async () => {}, ["app", "snapshots", "narration"]);
  assert.equal(progress.awaitsVisual(1), false, "the visuals are left as they were");
  progress.speakWith(null);
  progress.pointRecorded(0);
  await progress.publish();
  assert.equal(shown(recap)?.prepared, shown(recap)?.points[1]?.start);
  progress.pointRecorded(2);
  await progress.publish();
  assert.equal(shown(recap)?.prepared, undefined);
});
