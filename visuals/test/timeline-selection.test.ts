import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example, type Json } from "./helpers.js";
import { agentChecks, click, described, describesEveryObject, order, rig, selected, spot, viewerChecks, viewerOf } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";

const requests = (): Json => example("timeline-parallel-requests");
const nightly = (): Json => example("timeline-nightly-jobs");

describe("timeline: payload and text of a span", () => {
  it("a span moved by times: its numbers, previous, progress, relations and sentences", () => {
    const { element, item } = described(requests(), "orders-call", 3);
    expect(item).toMatchObject({ id: "orders-call", type: "span", label: "orders", lane: "orders", start: 0, end: 300, duration: 300, previous: { start: 120, end: 420 }, unit: "ms", progress: "pending" });
    expect(item).not.toHaveProperty("clock");
    expect(Object.keys(item)).toEqual(["id", "type", "label", "lane", "start", "end", "duration", "previous", "unit", "progress", "state", "relations"]);
    expect(item.state).toMatchObject({ status: "idle", mark: "changed", emphasis: "focused" });
    expect(item.relations).toEqual([
      { role: "inside", id: "orders", label: "GET /orders" },
      { role: "overlaps", id: "me-call", label: "user", viaLabel: "GET /me" },
      { role: "overlaps", id: "stats-call", label: "stats", viaLabel: "GET /stats" },
    ]);
    expect(element.text).toContain('1. Span "orders" (id orders-call). Marked as changed. In focus.');
    expect(element.text).toContain("   From 0 to 300 ms, 300 ms long.");
    expect(element.text).toContain("   Before this step: from 120 to 420 ms.");
    expect(element.text).toContain("   Not started at the now line (0 ms).");
    expect(element.text).toContain("   Inside: GET /orders.");
    expect(element.text).toContain("   Overlaps: user (GET /me), stats (GET /stats).");
  });

  it("previous is there only at a step whose times names the span", () => {
    expect(described(requests(), "orders-call", 4).item).not.toHaveProperty("previous");
    expect(described(requests(), "orders-call", -1).item).not.toHaveProperty("previous");
    expect(described(requests(), "me-call", 3).item).not.toHaveProperty("previous");
  });

  it("progress follows the now line; without a now line it is null and no sentence says it", () => {
    expect(described(requests(), "orders-call", 1).item["progress"]).toBe("done");
    expect(described(requests(), "stats-call", 1).item["progress"]).toBe("pending");
    expect(described(requests(), "stats-call", 1).element.text).toContain("Not started at the now line (420 ms).");
    expect(described(requests(), "stats-call", 2).element.text).toContain("Done at the now line (900 ms).");
    const zero = described(requests(), "stats-call", 0);
    expect(zero.item["progress"]).toBeNull();
    expect(zero.element.text).not.toContain("now line");
  });

  it("with a clock: drawn times of day, and the sentences use them", () => {
    const { element, item } = described(nightly(), "a-report-run", 5);
    expect(item).toMatchObject({ start: 150, end: 255, duration: 105, previous: { start: 135, end: 240 }, unit: "min", clock: { start: "03:30", end: "05:15" }, progress: "done" });
    expect(item.state.badge).toBeNull();
    expect(element.text).toContain("   From 03:30 to 05:15, 105 min long.");
    expect(element.text).toContain("   Before this step: from 03:15 to 05:00.");
    expect(element.text).toContain("   Done at the now line (05:15).");
    expect(element.text).toContain("   Inside: Sales report.");
    expect(element.text).toContain('   Callout: "45 minutes before the traffic".');
  });

  it("after and before: the neighbours of the same lane that are drawn", () => {
    const scene: Json = {
      version: 1,
      template: "timeline",
      title: "One worker",
      unit: "s",
      lanes: [{ id: "w", label: "Worker" }, { id: "x", label: "Other" }],
      spans: [
        { id: "a", lane: "w", label: "first", start: 0, end: 2 },
        { id: "b", lane: "w", label: "second", start: 2, end: 5 },
        { id: "c", lane: "w", label: "third", start: 6, end: 8 },
        { id: "d", lane: "w", label: "hidden one", start: 9, end: 10, hidden: true },
        { id: "o", lane: "x", label: "other", start: 4, end: 6 },
      ],
      steps: [{}, {}, {}, {}],
    };
    const { element, item } = described(scene, "b", 0);
    expect(item.relations).toEqual([
      { role: "inside", id: "w", label: "Worker" },
      { role: "after", id: "a", label: "first" },
      { role: "before", id: "c", label: "third" },
      { role: "overlaps", id: "o", label: "other", viaLabel: "Other" },
    ]);
    expect(element.text).toContain("   After: first.");
    expect(element.text).toContain("   Before: third.");
    expect(described(scene, "c", 0).item.relations.map((r) => r.role)).toEqual(["inside", "after"]);
    expect(described(scene, "a", 0).item.relations.map((r) => r.id)).toEqual(["w", "b"]);
  });
});

