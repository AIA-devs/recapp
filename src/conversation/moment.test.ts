import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { frameAt, showOf } from "../player/frame.js";
import { at, sampleShow, say, segmentOf } from "../player/testing.js";
import { swapTime } from "../player/timeline.js";
import { insideOf, momentOf, placeOf, withChoices } from "./moment.js";

test("a moment on a line of narration carries the snapshot on screen", () => {
  const show = sampleShow();
  const segment = segmentOf(show, 1, 2);
  const moment = momentOf(show, frameAt(show, at(segment, 0.5)));
  assert.deepEqual(moment, { time: Math.round(at(segment, 0.5)), pointIndex: 1, beatIndex: 2, snapshotId: 1, url: "http://localhost:4000/" });
});

test("a moment before an action happens carries the page as it was before it", () => {
  const show = sampleShow();
  const fill = segmentOf(show, 1, 3);
  const swap = swapTime(show.points, fill);
  const before = momentOf(show, frameAt(show, (fill.start + swap) / 2));
  assert.equal(before.snapshotId, 1);
  assert.equal(before.url, "http://localhost:4000/");
  const after = momentOf(show, frameAt(show, (swap + fill.end) / 2));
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

test("a moment beside a diagram carries the page still on screen", () => {
  const show = sampleShow();
  const diagram = segmentOf(show, 2, 0);
  const moment = momentOf(show, frameAt(show, at(diagram, 0.5)));
  assert.equal(moment.pointIndex, 2);
  assert.equal(moment.beatIndex, 0);
  assert.equal(moment.snapshotId, 2);
  assert.equal(moment.url, "http://localhost:4000/?name=Ann");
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

test("a moment carries the element selected in the visual on screen, and only then", () => {
  const presentation: Presentation = {
    points: [
      {
        title: "Limit",
        relatesTo: [1],
        beats: [say("Look."), { kind: "show", text: "Refused", action: "", find: "", role: "", query: "", value: "", step: 0 }],
        visual: { kind: "none", source: "", caption: "" },
        scene: { visual: { template: "flow", data: {}, steps: [{}] }, stepMs: [800] },
      },
    ],
  };
  const drawn = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  const selected = { id: "limit", label: "Rate limit", type: "node", text: "The viewer selected 1 object." };
  const frame = frameAt(drawn, 2000);
  assert.deepEqual(momentOf(drawn, frame, selected), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null, selected });
  assert.equal("selected" in momentOf(drawn, frame), false);
  const plain = sampleShow();
  assert.equal("selected" in momentOf(plain, frameAt(plain, 100), selected), false);
  const inside = { openPath: [{ id: "api", label: "Orders API" }, { id: "queue", label: "Queue" }], byViewer: true };
  assert.deepEqual(momentOf(drawn, frame, selected, inside), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null, openPath: ["api", "queue"], selected });
  assert.deepEqual(momentOf(drawn, frame, null, inside).openPath, ["api", "queue"]);
  assert.equal("selected" in momentOf(drawn, frame, null, inside), false);
  assert.equal("openPath" in momentOf(drawn, frame, selected, { openPath: [], byViewer: false }), false);
  assert.equal("openPath" in momentOf(plain, frameAt(plain, 100), null, inside), false);
});

test("a question asked while the page has the stage is about the page, not about what was selected or opened in the diagram behind it", () => {
  const presentation: Presentation = {
    points: [
      {
        title: "Limit",
        relatesTo: [1],
        beats: [say("Look."), { kind: "show", text: "Refused", action: "", find: "", role: "", query: "", value: "", step: 0 }],
        visual: { kind: "none", source: "", caption: "" },
        scene: { visual: { template: "flow", data: {}, steps: [{}] }, stepMs: [800] },
      },
    ],
  };
  const drawn = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  const selected = { id: "limit", label: "Rate limit", type: "node", text: "The viewer selected 1 object." };
  const inside = { openPath: [{ id: "api", label: "Orders API" }], byViewer: true };
  const frame = frameAt(drawn, 2000);
  assert.deepEqual(momentOf(drawn, frame, selected, inside, "browser"), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null });
  assert.deepEqual(momentOf(drawn, frame, selected, inside, "diagram"), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null, openPath: ["api"], selected });
  assert.deepEqual(momentOf(drawn, frame, selected, inside, "browser", true), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null, onPage: true }, "the viewer is in the page they used");
  assert.deepEqual(momentOf(drawn, frame, selected, inside, "diagram", true), { time: 2000, pointIndex: 0, beatIndex: 1, snapshotId: null, url: null, openPath: ["api"], selected }, "back on the diagram with the page still changed, the question is about the diagram");
});

test("names in a few words where in the visual the viewer has opened", () => {
  const inApi = { openPath: [{ id: "api", label: "Orders API" }], byViewer: true };
  assert.equal(insideOf(null), null);
  assert.equal(insideOf(inApi), "inside Orders API");
  assert.equal(insideOf({ openPath: [...inApi.openPath, { id: "queue", label: "Queue" }], byViewer: false }), "inside Orders API › Queue");
  assert.equal(insideOf({ openPath: [], byViewer: false }), null);
});

test("a question keeps the moment where typing began and takes what is chosen in it when it is sent", () => {
  const build = { id: "build", label: "Build", type: "stage", text: "The viewer selected 1 object." };
  const began = { time: 98_000, pointIndex: 2, beatIndex: 1, snapshotId: 4, url: "http://localhost:4870/" };
  const later = { ...began, time: 99_000, beatIndex: 2, snapshotId: 5 };
  assert.deepEqual(withChoices(began, { ...later, selected: build }), { ...began, selected: build }, "an element selected after typing began goes with the question");
  assert.deepEqual(withChoices({ ...began, selected: build }, later), began, "a selection cleared before sending is not sent");
  assert.deepEqual(withChoices({ ...began, openPath: ["api"] }, { ...later, openPath: ["api", "queue"], selected: build }), { ...began, openPath: ["api", "queue"], selected: build });
  assert.deepEqual(withChoices({ ...began, onPage: true }, { ...later, selected: build }), { ...began, selected: build }, "back on the diagram, the question is about the diagram");
  assert.deepEqual(withChoices({ ...began, selected: build, onPage: true }, { ...later, pointIndex: 3, selected: build }), { ...began, onPage: true }, "what is chosen at another point does not go with a question about this one");
  assert.deepEqual(withChoices({ ...began, selected: build, openPath: ["api"] }, null), began);
});
