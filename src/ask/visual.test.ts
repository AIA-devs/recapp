import assert from "node:assert/strict";
import { test } from "node:test";
import { visualRecap } from "./testing.js";
import type { Moment } from "./types.js";
import { elementsOf, libraryDescribe, pointingTime, showVisuals, type Describe, type ShowVisual } from "./visual.js";

async function describe(): Promise<Describe> {
  const found = await libraryDescribe();
  assert.ok(found, "the visuals bundle gives describeElement");
  return found;
}

async function visuals(): Promise<{ recap: ReturnType<typeof visualRecap>; all: ShowVisual[] }> {
  const recap = visualRecap();
  return { recap, all: showVisuals(recap.presentation, await describe()) };
}

const element = (visual: ShowVisual | undefined, id: string) => visual?.elements.find((candidate) => candidate.id === id);

test("lists the elements of every visual of the show with what the library says they are", async () => {
  const { all } = await visuals();
  assert.deepEqual(
    all.map((visual) => [visual.pointIndex, visual.title, visual.template]),
    [
      [1, "Taking a vote back", "flow"],
      [2, "Who is told", "flow"],
    ],
  );
  assert.deepEqual(
    all[0]?.elements.map(({ id, type, kind, label }) => ({ id, type, kind, label })),
    [
      { id: "board", type: "node", kind: "client", label: "Idea board" },
      { id: "api", type: "node", kind: "service", label: "Votes API" },
      { id: "limit", type: "node", kind: "function", label: "Rate limit" },
      { id: "store", type: "node", kind: "database", label: "votes.json" },
      { id: "limit->store", type: "edge", kind: null, label: "Rate limit → votes.json" },
      { id: "mail", type: "node", kind: "worker", label: "Mailer" },
      { id: "board->api", type: "edge", kind: null, label: "vote" },
      { id: "notify", type: "edge", kind: null, label: "notify" },
      { id: "server", type: "group", kind: null, label: "Server" },
    ],
  );
  assert.deepEqual(all[1]?.elements.map((found) => found.id), ["mail", "inbox", "mail->inbox"]);
});

test("knows at which steps the picture can point at an element, and where it is dimmed", async () => {
  const { all } = await visuals();
  const votes = all[0];
  assert.deepEqual(element(votes, "limit")?.steps, [-1, 0, 1, 2], "an inner element is reached by opening its node");
  assert.deepEqual(element(votes, "api")?.steps, [-1, 0, 1, 2]);
  assert.deepEqual(element(votes, "mail")?.steps, [-1, 0, 2], "nothing outside the node the step has open can be pointed at");
  assert.deepEqual(element(votes, "board")?.steps, [-1, 0, 2]);
  assert.deepEqual(element(votes, "mail")?.dimmed, [0, 2]);
  assert.deepEqual(element(votes, "board")?.dimmed, [2]);
  assert.deepEqual(element(votes, "api")?.dimmed, []);
});

test("gives no elements for a visual the library cannot describe, and none without the library", async () => {
  const recap = visualRecap();
  assert.deepEqual(showVisuals(recap.presentation, null), []);
  assert.deepEqual(showVisuals(null, await describe()), []);
  const nothing: Describe = () => null;
  assert.deepEqual(elementsOf({ template: "table", data: { tables: [{ id: "orders" }] }, steps: [{}] }, nothing), []);
  const throwing: Describe = () => {
    throw new Error("not a visual");
  };
  assert.deepEqual(elementsOf({ template: "flow", data: { nodes: [{ id: "a" }] }, steps: [{}] }, throwing), []);
  const sequence = visualRecap();
  const scene = sequence.presentation?.points[1]?.scene;
  assert.ok(scene);
  scene.visual = { template: "sequence", data: { title: "Login", participants: [{ id: "browser", label: "Browser" }, { id: "api", label: "API" }], messages: [{ id: "login", from: "browser", to: "api", label: "login" }] }, steps: [{}] };
  assert.deepEqual(showVisuals(sequence.presentation, await describe()).map((visual) => visual.pointIndex), [2]);
});

test("keeps the player where the question was asked when the picture can point there", async () => {
  const { recap, all } = await visuals();
  const votes = all[0] as ShowVisual;
  const segments = recap.timeline?.segments.filter((segment) => segment.pointIndex === 1) ?? [];
  const during = (step: number) => segments.find((segment) => segment.visualStep === step) ?? assert.fail(`no segment at step ${step}`);
  const at = (time: number): Moment => ({ time, pointIndex: 1, beatIndex: 0, snapshotId: null, url: null });
  const inside = during(1).start + 100;
  assert.equal(pointingTime(recap.timeline, votes, ["limit"], at(inside)), inside);
  assert.equal(pointingTime(recap.timeline, votes, ["api"], at(during(0).start + 50)), during(0).start + 50);
  assert.equal(pointingTime(recap.timeline, votes, ["board"], at(inside)), during(0).start, "leaves the step that has the node open for the nearest one that draws the element undimmed");
  assert.equal(pointingTime(recap.timeline, votes, ["server"], at(inside)), during(2).start, "of two steps as near, takes the later");
  assert.equal(pointingTime(recap.timeline, votes, ["mail"], at(inside)), during(-1).start, "goes further for a step where the element is not dimmed");
  assert.equal(pointingTime(recap.timeline, votes, ["mail", "limit"], at(inside)), during(-1).start, "and takes the step that can point at all of them");
});

test("brings the player to the visual of another point at its latest step that draws the element", async () => {
  const { recap, all } = await visuals();
  const asked: Moment = { time: 500, pointIndex: 0, beatIndex: 0, snapshotId: 0, url: null };
  const told = recap.timeline?.segments.find((segment) => segment.pointIndex === 2 && segment.visualStep === 0);
  const votes = recap.timeline?.segments.find((segment) => segment.pointIndex === 1 && segment.visualStep === 2);
  assert.ok(told && votes);
  assert.equal(pointingTime(recap.timeline, all[1] as ShowVisual, ["inbox"], asked), told.start);
  assert.equal(pointingTime(recap.timeline, all[0] as ShowVisual, ["api"], asked), votes.start);
  assert.equal(pointingTime(null, all[0] as ShowVisual, ["api"], asked), null);
});
