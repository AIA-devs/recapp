import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";

const ROOT = new URL("../", import.meta.url);

function scenes(dir: string, prefix = ""): [string, unknown][] {
  const url = new URL(dir, ROOT);
  return readdirSync(url)
    .filter((f) => f.endsWith(".json") && f.startsWith(prefix))
    .sort()
    .map((f) => [`${dir}${f}`, JSON.parse(readFileSync(new URL(f, url), "utf8")) as unknown]);
}

function budgetWarnings(input: unknown) {
  const result = validateScene(input);
  return result.warnings.filter((w) => w.message.includes("label sizes"));
}

describe("the size budget of 3.9", () => {
  it.each([...scenes("examples/", "flow"), ...scenes("examples/", "deck"), ...scenes("test/fixtures/model-written/")])("%s stays within it", (_name, input) => {
    expect(budgetWarnings(input)).toEqual([]);
  });

  it.each(scenes("test/fixtures/review-picture/", "dense"))("%s, at the hard limits, gets the warning, saying what is over and what to do", (_name, input) => {
    const warnings = budgetWarnings(input);
    expect(warnings).toHaveLength(1);
    const warning = warnings[0];
    expect(warning?.path).toBe("");
    expect(warning?.message).toMatch(/label sizes (wide|high) \(the budget is (110|60)\)/);
    expect(warning?.message).toMatch(/under 11 px in a picture of 1280 by 720/);
    expect(warning?.hint).toMatch(/shorten the longest labels/);
    expect(warning?.hint).toMatch(/"camera"/);
  });

  it("is a warning, not an error: the scene still validates", () => {
    const [, input] = scenes("test/fixtures/review-picture/", "dense-30x60-right")[0] as [string, unknown];
    expect(validateScene(input).ok).toBe(true);
  });
});
