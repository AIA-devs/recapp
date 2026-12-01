import assert from "node:assert/strict";
import { test } from "node:test";
import type { Snapshot } from "../presentation.js";
import { preparedPoints, shownPart } from "./prepared.js";
import { sampleSource } from "./testing.js";

const source = sampleSource();
const second = source.timeline.points[1];
const third = source.timeline.points[2];
if (!second || !third) throw new Error("The sample show needs three points");

const key = (show: Parameters<typeof shownPart>[0]) => JSON.stringify(shownPart(show));

test("a whole show is all prepared, a growing one up to the point it waits for", () => {
  assert.equal(preparedPoints(source.timeline), source.timeline.points.length);
  assert.equal(preparedPoints({ ...source.timeline, prepared: second.start }), 1);
  assert.equal(preparedPoints({ ...source.timeline, prepared: third.start }), 2);
});

test("what is still being prepared does not make the page take the show again", () => {
  const growing = { ...source, timeline: { ...source.timeline, prepared: second.start } };
  const later: Snapshot = { id: 99, pointIndex: 2, beatIndex: 0, file: "0099.png", url: "http://localhost:4870/", status: 200, box: null, before: null };
  const moved = source.timeline.segments.map((segment) => (segment.pointIndex >= 1 ? { ...segment, start: segment.start + 500, end: segment.end + 500 } : segment));
  const rest = {
    ...growing,
    snapshots: [...growing.snapshots, later],
    failures: [...growing.failures, { pointIndex: 1, beatIndex: 0, message: "No such button" }],
    timeline: { ...growing.timeline, segments: moved, duration: growing.timeline.duration + 500 },
    presentation: { points: growing.presentation.points.map((point, index) => (index === 2 ? { ...point, title: "Reworded" } : point)) },
  };
  assert.equal(key(rest), key(growing));

  assert.notEqual(key({ ...growing, timeline: { ...growing.timeline, prepared: third.start } }), key(growing), "a point that came in is taken");
  assert.notEqual(key(source), key(growing), "and so is the whole show");
  assert.notEqual(key({ ...source, snapshots: [...source.snapshots, later] }), key(source), "a whole show is taken as it is");
});
