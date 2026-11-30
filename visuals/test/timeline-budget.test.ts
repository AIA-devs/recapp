import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { estimateMeasure } from "../src/render/measure.js";
import { timelineSizeInLabels } from "../src/templates/timeline/budget.js";
import { barRange, BOX, computeTimelineLayout, placeText, spanTextWidth, U } from "../src/templates/timeline/layout.js";
import { assignLines } from "../src/templates/timeline/lines.js";
import { durationText } from "../src/templates/timeline/numbers.js";
import type { TimelineScene } from "../src/templates/timeline/types.js";
import { clone, example, type Json } from "./helpers.js";
import { timelineBase, timelineEngine } from "./timeline-fixtures.js";

function scene(input: Json): TimelineScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as unknown as TimelineScene;
}

describe("the size at \"all\" (section 7, SPEC 3.9)", () => {
  it("timeline-parallel-requests, by hand", () => {
    const size = timelineSizeInLabels(scene(example("timeline-parallel-requests")));
    expect(size.labelColumn).toBeCloseTo(0.55 * 19 + 2.4);
    expect(size.width).toBeCloseTo(2.4 + 12.85 + 1.2 + 60);
    expect([...size.lanes.values()].map((lane) => lane.lines)).toEqual([1, 1, 1, 2]);
    expect(size.globalLines).toBe(1);
    expect(size.above).toBeCloseTo(1.3 + 1.6 + 1.3);
    expect(size.height).toBeCloseTo(2.4 + 4.2 + 3 * 4.1 + (1.3 * 2 + 1.6 + 1.2));
    expect(size.pictureWidth).toBeCloseTo(76.45 + 6.2);
    expect(size.pictureHeight).toBeCloseTo(24.3 + 6.0 + 2.9);
  });

  it("timeline-nightly-jobs, by hand: hidden groups and their lanes are counted", () => {
    const size = timelineSizeInLabels(scene(example("timeline-nightly-jobs")));
    expect(size.labelColumn).toBeCloseTo(0.55 * 14 + 2.4);
    expect(size.groups).toBeCloseTo(5);
    expect(size.height).toBeCloseTo(2.4 + 4.2 + 6 * 4.1 + 5);
    expect(size.pictureHeight).toBeCloseTo(36.2 + 6 + 2.9);
  });

  it("the label column counts a lane's label with its longest badge, and its sublabel, at their longest", () => {
    const input = timelineBase();
    input["steps"] = [{ set: { worker: { badge: "overloaded", label: "Workers" } } }, {}, {}, {}];
    expect(timelineSizeInLabels(scene(input)).labelColumn).toBeCloseTo(0.55 * "Workers overloaded".length + 2.4);
  });

  it("no now line: no row for its tab; no title: no room for it", () => {
    const size = timelineSizeInLabels(scene(timelineBase()));
    expect(size.above).toBeCloseTo(1.3 + 1.3);
    expect(size.titleRoom).toBe(0);
    const titled = timelineBase();
    titled["steps"] = [{ title: "x".repeat(61), now: 5 }, {}, {}, {}];
    const size2 = timelineSizeInLabels(scene(titled));
    expect(size2.titleRoom).toBe(4.5);
    expect(size2.above).toBeCloseTo(1.3 + 1.6 + 1.3);
  });

  it("texts that stand close together stack on more lines; their extent covers every place a time action moves them", () => {
    const input: Json = {
      version: 1,
      template: "timeline",
      title: "Close spans",
      unit: "ms",
      lanes: [{ id: "a", label: "A" }],
      spans: [
        { id: "s1", lane: "a", label: "x".repeat(30), start: 0, end: 10 },
        { id: "s2", lane: "a", label: "y".repeat(30), start: 10, end: 20 },
        { id: "s3", lane: "a", label: "z".repeat(30), start: 20, end: 30 },
      ],
      steps: [{}, {}, {}, {}],
    };
    expect([...timelineSizeInLabels(scene(input)).lanes.values()][0]?.lines).toBe(2);
    const short = clone(input);
    for (const span of short["spans"] as Json[]) span["label"] = "ab";
    expect([...timelineSizeInLabels(scene(short)).lanes.values()][0]?.lines).toBe(1);
    const moved = clone(short);
    (moved["spans"] as Json[]).push({ id: "far", lane: "a", label: "ab", start: 100, end: 110 });
    moved["steps"] = [{}, { times: { s3: { start: 25, end: 30 }, far: { start: 50, end: 60 } } }, {}, {}];
    expect([...timelineSizeInLabels(scene(moved)).lanes.values()][0]?.lines).toBe(2);
  });

  it("the greedy rule: texts in order of their left end, ties in array order, each on the first line where it fits", () => {
    expect(assignLines([{ left: 0, right: 10 }, { left: 5, right: 15 }, { left: 12, right: 20 }, { left: 0, right: 3 }])).toEqual([0, 1, 0, 1]);
    expect(assignLines([{ left: 0, right: 10 }, { left: 10, right: 20 }])).toEqual([0, 0]);
    expect(assignLines([])).toEqual([]);
  });

  it("a scene within the recommended limits stays within the budget", () => {
    const input: Json = {
      version: 1,
      template: "timeline",
      title: "Eight lanes",
      unit: "ms",
      groups: [
        { id: "g1", label: "First" },
        { id: "g2", label: "Second" },
        { id: "g3", label: "Third" },
      ],
      lanes: Array.from({ length: 8 }, (_, i) => ({ id: `l${String(i)}`, label: `GET /lane-${String(i)}`, sublabel: "what it does", group: `g${String(1 + Math.floor(i / 3))}` })),
      spans: Array.from({ length: 16 }, (_, i) => ({ id: `s${String(i)}`, lane: `l${String(i % 8)}`, label: "work", start: Math.floor(i / 8) * 500 + (i % 8) * 20, end: Math.floor(i / 8) * 500 + (i % 8) * 20 + 300 })),
      events: Array.from({ length: 6 }, (_, i) => ({ id: `e${String(i)}`, label: "moment", time: 150 * i + 50, ...(i % 2 === 0 ? { lane: `l${String(i)}` } : {}) })),
      steps: [{ now: 0 }, { now: 400 }, { now: 900 }, {}],
    };
    const result = validateScene(input);
    expect(result.ok).toBe(true);
    expect(result.warnings.filter((w) => w.message.includes("label sizes"))).toEqual([]);
  });
});

