import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { rulerScene } from "./ruler-fixtures.js";

const replay = (): Record<string, unknown> => example("ruler-replay-window");
const log = (): Record<string, unknown> => example("ruler-log-buffer");

describe("ruler: payload and text (section 9)", () => {
  it("the reference scale", () => {
    const { element, item } = described(replay(), "time", 5);
    expect(item).toMatchObject({ id: "time", type: "scale", role: "reference", unit: "h", from: -24, to: 0, rate: "actual" });
    expect(element.text).toContain("Reference scale in h, from −24 to 0. Rate in effect: 0.2 s per block.");
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["contains:replay-day", "contains:day-start"]);
    expect(element.text).toContain("Contains: replay window, fixed, replay start, fixed.");
  });

  it("the derived scale at a step: the range under the rate in effect", () => {
    const { element, item } = described(replay(), "blocks", 1);
    expect(item).toMatchObject({ role: "derived", unit: "blocks", from: 62223732, to: 62655732, rate: "actual" });
    expect(element.text).toContain("Derived scale in blocks; 62655732 lies under 0 h. At this step it runs from 62,223,732 to 62,655,732. Rate in effect: 0.2 s per block.");
    expect(item.relations.map((r) => r.id)).toContain("replay");
  });

  it("a rate: its numbers, none relations", () => {
    const { element, item } = described(replay(), "actual", 1);
    expect(item).toMatchObject({ type: "rate", reference: 1, derived: 18000, relations: [] });
    expect(element.text).toContain('Rate "0.2 s per block" (id actual).');
    expect(element.text).toContain("In effect: 1 h matches 18000 blocks.");
  });

  it("a window: both scales, its length, what it holds and what it was before", () => {
    const { element, item } = described(replay(), "replay", 2);
    expect(item).toMatchObject({ type: "window", scale: "blocks", from: 62612532, to: 62655732, length: 43200, projected: { scale: "time", from: -2.4, to: 0, length: 2.4 } });
    expect(item).not.toHaveProperty("previous");
    expect(element.text).toContain('On "Block height" from 62612532 to 62655732: 43,200 blocks. On "Time before the restart" from −2.4 to 0: 2.4 h.');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["on:blocks", "holds:start"]);
    expect(element.text).toContain("Holds: replay start.");
    expect(element.text).toContain("On: Block height.");
  });

  it("a window beyond an end of the ruler, and a place that names it", () => {
    const { element, item } = described(log(), "buffer", 4);
    expect(item).toMatchObject({ from: 640000, to: 1000000, length: 360000, projected: { scale: "time", from: -120, to: 0, length: 120 } });
    expect(item).not.toHaveProperty("previous");
    expect(element.text).toContain("Beyond the left end of the ruler.");
    const moved = described(log(), "buffer", 3);
    expect(moved.item).toMatchObject({ previous: { from: 970000, to: 1000000 } });
    expect(moved.element.text).toContain("Before this step: from 970000 to 1000000.");
  });

  it("a pin: its position on both scales, within a window, measured to the other pin", () => {
    const { element, item } = described(replay(), "cursor", 2);
    expect(item).toMatchObject({ type: "pin", scale: "blocks", at: 62609346, projected: { scale: "time", at: -2.58 }, outside: null });
    expect(element.text).toContain('On "Block height" at 62609346; on "Time before the restart" at ≈ −2.58 h.');
    expect(item.relations).toEqual([
      { role: "on", id: "blocks", label: "Block height" },
      { role: "measured-to", id: "start", label: "replay start", via: "skipped", viaLabel: "skipped" },
    ]);
    expect(element.text).toContain("Measured to: replay start (skipped).");
    const start = described(replay(), "start", 2);
    expect(start.item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["on:blocks", "within:replay", "measured-to:cursor"]);
  });

  it("a pin beyond the left end", () => {
    const { element, item } = described(log(), "oldest", 4);
    expect(item).toMatchObject({ outside: "left", at: 640000, projected: { scale: "time", at: -120 } });
    expect(element.text).toContain("Beyond the left end of the ruler.");
    expect(described(log(), "first-error", 4).element.text).toContain("at 991,000 lines.");
  });

  it("a gap: both lengths, its pins, an unlabelled gap is named by its pins", () => {
    const { element, item } = described(replay(), "skipped", 2);
    expect(item).toMatchObject({ type: "gap", from: "cursor", to: "start", length: { blocks: 3186, time: 0.177 } });
    expect(element.text).toContain('From "saved cursor" to "replay start": 3,186 blocks · ≈ 10.6 min.');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["from:cursor", "to:start"]);
    const scene = rulerScene();
    delete (scene["gaps"] as Record<string, unknown>[])[0]?.["label"];
    scene["steps"] = [{ say: "One.", show: ["cursor", "start", "skipped"] }];
    expect(described(scene, "skipped", 0).item.label).toBe("saved cursor → replay start");
  });

  it("the text says the picture is an example when the scene is marked so", () => {
    const scene = { ...replay(), illustrative: true };
    const { element } = described(scene, "replay", 0);
    expect(element.payload.illustrative).toBe(true);
    expect(element.text).toContain("This picture is marked as an example");
    expect(described(replay(), "replay", 0).element.payload).not.toHaveProperty("illustrative");
  });

  it("only drawn objects are described; a rate that is not in effect is not", () => {
    expect(describeElement(visualOf(replay()), "assumed", 1)).toBeNull();
    expect(describeElement(visualOf(replay()), "cursor", 1)).toBeNull();
    expect(describeElement(visualOf(replay()), "cursor", 2)?.type).toBe("pin");
  });
});

describe("ruler: the viewer, the agent and the Tab order", () => {
  it("describes every drawn object of both examples at every step", () => {
    describesEveryObject("ruler-replay-window");
    describesEveryObject("ruler-log-buffer");
  });

  it("the Tab order is the scales, the rate, the windows, the pins, the gaps", () => {
    expect(order(replay(), 3)).toEqual(["time", "blocks", "actual", "replay", "cursor", "start", "skipped"]);
    expect(order(replay(), 0)).toEqual(["time", "blocks", "assumed", "replay"]);
  });

  viewerChecks(replay, 5, "replay-day", "actual", "skipped");
  agentChecks(replay, 5, "replay-day", "day-start");
});
