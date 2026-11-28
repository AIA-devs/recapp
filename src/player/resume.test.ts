import assert from "node:assert/strict";
import { test } from "node:test";
import { timeOfBeat } from "./resume.js";
import { sampleShow } from "./testing.js";

test("a beat is found again in another timeline by its place, not by its time", () => {
  const { timeline } = sampleShow();
  const longer = { ...timeline, segments: timeline.segments.map((segment) => ({ ...segment, start: segment.start * 2, end: segment.end * 2 })), points: timeline.points.map((range) => ({ start: range.start * 2, end: range.end * 2 })) };
  const vote = timeline.segments.findIndex((segment) => segment.pointIndex === 1 && segment.beatIndex === 2);
  assert.equal(timeOfBeat(timeline, { pointIndex: 1, beatIndex: 2 }), timeline.segments[vote]?.start);
  assert.equal(timeOfBeat(longer, { pointIndex: 1, beatIndex: 2 }), (timeline.segments[vote]?.start ?? 0) * 2);
  assert.equal(timeOfBeat(timeline, { pointIndex: 2, beatIndex: 9 }), timeline.points[2]?.start, "a beat that is gone falls back to its point");
  assert.equal(timeOfBeat(timeline, { pointIndex: 9, beatIndex: 0 }), 0);
});