describe("the drawn layout (section 7)", () => {
  const nightly = timelineEngine(example("timeline-nightly-jobs"));
  const requests = timelineEngine(example("timeline-parallel-requests"));

  it("the axis is 60 label sizes long in a narrow or a 16:9 container, and longer, never shorter, in a wide one", () => {
    for (const aspect of [0.5, 1, 16 / 9]) expect(computeTimelineLayout(requests.model, estimateMeasure, aspect).length).toBe(60 * U);
    const wide = computeTimelineLayout(requests.model, estimateMeasure, 4);
    expect(wide.length).toBeGreaterThan(60 * U);
  });

  it("the axis runs along the top above every lane; lanes follow in order, groups frame their lanes", () => {
    const layout = computeTimelineLayout(nightly.model, estimateMeasure, 16 / 9);
    const tops = nightly.model.lanes.map((id) => layout.lanes.get(id)?.top ?? -1);
    expect(tops.every((top, i) => top >= layout.axisY && (i === 0 || top > (tops[i - 1] ?? Infinity)))).toBe(true);
    const after = layout.groups.get("after")?.rect;
    const lane = layout.lanes.get("a-report");
    expect(after && lane && lane.top >= after.y && lane.top + lane.height <= after.y + after.height + BOX.frameGap + 0.01).toBe(true);
    expect(layout.ticks.map((tick) => tick.label)).toEqual(["01:00", "02:00", "03:00", "04:00", "05:00", "06:00", "07:00"]);
    expect(layout.ticks[6]?.x).toBeCloseTo(layout.x0 + layout.length);
  });

  it("texts on one line of a lane never overlap, and every place a text takes lies inside its reserved extent", () => {
    for (const engine of [nightly, requests]) {
      const layout = computeTimelineLayout(engine.model, estimateMeasure, 16 / 9);
      const boxes = [...layout.texts.values()];
      for (const a of boxes) {
        for (const b of boxes) {
          if (a === b || a.lane !== b.lane || a.line !== b.line) continue;
          expect(a.extent.right <= b.extent.left || b.extent.right <= a.extent.left).toBe(true);
        }
      }
      for (const id of engine.model.spans) {
        const box = layout.texts.get(id);
        if (!box) throw new Error(id);
        for (let step = -1; step < engine.stepCount; step++) {
          const time = engine.model.lasting(step).spans.get(id);
          const object = engine.state(step).objects.get(id);
          if (!time || !object) continue;
          const width = spanTextWidth({ label: object.label, duration: durationText(time.start, time.end, engine.model.unit), badge: object.badge, marked: object.mark !== null }, estimateMeasure);
          const bar = barRange(layout, time.start, time.end);
          const left = placeText((bar.left + bar.right) / 2, width, layout.textLeft, layout.textRight);
          expect(left).toBeGreaterThanOrEqual(box.extent.left - 0.01);
          expect(left + width).toBeLessThanOrEqual(box.extent.right + 0.01);
        }
      }
    }
  });

  it("a span narrower than 4 px is drawn 4 px wide from its start", () => {
    const layout = computeTimelineLayout(requests.model, estimateMeasure, 16 / 9);
    const range = barRange(layout, 100, 100.5);
    expect(range.right - range.left).toBe(BOX.barMin);
  });

  it("the drawn picture stays close to the estimate, in label sizes", () => {
    for (const engine of [nightly, requests]) {
      const layout = computeTimelineLayout(engine.model, estimateMeasure, 16 / 9);
      const size = timelineSizeInLabels(engine.scene);
      expect(Math.abs(layout.bounds.height / U - size.height)).toBeLessThan(1);
      expect(Math.abs(layout.bounds.width / U - size.width)).toBeLessThan(8);
    }
  });
});
