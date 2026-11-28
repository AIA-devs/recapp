import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";
import { validateVisual } from "../src/delivery.js";
import { generateScene } from "../scripts/generate.js";
import type { Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function budget(input: unknown) {
  return validateScene(input).warnings.filter((w) => w.message.includes("label sizes"));
}

function recommendedWarnings(input: unknown) {
  return validateScene(input).warnings.filter((w) => !w.message.includes("label sizes") && w.path !== "steps");
}

describe("review 2: the size budget of 3.9", () => {
  it.each(["right", "down"] as const)("a generated scene at the hard limits of one level gets it, %s", (direction) => {
    const input = generateScene({ nodes: 30, edges: 60, groups: 8, seed: 4242, direction, steps: 10 });
    const warnings = budget(input);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.path).toBe("");
    expect(warnings[0]?.message).toMatch(/label sizes (wide|high) \(the budget is (110|60)\)/);
    expect(warnings[0]?.hint).toMatch(/"camera"/);
  });

  it("the warning keeps its path, the whole visual, under validateVisual", () => {
    const { template, steps, version: _version, ...data } = generateScene({ nodes: 30, edges: 60, groups: 8, seed: 4242, direction: "right", steps: 10 }) as Json;
    const result = validateVisual({ template: template as string, data, steps: steps as unknown[] });
    expect(result.ok).toBe(true);
    expect(result.warnings.filter((w) => w.message.includes("label sizes")).map((w) => w.path)).toEqual([""]);
  });

  it("a scene within the recommended limits of 3.9 does not get it (section 13: such a scene is readable at a glance)", () => {
    const input = fixture("test/fixtures/review-picture/groups-4-down.json");
    const steps = input["steps"] as Json[];
    while (steps.length < 4) steps.push({});
    expect(recommendedWarnings(input)).toEqual([]);
    expect(validateScene(input).warnings.filter((w) => w.path === "steps")).toEqual([]);
    expect(budget(input)).toEqual([]);
  });
});
