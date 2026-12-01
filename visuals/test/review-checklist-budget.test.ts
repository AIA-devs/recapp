import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { TEXT } from "../src/render/fonts.js";
import { STYLE } from "../src/templates/checklist/layout.js";
import { estimateChecklist } from "../src/templates/checklist/estimate.js";
import { ChecklistModel } from "../src/templates/checklist/model.js";
import type { ChecklistScene } from "../src/templates/checklist/types.js";
import { example, type Json } from "./helpers.js";
import { capsScene, close, show, tallScene, zoomOf } from "./review-checklist-fixtures.js";

function overBudget(input: Json): boolean {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.some((warning) => warning.message.includes("label sizes"));
}

function estimate(input: Json): { width: number; height: number } {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return estimateChecklist(new ChecklistModel(result.value as ChecklistScene));
}

function drawnAtAll(input: Json): { label: number; detail: number } {
  const shown = show(input);
  const zoom = Math.min(zoomOf(shown), PICTURE.maxScale);
  close(shown);
  return { label: Number((zoom * TEXT.label.size).toFixed(2)), detail: Number((zoom * STYLE.detail.size).toFixed(2)) };
}

describe("review checklist: a scene that passes the size budget is drawn at 11 px at \"all\" in 1280 by 720 (SPEC 3.9, section 13)", () => {
  it("seven asks with two details and an outcome, and a step title: no size warning, so labels at 11 px or more", () => {
    const input = tallScene(true);
    expect(estimate(input).height).toBeLessThanOrEqual(60);
    expect(overBudget(input)).toBe(false);
    expect(drawnAtAll(input).label).toBeGreaterThanOrEqual(PICTURE.minText);
  });

  it("the same without a title, at 59 label sizes high: the runtime padding alone takes it under 11 px", () => {
    const input = tallScene(false);
    const asks = input["asks"] as Json[];
    asks[0] = { ...(asks[0] ?? {}), details: ["What exactly was asked here", "And one more short line", "And a third line"] };
    expect(estimate(input).height).toBeGreaterThan(59);
    expect(overBudget(input)).toBe(false);
    expect(drawnAtAll(input).label).toBeGreaterThanOrEqual(PICTURE.minText);
  });

  it("details, drawn like sublabels, are 10 px or more in a scene that passes", () => {
    const input = tallScene(true);
    expect(overBudget(input)).toBe(false);
    expect(drawnAtAll(input).detail).toBeGreaterThanOrEqual(PICTURE.minSmallText);
  });

  it("control: a scene clearly over the budget gets the warning", () => {
    expect(overBudget(tallScene(false, 10))).toBe(true);
  });

  it("control: both examples and a scene of capitals and digits stay above 11 px at \"all\"", () => {
    for (const input of [example("checklist-order-emails"), example("checklist-dark-mode"), capsScene()]) {
      expect(overBudget(input)).toBe(false);
      expect(drawnAtAll(input).label).toBeGreaterThanOrEqual(PICTURE.minText);
    }
  });
});
