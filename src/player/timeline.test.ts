import assert from "node:assert/strict";
import { test } from "node:test";
import { POINT_GAP_MS } from "../presentation.js";
import { sampleShow, say, segmentOf, timelineOf } from "./testing.js";
import {
  clampTime,
  marksOf,
  nextBeatTime,
  nextPlayablePoint,
  nextPointTime,
  pointIndexAt,
  playablePoints,
  previousBeatTime,
  previousPointTime,
  queryWithTime,
  segmentIndexAt,
  swapTime,
  timeFromQuery,
} from "./timeline.js";

const { timeline } = sampleShow();
const [first, second, third] = timeline.points;
if (!first || !second || !third) throw new Error("The sample show needs three points");

test("finds the segment and the point at any moment", () => {
  timeline.segments.forEach((segment, index) => {
    assert.equal(segmentIndexAt(timeline, segment.start), index);
    assert.equal(segmentIndexAt(timeline, segment.end - 0.5), index);
  });
  assert.equal(segmentIndexAt(timeline, -10), 0);
  assert.equal(segmentIndexAt(timeline, timeline.duration), timeline.segments.length - 1);
  assert.equal(pointIndexAt(timeline, first.end - 1), 0);
  assert.equal(pointIndexAt(timeline, second.start), 1);
  assert.equal(pointIndexAt(timeline, timeline.duration), 2);
});

test("keeps time inside the show", () => {
  assert.equal(clampTime(timeline, -5), 0);
  assert.equal(clampTime(timeline, timeline.duration + 5), timeline.duration);
  assert.equal(clampTime(timeline, Number.NaN), 0);
});

test("the pause after a point belongs to that point and to its last beat", () => {
  const lastOfFirst = timeline.segments.findIndex((segment) => segment.pointIndex === 1) - 1;
  const segment = timeline.segments[lastOfFirst];
  assert.ok(segment);
  assert.equal(first.end, segment.end + POINT_GAP_MS);
  assert.equal(second.start, first.end);
  assert.equal(segmentIndexAt(timeline, segment.end), lastOfFirst);
  assert.equal(segmentIndexAt(timeline, first.end - 1), lastOfFirst);
  assert.equal(segmentIndexAt(timeline, first.end), lastOfFirst + 1);
  assert.equal(pointIndexAt(timeline, segment.end + 500), 0);
  assert.equal(nextBeatTime(timeline, segment.end + 500), second.start);
  assert.equal(third.end, timeline.duration, "nothing follows the last point");
});

test("steps to the next beat and back to the start of this or the previous one", () => {
  const vote = segmentOf(sampleShow(), 1, 1);
  const said = segmentOf(sampleShow(), 1, 0);
  assert.equal(nextBeatTime(timeline, said.start + 10), vote.start);
  assert.equal(nextBeatTime(timeline, timeline.duration), null);
  assert.equal(previousBeatTime(timeline, vote.start + 700), vote.start);
  assert.equal(previousBeatTime(timeline, vote.start + 200), said.start);
  assert.equal(previousBeatTime(timeline, 100), 0);
});

test("steps to the next point and back to the start of this or the previous one", () => {
  assert.equal(nextPointTime(timeline, 10), second.start);
  assert.equal(nextPointTime(timeline, first.end - 1), second.start);
  assert.equal(nextPointTime(timeline, third.start + 10), null);
  assert.equal(previousPointTime(timeline, second.start + 2000), second.start);
  assert.equal(previousPointTime(timeline, second.start + 1000), first.start);
  assert.equal(previousPointTime(timeline, 500), 0);
});

test("marks every point and every moment a snapshot appears", () => {
  const { points } = sampleShow();
  const marks = marksOf(timeline, points);
  assert.deepEqual(
    marks.chapters.map((mark) => [mark.pointIndex, mark.start, mark.end]),
    timeline.points.map((range, index) => [index, range.start, range.end]),
  );
  const actions = timeline.segments.filter((segment) => segment.kind === "do");
  assert.equal(marks.snapshots.length, 3);
  assert.deepEqual(
    marks.snapshots.map((mark) => mark.time),
    actions.map((segment) => swapTime(points, segment)),
  );
  assert.ok(marks.snapshots.every((mark, index) => mark.time > (actions[index]?.start ?? 0) && mark.time < (actions[index]?.end ?? 0)));
  assert.ok(marks.snapshots.every((mark) => !mark.failed));
  assert.deepEqual(
    marksOf(sampleShow({ failFill: true }).timeline, points).snapshots.map((mark) => mark.failed),
    [false, false, true],
  );
});

test("reads the moment from the address", () => {
  assert.equal(timeFromQuery("", timeline), 0);
  assert.equal(timeFromQuery("?t=", timeline), 0);
  assert.equal(timeFromQuery("?t=abc", timeline), 0);
  assert.equal(timeFromQuery("?t=-40", timeline), 0);
  assert.equal(timeFromQuery("?t=1234.6", timeline), 1235);
  assert.equal(timeFromQuery("?x=1&t=2500", timeline), 2500);
  assert.equal(timeFromQuery(`?t=${timeline.duration + 9000}`, timeline), timeline.duration);
});

test("writes the moment into the address and keeps the rest of it", () => {
  assert.equal(queryWithTime("", 1234.4), "?t=1234");
  assert.equal(queryWithTime("?t=50", 0), "");
  assert.equal(queryWithTime("?x=1&t=50", 0.2), "?x=1");
  assert.equal(queryWithTime("?x=1", 900), "?x=1&t=900");
});

test("points with no beats get no chapter and are stepped over", () => {
  const quiet = { kind: "none", source: "", caption: "" } as const;
  const gapped = timelineOf([
    { title: "Empty first", relatesTo: [], beats: [], visual: quiet },
    { title: "One", relatesTo: [], beats: [say("One.")], visual: quiet },
    { title: "Empty middle", relatesTo: [], beats: [], visual: quiet },
    { title: "Two", relatesTo: [], beats: [say("Two.")], visual: quiet },
    { title: "Empty last", relatesTo: [], beats: [], visual: quiet },
  ]);
  const one = gapped.points[1];
  const two = gapped.points[3];
  assert.ok(one && two);
  assert.deepEqual(playablePoints(gapped), [1, 3]);
  assert.deepEqual(marksOf(gapped, []).chapters.map((mark) => mark.pointIndex), [1, 3]);
  assert.equal(nextPlayablePoint(gapped, 1), 3);
  assert.equal(nextPlayablePoint(gapped, 3), null);
  assert.equal(nextPointTime(gapped, 0), two.start);
  assert.equal(previousPointTime(gapped, two.start), one.start);
  assert.equal(pointIndexAt(gapped, 0), 1);
});
