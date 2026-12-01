// Review V15 of the threshold-rails template, round 1: the picture against section 8 and SPEC 13.
// See visuals/reviews/V15-threshold-rails-round-1.md, B2.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Measure, Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computeTrLayout, scaleAxis } from "../src/templates/threshold-rails/layout.js";
import { TrModel } from "../src/templates/threshold-rails/model.js";
import { SPEC_MEASURE } from "../src/templates/threshold-rails/sizing.js";
import type { Json } from "./helpers.js";
import { parsed } from "./threshold-rails-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-threshold-rails/${name}.json`, ROOT), "utf8")) as Json;
}

function overlapX(a: Rect, b: Rect): number {
  return Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
}

describe("review V15 threshold-rails, B2: ghosts on one line never overlap (section 8: ghosts on lines assigned as timeline section 7 assigns text lines, \"Text lines never overlap\")", () => {
  it.each([
    ["the measure of the view", estimateMeasure],
    ["the measure of the estimate", SPEC_MEASURE],
  ] as [string, Measure][])("ghosts-clamped with %s: the ghost of n0, pushed right to stay in the picture, does not run into the ghost of n3 on its line", (_name, measure) => {
    const model = new TrModel(parsed(fixture("ghosts-clamped")));
    const axis = scaleAxis(model);
    if (!axis) throw new Error("no axis");
    const ghosts = [...computeTrLayout(model, measure, axis).ghosts.values()];
    for (const a of ghosts) {
      for (const b of ghosts) {
        if (a.id >= b.id || a.line !== b.line) continue;
        expect(overlapX(a.rect, b.rect), `ghosts ${a.id} and ${b.id} on line ${String(a.line)}`).toBeLessThanOrEqual(0);
      }
    }
  });
});
