import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Point, type PointScene, type Presentation, type Snapshot } from "../presentation.js";
import { diagramOf, frameAt, showOf, type SceneFrame } from "./frame.js";
import { at, DIAGRAM, say, segmentOf } from "./testing.js";
import { placeReportOf, PLAY_WINDOW_MS, selectedElementOf, selectionAfter, selectionReportOf, VisualPlace, VisualSelection, visualMove, visualStepAt } from "./visual.js";

const show = (step: number): Beat => ({ kind: "show", text: `Step ${step + 1}`, action: "", find: "", role: "", query: "", value: "", step });
const open: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };
const scene: PointScene = { visual: { template: "flow", data: { title: "Limit", nodes: [] }, steps: [{}, {}, {}] }, stepMs: [2400, 800, 3600] };
const none = { kind: "none", source: "", caption: "" } as const;

function drawnPoint(extra: Beat[] = []): Point {
  return {
    title: "Limit",
    relatesTo: [1],
    beats: [...extra, say("Ideas are limited."), show(0), say("Three go through."), show(1), show(2), say("The fourth is refused.")],
    visual: { kind: "mermaid", source: DIAGRAM, caption: "Fallback" },
    template: "flow",
    scene,
  };
}

function showWith(points: Point[], snapshots: Snapshot[] = []) {
  const presentation: Presentation = { points };
  return showOf({ presentation, timeline: buildTimeline(presentation, snapshots, []), snapshots, failures: [] });
}

const page: Snapshot = { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null };

test("the visual is current from its point's first beat, at step -1 until the first show beat", () => {
  const played = showWith([drawnPoint(), { title: "After", relatesTo: [1], beats: [say("Done.")], visual: none }]);
  const first = frameAt(played, 0);
  assert.equal(first.scene?.pointIndex, 0);
  assert.equal(first.scene?.step, -1);
  assert.equal(first.scene?.since, 0);
  const second = segmentOf(played, 0, 1);
  assert.equal(frameAt(played, at(second, 0.5)).scene?.step, 0);
  assert.equal(frameAt(played, at(second, 0.5)).scene?.since, second.start);
  const after = segmentOf(played, 0, 2);
  assert.equal(frameAt(played, at(after, 0.5)).scene?.since, second.start);
  assert.equal(frameAt(played, at(segmentOf(played, 0, 4), 0.1)).scene?.step, 2);
  assert.equal(frameAt(played, at(segmentOf(played, 1, 0), 0.5)).scene, null);
});

test("a show beat is captioned like an action and its point shows the visual instead of the diagram", () => {
  const played = showWith([drawnPoint()]);
  const frame = frameAt(played, at(segmentOf(played, 0, 1), 0.5));
  assert.equal(frame.caption, "Step 1");
  assert.equal(frame.acting, false);
  assert.equal(played.cues.find((cue) => cue.text === "Step 1")?.acting, true);
  assert.equal(frame.diagram, null);
  assert.equal(diagramOf(drawnPoint(), 0), null);
  assert.ok(diagramOf({ ...drawnPoint(), scene: null }, 0));
});

test("a point with a picture and nothing to click shows the picture alone, for visuals and diagrams alike", () => {
  const alone = showWith([drawnPoint()]);
  assert.equal(frameAt(alone, 100).layout, "diagram");
  assert.equal(frameAt(alone, 100).mixed, false);
  const later = showWith([{ title: "Page", relatesTo: [1], beats: [open], visual: none }, drawnPoint()], [page]);
  assert.equal(frameAt(later, at(segmentOf(later, 1, 0), 0.5)).layout, "diagram");
  assert.equal(frameAt(later, at(segmentOf(later, 0, 0), 0.9)).layout, "browser");
  assert.equal(frameAt(later, at(segmentOf(later, 0, 0), 0.9)).mixed, false);
  const diagramAfterPage = showWith([{ title: "Page", relatesTo: [1], beats: [open], visual: none }, { ...drawnPoint(), scene: null }], [page]);
  assert.equal(frameAt(diagramAfterPage, at(segmentOf(diagramAfterPage, 1, 0), 0.5)).layout, "diagram");
});

