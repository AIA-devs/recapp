import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Point, type PointScene, type Presentation, type Snapshot } from "../presentation.js";
import { aheadScene, keepAhead } from "./ahead.js";
import { showOf } from "./frame.js";
import { DIAGRAM, say, segmentOf } from "./testing.js";

const none = { kind: "none", source: "", caption: "" } as const;
const open: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };
const show = (step: number): Beat => ({ kind: "show", text: `Step ${step + 1}`, action: "", find: "", role: "", query: "", value: "", step });
const scene: PointScene = { visual: { template: "flow", data: { title: "Limit", nodes: [] }, steps: [{}, {}] }, stepMs: [800, 800] };
const other: PointScene = { visual: { template: "flow", data: { title: "Later", nodes: [] }, steps: [{}] }, stepMs: [800] };
const page: Snapshot = { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null };

function drawn(title: string, drawing: PointScene, extra: Beat[] = []): Point {
  return { title, relatesTo: [1], beats: [...extra, say("It goes this way."), show(0), show(1)], visual: { kind: "mermaid", source: DIAGRAM, caption: "" }, template: "flow", scene: drawing };
}

function showWith(points: Point[]) {
  const presentation: Presentation = { points };
  return showOf({ presentation, timeline: buildTimeline(presentation, [page], []), snapshots: [page], failures: [] });
}

const played = showWith([
  { title: "Open", relatesTo: [1], beats: [open, say("Here is the board, as the change left it.")], visual: none },
  drawn("How", scene),
  drawn("Then", other, [open]),
  { title: "End", relatesTo: [1], beats: [say("That is all.")], visual: none },
]);

function lastBeat(pointIndex: number) {
  const segment = played.timeline.segments.filter((candidate) => candidate.pointIndex === pointIndex).at(-1);
  assert.ok(segment);
  return segment;
}

test("the next point's visual is mounted ahead in the pause before it, the very object the stage will mount", () => {
  const ahead = aheadScene(played, lastBeat(0).end + 10);
  assert.equal(ahead?.pointIndex, 1);
  assert.equal(ahead?.visual, scene.visual, "so its check is remembered");
  assert.equal(ahead?.layout, "diagram");
  assert.equal(aheadScene(played, lastBeat(1).end + 10)?.layout, "browser", "with the layout the next point will have");
});

test("not while a beat plays: a sentence, an action, or a step of the visual on the stage", () => {
  assert.equal(aheadScene(played, segmentOf(played, 0, 1).end - 10), null);
  assert.equal(aheadScene(played, segmentOf(played, 0, 0).start + 100), null);
  assert.equal(aheadScene(played, segmentOf(played, 1, 1).start + 100), null);
});

test("nothing when the next point has no visual, and nothing after the last point", () => {
  assert.equal(aheadScene(played, lastBeat(2).end + 10), null);
  assert.equal(aheadScene(played, lastBeat(3).end + 10), null);
});

test("a drawing mounted ahead is kept through the point before it and its own, and dropped elsewhere", () => {
  assert.equal(keepAhead(played, 1, segmentOf(played, 0, 0).start + 10), true);
  assert.equal(keepAhead(played, 1, segmentOf(played, 1, 0).start + 10), true);
  assert.equal(keepAhead(played, 1, segmentOf(played, 3, 0).start + 10), false);
});
