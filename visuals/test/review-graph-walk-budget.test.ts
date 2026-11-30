// Review V9 of the graph-walk template, round 1: is the size estimate a safe bound for what is drawn?
// The template draws hop values, chip labels, ghost labels, values and failure texts at 12 px. A scene that
// passes the budget is shown at a zoom of down to 1208 / (103.8 × 13) = 0.895 at 1280 by 720, which draws
// 12 px at 10.7 px: under the 11 px that SPEC 13 promises for "every packet label" and every label, even with
// an exact estimate. Chromium (DejaVu fonts) draws budget-four-layers at 10.6 px.
// See visuals/reviews/V9-graph-walk-round-1.md, B5.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { fitView } from "../src/runtime/camera.js";
import { STYLE } from "../src/templates/graph-walk/layout.js";
import type { GwView } from "../src/templates/graph-walk/view.js";
import { engineOf } from "./graph-walk-fixtures.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-graph-walk/${name}.json`, ROOT), "utf8")) as Json;
}

function sizeWarning(input: Json): string | undefined {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.find((w) => /label sizes/.test(w.message))?.message;
}

function zoomAtAll(input: Json): number {
  const engine = engineOf(input);
  const view = engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 }) as GwView;
  return fitView(view.bounds({ kind: "all" }, { step: 0, frame: null }), { width: 1280, height: 720, top: 0, pad: PICTURE.pad }).zoom;
}

describe("review V9 graph-walk, B5: a scene that passes the size budget draws every label at 11 px or more at 1280 by 720 (SPEC 3.9, SPEC 13 'Readable at a glance', section 7.2 requirement 8)", () => {
  it.each(["budget-four-layers", "budget-upper-labels"])("%s: no size warning, and hop values and chip labels at 11 px or more", (name) => {
    const input = fixture(name);
    expect(sizeWarning(input)).toBeUndefined();
    const zoom = zoomAtAll(input);
    expect(STYLE.hop.size * zoom, `hop values at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(STYLE.chip.size * zoom, `chip labels at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(STYLE.ghost.size * zoom, `ghost labels at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
  });
});