describe("timeline: payload and text of an event", () => {
  it("an event in a lane: the spans it falls during, in its own lane only", () => {
    const { element, item } = described(requests(), "paint", 2);
    expect(item).toMatchObject({ id: "paint", type: "event", label: "first paint", lane: "render", time: 900, unit: "ms", progress: "done" });
    expect(item.relations).toEqual([
      { role: "inside", id: "render", label: "Render" },
      { role: "during", id: "render-call", label: "render", viaLabel: "Render" },
    ]);
    expect(element.text).toContain('1. Event "first paint" (id paint).');
    expect(element.text).toContain("   At 900 ms.");
    expect(element.text).toContain("   Happened by the now line (900 ms).");
    expect(element.text).toContain("   During: render (Render).");
  });

  it("a global event: lane null, during spans of any lane, previous at a step whose times names it", () => {
    const { element, item } = described(requests(), "budget", 1);
    expect(item).toMatchObject({ lane: null, time: 500, progress: "pending" });
    expect(item.relations).toEqual([{ role: "during", id: "stats-call", label: "stats", viaLabel: "GET /stats" }]);
    expect(element.text).toContain("   Not yet at the now line (420 ms).");
    expect(described(requests(), "paint", 3).item).toMatchObject({ time: 480, previous: { time: 900 } });
    expect(described(nightly(), "traffic", 1).item).toMatchObject({ clock: { time: "06:00" }, progress: "pending" });
    expect(described(nightly(), "traffic", 2).item).toMatchObject({ progress: "done" });
    expect(described(nightly(), "traffic", 2).element.text).toContain("   Happened by the now line (06:30).");
  });
});

describe("timeline: lanes and groups", () => {
  it("a lane: its group, its spans and events, its sublabel", () => {
    const { element, item } = described(nightly(), "a-backup", 3);
    expect(item).toMatchObject({ id: "a-backup", type: "lane", label: "Backup", sublabel: "incremental" });
    expect(item.relations).toEqual([
      { role: "inside", id: "after", label: "After the change" },
      { role: "contains", id: "a-backup-run", label: "incremental" },
    ]);
    expect(element.text).toContain('1. Lane "Backup" (id a-backup), "incremental". In focus.');
    expect(element.text).toContain("   Inside: After the change.");
    expect(element.text).toContain("   Contains: incremental.");
  });

  it("a group: its lanes, in order", () => {
    const { element, item } = described(nightly(), "before", 0);
    expect(item.relations.map((r) => r.id)).toEqual(["b-backup", "b-reindex", "b-report"]);
    expect(element.text).toContain("   Contains: Backup, Search reindex, Sales report.");
    expect(described(nightly(), "after", 3).item.ref).toEqual([{ file: "ops/cron/nightly.yaml" }]);
  });

  it("what is not drawn cannot be selected: the lanes of a hidden group, a hidden span", () => {
    const visual = visualOf(nightly());
    expect(describeElement(visual, "after", 2)).toBeNull();
    expect(describeElement(visual, "a-backup", 2)).toBeNull();
    expect(describeElement(visual, "a-report-run", 2)).toBeNull();
    expect(describeElement(visual, "a-report-run", 3)?.type).toBe("span");
    expect(describeElement(visual, "nothing", 3)).toBeNull();
  });

  it("Tab order: groups, lanes, spans, then events, drawn ones only", () => {
    expect(order(nightly(), 0)).toEqual(["before", "b-backup", "b-reindex", "b-report", "b-backup-run", "b-reindex-run", "b-report-run", "traffic"]);
    expect(order(nightly(), 3)).toEqual(["before", "after", "b-backup", "b-reindex", "b-report", "a-backup", "a-reindex", "a-report", "b-backup-run", "b-reindex-run", "b-report-run", "a-backup-run", "a-reindex-run", "a-report-run", "traffic"]);
    expect(order(requests(), -1)).toEqual(["me", "orders", "stats", "render", "me-call", "orders-call", "stats-call", "render-call", "paint", "budget"]);
  });
});

describe("timeline: every object of the examples is described at every step where it is drawn", () => {
  it("timeline-parallel-requests", () => describesEveryObject("timeline-parallel-requests"));
  it("timeline-nightly-jobs", () => describesEveryObject("timeline-nightly-jobs"));
});

describe("timeline: the viewer", () => {
  agentChecks(nightly, 1, "b-reindex-run", "traffic");
  viewerChecks(nightly, 1, "b-reindex-run", "b-backup", "a-report-run");
});

describe("how the viewer reaches the parts of a timeline", () => {
  it("a bar selects its span, a diamond its event, the label cell its lane, the title bar its group", () => {
    const r = rig(nightly(), 3);
    const viewer = viewerOf(r.viz);
    for (const id of ["b-report-run", "traffic", "a-reindex", "after"]) {
      const at = spot(r, id);
      expect(viewer.hit(at.x, at.y)).toEqual({ kind: "object", id });
    }
    click(r, spot(r, "a-report-run"));
    expect(selected(r)).toEqual(["a-report-run"]);
    expect(r.elements[0]).toEqual(describeElement(visualOf(nightly()), "a-report-run", 3));
  });

  it("a bar that moves is reached where it is drawn at the step", () => {
    const r = rig(requests(), 3);
    const viewer = viewerOf(r.viz);
    const at = spot(r, "render-call");
    expect(viewer.hit(at.x, at.y)).toEqual({ kind: "object", id: "render-call" });
    const before = rig(requests(), 2);
    expect(spot(before, "render-call").x).toBeGreaterThan(at.x);
  });
});
