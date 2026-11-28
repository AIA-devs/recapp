import assert from "node:assert/strict";
import { test } from "node:test";
import { frameAt } from "../player/frame.js";
import { at, sampleShow, segmentOf } from "../player/testing.js";
import { SWAP_AT } from "../player/timeline.js";
import { momentOf, placeOf } from "./moment.js";

test("a moment on a line of narration carries the snapshot on screen", () => {
  const show = sampleShow();
  const segment = segmentOf(show, 1, 2);
  const moment = momentOf(show, frameAt(show, at(segment, 0.5)));
  assert.deepEqual(moment, { time: Math.round(at(segment, 0.5)), pointIndex: 1, beatIndex: 2, snapshotId: 1, url: "http://localhost:4000/" });
});

test("a moment before an action happens carries the page as it was before it", () => {
  const show = sampleShow();
  const fill = segmentOf(show, 1, 3);
  const before = momentOf(show, frameAt(show, at(fill, SWAP_AT / 2)));
  assert.equal(before.snapshotId, 1);
  assert.equal(before.url, "http://localhost:4000/");
  const after = momentOf(show, frameAt(show, at(fill, (1 + SWAP_AT) / 2)));
  assert.equal(after.snapshotId, 2);
  assert.equal(after.url, "http://localhost:4000/?name=Ann");
});

test("a moment before the first action has no page when there was none", () => {
  const show = sampleShow();
  const open = segmentOf(show, 0, 0);
  const moment = momentOf(show, frameAt(show, at(open, 0.1)));
  assert.equal(moment.pointIndex, 0);
  assert.equal(moment.beatIndex, 0);
  assert.equal(moment.snapshotId, null);
  assert.equal(moment.url, null);
});

test("a moment with only a diagram on screen has no page", () => {
  const show = sampleShow();
  const diagram = segmentOf(show, 2, 0);
  const frame = frameAt(show, at(diagram, 0.5));
  const moment = momentOf(show, frame);
  assert.equal(moment.pointIndex, 2);
  assert.equal(moment.snapshotId, frame.picture?.snapshotId ?? null);
  assert.equal(moment.url, frame.picture?.url ?? null);
});

test("the time is whole milliseconds inside the show", () => {
  const show = sampleShow();
  const end = momentOf(show, frameAt(show, show.timeline.duration));
  assert.equal(end.time, Math.floor(show.timeline.duration));
  const fraction = momentOf(show, frameAt(show, 1234.6));
  assert.equal(fraction.time, 1235);
});

test("names the point a moment is in the way the chapters do", () => {
  const show = sampleShow();
  assert.deepEqual(placeOf(show, 1), { number: 2, title: "Vote" });
  assert.deepEqual(placeOf(show, 7), { number: null, title: "" });
});
