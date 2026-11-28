import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, SHOW_MIN_MS, type Beat, type Presentation } from "./presentation.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const none = { kind: "none", source: "", caption: "" } as const;

const presentation: Presentation = {
  points: [
    { title: "First", relatesTo: [1], beats: [say("Hello"), act("Open"), say("Now it is open")], visual: none },
    { title: "Second", relatesTo: [1], beats: [act("Save"), act("Close"), say("Done")], visual: none },
  ],
};

test("lays beats end to end and marks where each point starts", () => {
  const timeline = buildTimeline(presentation, [], []);
  assert.equal(timeline.segments.length, 6);
  timeline.segments.forEach((segment, index) => {
    assert.equal(segment.start, index === 0 ? 0 : timeline.segments[index - 1]?.end);
    assert.ok(segment.end > segment.start);
  });
  assert.equal(timeline.points[0]?.start, 0);
  assert.equal(timeline.points[1]?.start, timeline.segments[3]?.start);
  assert.equal(timeline.duration, timeline.segments[5]?.end);
});

test("keeps showing the latest snapshot until the next one is taken", () => {
  const snapshots = [
    { id: 0, pointIndex: 0, beatIndex: 1, file: "0000.png", url: "http://localhost/", status: 200, box: null, before: null },
    { id: 1, pointIndex: 1, beatIndex: 1, file: "0001.png", url: "http://localhost/", status: 200, box: null, before: null },
  ];
  const failures = [{ pointIndex: 1, beatIndex: 0, message: "not found" }];
  const timeline = buildTimeline(presentation, snapshots, failures);
  assert.deepEqual(
    timeline.segments.map((segment) => segment.snapshotId),
    [null, 0, 0, 0, 1, 1],
  );
  assert.deepEqual(
    timeline.segments.map((segment) => segment.failed),
    [false, false, false, true, false, false],
  );
});

test("gives longer narration more time", () => {
  const timeline = buildTimeline({ points: [{ title: "Only", relatesTo: [], beats: [say("Hi"), say("x".repeat(200))], visual: none }] }, [], []);
  const [short, long] = timeline.segments;
  assert.ok(short && long && long.end - long.start > short.end - short.start);
});

const show = (step: number): Beat => ({ kind: "show", text: `Step ${step}`, action: "", find: "", role: "", query: "", value: "", step });
const scene = { visual: { template: "flow", data: { title: "T", nodes: [] }, steps: [{}, {}, {}] }, stepMs: [3600, 300, 2400] };

test("a show beat lasts at least as long as its step needs at full length", () => {
  const timeline = buildTimeline({ points: [{ title: "Drawn", relatesTo: [], beats: [say("Look"), show(0), show(1), say("So"), show(2)], visual: none, scene }] }, [], []);
  const lengths = timeline.segments.map((segment) => segment.end - segment.start);
  assert.equal(lengths[1], 3600);
  assert.equal(lengths[2], SHOW_MIN_MS);
  assert.equal(lengths[4], 2400);
  assert.deepEqual(
    timeline.segments.map((segment) => segment.kind),
    ["say", "show", "show", "say", "show"],
  );
});

test("each segment knows the step of its point's visual, and a point without one has none", () => {
  const timeline = buildTimeline(
    {
      points: [
        { title: "Page", relatesTo: [], beats: [act("Open"), say("Here")], visual: none },
        { title: "Drawn", relatesTo: [], beats: [say("Look"), show(0), say("Then"), show(2), say("Done")], visual: none, scene },
        { title: "Lost", relatesTo: [], beats: [say("Told"), show(1)], visual: none, scene: null },
      ],
    },
    [],
    [],
  );
  assert.deepEqual(
    timeline.segments.map((segment) => segment.visualStep),
    [null, null, -1, 0, 0, 2, 2, null, null],
  );
  assert.equal(timeline.segments[8]?.end ?? 0, timeline.duration);
  assert.equal((timeline.segments[8]?.end ?? 0) - (timeline.segments[8]?.start ?? 0), SHOW_MIN_MS);
});
