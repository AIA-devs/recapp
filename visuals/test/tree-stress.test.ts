import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { overlapArea, type Rect } from "../src/layout/geometry.js";
import { validateScene } from "../src/index.js";
import type { Json } from "./helpers.js";
import { close, notes, show } from "./review-checklist-fixtures.js";

// The scenes of test/fixtures/tree stand for the cases of review V11 round 1: several callouts of one node, a
// callout on the last row of a tall list, a tall callout slot over five chains. At the end of every step the
// callouts lie inside the container and none lies on another, in a wide and in a phone-sized container.

const FILES = readdirSync("test/fixtures/tree").filter((file) => file.endsWith(".json"));

function fixture(file: string): Json {
  return JSON.parse(readFileSync(`test/fixtures/tree/${file}`, "utf8")) as Json;
}

describe("tree: the stress scenes", () => {
  it.each(FILES)("%s passes validation with no warning", (file) => {
    const result = validateScene(fixture(file));
    expect(result.ok && result.warnings).toEqual([]);
  });

  it.each(FILES)("%s: at 1280 by 720 the callouts lie inside the picture and none lies on another", (file) => {
    const scene = fixture(file);
    for (let step = 0; step < (scene["steps"] as unknown[]).length; step++) {
      const shown = show(scene, 1280, 720, step);
      try {
        const boxes = notes(shown).map((n) => n.box);
        for (const rect of boxes) {
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.width).toBeLessThanOrEqual(1280);
          expect(rect.y + rect.height).toBeLessThanOrEqual(720);
        }
        boxes.forEach((a: Rect, i) => boxes.slice(i + 1).forEach((b) => expect(overlapArea(a, b)).toBe(0)));
      } finally {
        close(shown);
      }
    }
  });

  it.each(FILES)("%s: at 390 by 300 no callout lies on another", (file) => {
    const scene = fixture(file);
    for (let step = 0; step < (scene["steps"] as unknown[]).length; step++) {
      const shown = show(scene, 390, 300, step);
      try {
        const boxes = notes(shown).map((n) => n.box);
        boxes.forEach((a: Rect, i) => boxes.slice(i + 1).forEach((b) => expect(overlapArea(a, b)).toBe(0)));
      } finally {
        close(shown);
      }
    }
  });
});