test("in a point with actions and a visual, the stage has the page from an action and the visual from a show beat, never both", () => {
  const point: Point = {
    title: "Limit",
    relatesTo: [1],
    beats: [say("Here is the board."), open, say("It opened."), show(0), say("One goes through."), open, say("Back on the page."), show(1), say("Done.")],
    visual: { kind: "mermaid", source: DIAGRAM, caption: "Fallback" },
    template: "flow",
    scene,
  };
  const snapshots: Snapshot[] = [{ ...page, beatIndex: 1 }, { ...page, id: 1, beatIndex: 5 }];
  const played = showWith([point], snapshots);
  const layoutAt = (beatIndex: number, progress = 0.5) => frameAt(played, at(segmentOf(played, 0, beatIndex), progress));
  assert.equal(layoutAt(0).layout, "browser");
  assert.equal(layoutAt(0).mixed, true);
  assert.equal(layoutAt(1).layout, "browser");
  assert.equal(layoutAt(2).layout, "browser");
  assert.equal(layoutAt(3, 0).layout, "diagram");
  assert.equal(layoutAt(3).scene?.step, 0);
  assert.equal(layoutAt(4).layout, "diagram");
  assert.equal(layoutAt(5, 0).layout, "browser");
  assert.equal(layoutAt(5).scene?.step, 0);
  assert.equal(layoutAt(6).layout, "browser");
  assert.equal(layoutAt(7).layout, "diagram");
  assert.equal(layoutAt(8, 0.99).layout, "diagram");
  assert.equal(frameAt(played, played.timeline.duration).layout, "diagram");
  assert.equal(frameAt(played, at(segmentOf(played, 0, 4), 0.5)).picture?.snapshotId, 0);
});

test("a point that opens with a show beat or says something before it starts on the visual", () => {
  const first = showWith([drawnPoint([open])], [{ ...page, beatIndex: 0 }]);
  assert.equal(frameAt(first, 0).layout, "browser");
  const opening: Point = { ...drawnPoint(), beats: [say("Look at this."), show(0), open, say("On the page.")] };
  const played = showWith([opening], [{ ...page, beatIndex: 2 }]);
  assert.equal(frameAt(played, 0).layout, "diagram");
  assert.equal(frameAt(played, at(segmentOf(played, 0, 1), 0.5)).layout, "diagram");
  assert.equal(frameAt(played, at(segmentOf(played, 0, 3), 0.5)).layout, "browser");
});

test("a diagram with actions and no show beat is on the stage until the first action", () => {
  const point: Point = { ...drawnPoint(), scene: null, beats: [say("How it works."), open, say("On the page.")] };
  const played = showWith([point], [{ ...page, beatIndex: 1 }]);
  assert.equal(frameAt(played, 0).layout, "diagram");
  assert.equal(frameAt(played, at(segmentOf(played, 0, 1), 0.5)).layout, "browser");
  assert.equal(frameAt(played, at(segmentOf(played, 0, 2), 0.5)).layout, "browser");
});

test("a point that follows one on the visual starts on its own opening", () => {
  const played = showWith([drawnPoint(), { ...drawnPoint([open]), beats: [say("Next."), open, show(0)] }], [{ ...page, pointIndex: 1, beatIndex: 1 }]);
  assert.equal(frameAt(played, at(segmentOf(played, 0, 5), 0.5)).layout, "diagram");
  assert.equal(frameAt(played, at(segmentOf(played, 1, 0), 0.5)).layout, "browser");
});

test("seeking anywhere names the step of that moment, forwards and backwards", () => {
  const played = showWith([{ title: "Page", relatesTo: [1], beats: [say("Hello")], visual: none }, drawnPoint()]);
  const { timeline } = played;
  const moments = [
    at(segmentOf(played, 1, 4), 0.9),
    at(segmentOf(played, 0, 0), 0.5),
    at(segmentOf(played, 1, 2), 0.3),
    at(segmentOf(played, 1, 0), 0.5),
    at(segmentOf(played, 1, 5), 0.5),
  ];
  assert.deepEqual(
    moments.map((time) => visualStepAt(timeline, time)),
    [2, null, 0, -1, 2],
  );
});

function frameOf(step: number, since: number): SceneFrame {
  return { pointIndex: 1, scene, step, since };
}

test("playing into a show beat plays its step, and nothing else animates", () => {
  assert.deepEqual(visualMove(-1, frameOf(0, 5000), 5016, true), { step: 0, animate: true });
  assert.deepEqual(visualMove(0, frameOf(1, 9000), 9000 + PLAY_WINDOW_MS, true), { step: 1, animate: true });
  assert.equal(visualMove(1, frameOf(1, 9000), 12000, true), null);
  assert.deepEqual(visualMove(0, frameOf(2, 9000), 9100, true), { step: 2, animate: true });
});

test("a seek puts the visual at the step of the moment at once", () => {
  assert.deepEqual(visualMove(-1, frameOf(2, 9000), 11000, true), { step: 2, animate: false });
  assert.deepEqual(visualMove(2, frameOf(0, 5000), 6000, true), { step: 0, animate: false });
  assert.deepEqual(visualMove(2, frameOf(-1, 3000), 3010, true), { step: -1, animate: false });
  assert.deepEqual(visualMove(0, frameOf(1, 9000), 9010, false), { step: 1, animate: false });
  assert.deepEqual(visualMove(2, frameOf(1, 9000), 9010, true), { step: 1, animate: false });
});

