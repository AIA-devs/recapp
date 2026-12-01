// Review V15 of the threshold-rails template, round 1: is the size estimate a safe bound for what is drawn?
// The template draws the labels of its rails and of its ghosts at 12 px (TR_TEXT.rail, TR_TEXT.ghost). The estimate
// is exact (the layout is the estimate), so a scene at the edge of the budget is drawn at a zoom of about
// 1208 / (103.8 × 13) = 0.895 at 1280 by 720, which puts 12 px at 10.7 px: under the 11 px that SPEC 13 promises
// for every label. The builder's own fixture close-rails passes the budget (109.2 wide) and is drawn at 10.83 px,
// in jsdom and in Chromium. test/text-floor-browser.test.ts does not see it: it judges only texts of 13 px or more
// as labels, and this template has none. See visuals/reviews/V15-threshold-rails-round-1.md, B1.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { fitView } from "../src/runtime/camera.js";
import { TR_TEXT } from "../src/templates/threshold-rails/layout.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { trEngine } from "./threshold-rails-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function sizeWarning(input: Json): string | undefined {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.find((w) => /label sizes/.test(w.message))?.message;
}

function zoomAtAll(input: Json): number {
  const view = trEngine(input).createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
  return fitView(view.bounds({ kind: "all" }, { step: 0, frame: null }), { width: 1280, height: 720, top: 0, pad: PICTURE.pad }).zoom;
}

describe("review V15 threshold-rails, B1: a scene that passes the size budget draws every label at 11 px or more at 1280 by 720 (SPEC 3.9, SPEC 13 'Readable at a glance')", () => {
  it("close-rails: no size warning, and the rail labels and ghost labels at 11 px or more", () => {
    const input = fixture("test/fixtures/threshold-rails/close-rails.json");
    expect(sizeWarning(input)).toBeUndefined();
    const zoom = zoomAtAll(input);
    expect(TR_TEXT.rail.size * zoom, `rail labels at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(TR_TEXT.ghost.size * zoom, `ghost labels at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
  });

  it("at the edge of the budget (zoom 1208 / (103.8 × 13)), rail and ghost labels are drawn at 11 px or more", () => {
    const edge = 1208 / (103.8 * 13);
    expect(TR_TEXT.rail.size * edge).toBeGreaterThanOrEqual(11);
    expect(TR_TEXT.ghost.size * edge).toBeGreaterThanOrEqual(11);
  });
});
