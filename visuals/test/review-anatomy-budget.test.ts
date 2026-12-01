// Review V12 of the anatomy template, round 1: is the size estimate a safe bound for what is drawn?
// B2: the template draws the labels of its readouts, its decision, its ghosts and the caption of its rule at 12 px.
// A scene that passes the budget is shown at a zoom of down to 1208 / (103.8 × 13) = 0.895 at 1280 by 720, so
// these labels can come out under the 11 px that SPEC 13 promises for every label, even with an exact estimate.
// B3: the layout of a part is wider than section 8 counts it when bold part labels set its width, so the
// estimate is not an upper bound of the picture.
// See visuals/reviews/V12-anatomy-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { fitView } from "../src/runtime/camera.js";
import { insideEstimate } from "../src/templates/anatomy/budget.js";
import { L, STYLE } from "../src/templates/anatomy/metrics.js";
import { engineOf } from "./anatomy-fixtures.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-anatomy/${name}.json`, ROOT), "utf8")) as Json;
}

function sizeWarning(input: Json): string | undefined {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.find((w) => /label sizes/.test(w.message))?.message;
}

function allRect(input: Json): { width: number; height: number; x: number; y: number } {
  const engine = engineOf(input);
  const view = engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
  return view.bounds({ kind: "all" }, { step: 0, frame: null as never }).rect;
}

function zoomAtAll(input: Json): number {
  return fitView({ rect: allRect(input), scale: 1 }, { width: 1280, height: 720, top: 0, pad: PICTURE.pad }).zoom;
}

describe("review V12 anatomy, B2: a scene that passes the size budget draws every label at 11 px or more at 1280 by 720 (SPEC 3.9, SPEC 13 'Readable at a glance')", () => {
  it("budget-four-commitments: no size warning, and the labels of the readouts, the decision, the ghost and the rule's caption at 11 px or more", () => {
    const input = fixture("budget-four-commitments");
    expect(sizeWarning(input)).toBeUndefined();
    const zoom = zoomAtAll(input);
    expect(STYLE.readoutLabel.size * zoom, `readout labels ("last month") at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(STYLE.decisionLabel.size * zoom, `the decision's label ("what happens") at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(STYLE.ghost.size * zoom, `ghost labels ("no free tier") at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
    expect(STYLE.rule.size * zoom, `the rule's caption at zoom ${zoom.toFixed(3)}`).toBeGreaterThanOrEqual(11);
  });
});

describe("review V12 anatomy, B3: the picture at \"all\" is no wider than the estimate of section 8 (SPEC 3.9: the estimate counts what is drawn, so that a scene that passes is drawn at the size section 13 promises)", () => {
  it("budget-bold-labels: four parts whose bold labels set their width are laid out within the estimate", () => {
    const input = fixture("budget-bold-labels");
    expect(sizeWarning(input)).toBeUndefined();
    const engine = engineOf(input);
    const estimate = insideEstimate(engine.scene, engine.scene.steps).picture.w;
    expect(allRect(input).width / L, `estimate ${estimate.toFixed(2)} label sizes`).toBeLessThanOrEqual(estimate + 0.5);
  });
});
