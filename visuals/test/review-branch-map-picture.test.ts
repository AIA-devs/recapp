// Review V17 of the branch-map template, round 1: faults of the picture that the screenshots showed, checked on
// the layout the view gives the runtime and on the picture mounted in the fake host. Each block names its
// finding in visuals/reviews/V17-branch-map-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computeBmLayout } from "../src/templates/branch-map/layout.js";
import type { Seg } from "../src/templates/branch-map/geometry.js";
import { engineOf, settledAt, viewOf } from "./branch-map-fixtures.js";
import { clone, example, type Json } from "./helpers.js";
import { close, notes, segmentHitsRect, show, worldToScreen } from "./review-checklist-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

const horizontal = (seg: Seg) => Math.abs(seg.a.y - seg.b.y) < 1e-6;

// Every stretch where a line of one owner lies on a line of another (same row, overlapping by more than 2 px).
function linesOnLines(input: Json): string[] {
  const engine = engineOf(input);
  const layout = computeBmLayout(engine.model, engine.states, estimateMeasure);
  const out: string[] = [];
  layout.lines.forEach((p, i) => {
    for (const q of layout.lines.slice(i + 1)) {
      if (p.id === q.id || !horizontal(p.seg) || !horizontal(q.seg) || Math.abs(p.seg.a.y - q.seg.a.y) > 0.5) continue;
      const overlap = Math.min(Math.max(p.seg.a.x, p.seg.b.x), Math.max(q.seg.a.x, q.seg.b.x)) - Math.max(Math.min(p.seg.a.x, p.seg.b.x), Math.min(q.seg.a.x, q.seg.b.x));
      if (overlap > 2 && engine.model.branchOf(p.id) && engine.model.branchOf(q.id)) out.push(`${q.id} lies on ${p.id} for ${overlap.toFixed(0)} px`);
    }
  });
  return out;
}

describe("review V17 branch-map, B1: a fork connector does not lie on the lane line of its base's branch (section 7 \"leaves its base's dot downward\"; SPEC 13 \"Two lines never lie on each other\")", () => {
  it.each([
    ["branch-map-local-fixes", () => example("branch-map-local-fixes")],
    ["branch-map-open-branches", () => example("branch-map-open-branches")],
    ["merges-and-landings", () => fixture("test/fixtures/branch-map/merges-and-landings.json")],
  ])("%s: no branch's line lies on another branch's line", (_name, make) => {
    // Today: in open-branches, design, rewrite, hooks and experiment each lie on main for 41 to 58 px, and
    // rewrite on design; with rewrite "off" from step 4 its middle-tone connector repaints that stretch of main.
    expect(linesOnLines(make())).toEqual([]);
  });
});

describe("review V17 branch-map, B2: a callout's leader crosses no text (SPEC 13 \"their leaders cross no text\"; section 3: a commit's callout sits \"at the dot, on the side away from the lane below\")", () => {
  it.each([
    ["callout-on-commit", "test/fixtures/review-branch-map/callout-on-commit.json", 3, "fx-drain"],
    ["crowded", "test/fixtures/branch-map/crowded.json", 2, "m6"],
  ] as const)("%s: the leader of the callout on %s keeps off the commit's own label", (_name, path, step, id) => {
    const input = fixture(path);
    const shown = show(input, 1280, 720, step);
    try {
      const engine = engineOf(input);
      const label = computeBmLayout(engine.model, engine.states, estimateMeasure).dots.get(id)?.label as Rect;
      // The commit label's rect as the view lays it out, narrowed to the drawn text, on screen.
      const onScreen = worldToScreen(shown)(label);
      const found = notes(shown);
      expect(found.length).toBe(1);
      // Today: the leader runs straight down from the callout through the middle of the label to the dot.
      expect(segmentHitsRect((found[0] as { leader: [number, number, number, number] }).leader, onScreen, 1)).toBe(false);
    } finally {
      close(shown);
    }
  });
});

describe("review V17 branch-map, B3: a run with the status error shows it (section 12: error is \"an ink disc with a cross in the paper tone\", a run is \"otherwise a commit\"; SPEC 13 \"States stay distinct in combination\")", () => {
  it("branch-map-local-fixes with fx-rest set to error at step 1: the run is not drawn as it is when idle", () => {
    const input = clone(example("branch-map-local-fixes"));
    const steps = input["steps"] as Json[];
    steps[1] = { ...(steps[1] as Json), set: { "fx-rest": { status: "error" } } };
    const engine = engineOf(input);
    const view = viewOf(engine);
    view.draw(settledAt(engine, 1));
    const run = view.element.querySelector('.rv-bm-commit[data-id="fx-rest"] g[transform]');
    if (!run) throw new Error("no run body");
    const bodies = Array.from(run.children);
    const shown = bodies.filter((body) => body.getAttribute("opacity") !== "0");
    // The bodies are idle, active, ok, error, off; only the error body is shown at step 1.
    expect(shown).toEqual([bodies[3]]);
    // Today: the error body of a run is the idle one, an ink capsule with three paper dots, with no cross.
    expect(bodies[3]?.innerHTML).not.toBe(bodies[0]?.innerHTML);
  });
});