test("a seek while paused draws the step settled again, even when the step stays the same", () => {
  assert.deepEqual(visualMove(1, frameOf(1, 9000), 12000, false, true), { step: 1, animate: false });
  assert.equal(visualMove(1, frameOf(1, 9000), 12000, false, false), null);
  assert.equal(visualMove(1, frameOf(1, 9000), 12000, true, true), null);
});

test("a selection belongs to the point whose visual it was made in", () => {
  const selection = new VisualSelection();
  let changes = 0;
  const stop = selection.subscribe(() => changes++);
  const element = { id: "limit", label: "Rate limit", type: "node", text: "The viewer selected 1 object." };
  selection.set(2, element);
  assert.deepEqual(selection.at(2), element);
  assert.equal(selection.at(1), null);
  selection.clear(1);
  assert.deepEqual(selection.at(2), element);
  selection.clear(2);
  assert.equal(selection.at(2), null);
  stop();
  selection.set(2, element);
  assert.equal(changes, 2);
});

test("a selected element from the page is kept only with all its fields, cut to size", () => {
  assert.deepEqual(selectedElementOf({ id: "db", label: "Store", type: "node", text: "x".repeat(5000), payload: {} }), {
    id: "db",
    label: "Store",
    type: "node",
    text: "x".repeat(4000),
  });
  assert.equal(selectedElementOf({ id: "db", label: "Store", type: "node" }), null);
  assert.equal(selectedElementOf({ id: "", label: "", type: "", text: "" }), null);
  assert.equal(selectedElementOf("db"), null);
});

test("every report of the selection replaces what is kept with what the picture shows now", () => {
  const opened = { id: "api", label: "Orders API", type: "node", text: "The picture is opened to show what is inside \"Orders API\"." };
  const outside = selectionReportOf({ openPath: [], items: [{ id: "api", label: "Orders API", type: "node", relations: [] }], text: "The viewer selected 1 object." });
  assert.deepEqual(selectionAfter(opened, outside), { id: "api", label: "Orders API", type: "node", text: "The viewer selected 1 object." });
  const two = selectionReportOf({ openPath: ["api"], items: [{ id: "queue", label: "Queue", type: "node" }, { id: "api", label: "Orders API", type: "node" }], text: "Two objects." });
  assert.equal(selectionAfter(opened, two)?.id, "api");
  assert.equal(selectionAfter(null, two)?.id, "queue");
  const shrunk = selectionReportOf({ openPath: [], items: [{ id: "mailer", label: "Mailer", type: "node" }], text: "Mailer." });
  assert.deepEqual(selectionAfter(opened, shrunk), { id: "mailer", label: "Mailer", type: "node", text: "Mailer." });
  assert.equal(selectionAfter(opened, null), null);
  assert.equal(selectionAfter(opened, selectionReportOf({ items: [], openPath: [], text: "" })), null);
});

test("a report of the selection from the library is read field by field", () => {
  assert.equal(selectionReportOf(null), null);
  assert.deepEqual(selectionReportOf({ items: [{ id: "a", label: "A", type: "node" }, { id: 3 }, null], openPath: ["x", 4, ""], text: "y".repeat(5000) }), {
    items: [{ id: "a", label: "A", type: "node" }],
    openPath: ["x"],
    text: "y".repeat(4000),
  });
  assert.deepEqual(selectionReportOf({}), { items: [], openPath: [], text: "" });
});

test("the place in the visual belongs to its point, like the selection", () => {
  const place = new VisualPlace();
  let changes = 0;
  place.subscribe(() => changes++);
  const inside = { openPath: [{ id: "api", label: "Orders API" }], byViewer: true };
  place.set(1, inside);
  assert.deepEqual(place.at(1), inside);
  assert.equal(place.at(0), null);
  place.clear(0);
  assert.deepEqual(place.at(1), inside);
  place.clear();
  assert.equal(place.at(1), null);
  assert.equal(changes, 2);
});

test("a place from the library is read field by field, and no open node is no place", () => {
  assert.deepEqual(placeReportOf({ sceneId: "s", step: 2, openPath: [{ id: "api", label: "Orders API" }, { id: "queue" }, { label: "x" }, "db"], byViewer: true, text: "Inside." }), {
    openPath: [
      { id: "api", label: "Orders API" },
      { id: "queue", label: "queue" },
      { id: "db", label: "db" },
    ],
    byViewer: true,
  });
  assert.deepEqual(placeReportOf({ openPath: [{ id: "api", label: "Orders API" }] }), { openPath: [{ id: "api", label: "Orders API" }], byViewer: false });
  assert.equal(placeReportOf({ openPath: [], byViewer: true }), null);
  assert.equal(placeReportOf(null), null);
  assert.equal(placeReportOf("api"), null);
});
