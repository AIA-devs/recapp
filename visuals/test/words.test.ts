import { describe, expect, it } from "vitest";
import { closest, distance, numberText } from "../src/core/words.js";

describe("numbers as text", () => {
  it.each([
    [1.5, "1.5"],
    [1.5, "1.50".replace(/0$/, "")],
    [0, "0"],
    [-2, "-2"],
    [1e21, "1000000000000000000000"],
    [1.25e22, "12500000000000000000000"],
    [1e-7, "0.0000001"],
    [-1.5e-7, "-0.00000015"],
    [123456.789, "123456.789"],
  ])("%s is shown as %s", (value, text) => {
    expect(numberText(value)).toBe(text);
    expect(Number(numberText(value))).toBe(value);
  });
});

describe("suggestions", () => {
  it("measures edit distance", () => {
    expect(distance("db", "dbb")).toBe(1);
    expect(distance("", "abc")).toBe(3);
  });

  it("suggests only close candidates", () => {
    expect(closest("servce", ["service", "client"])).toBe("service");
    expect(closest("zzzzzz", ["service", "client"])).toBeUndefined();
  });
});

describe("wrapping", () => {
  it("breaks only at spaces and keeps a long word whole", async () => {
    const { wrap, estimateMeasure } = await import("../src/render/measure.js");
    const font = { size: 11.5, weight: 500, family: "sans" as const };
    expect(wrap("response_model=ItemPublic", font, 60, estimateMeasure)).toEqual(["response_model=ItemPublic"]);
    expect(wrap("ORDER BY created_at DESC", font, 70, estimateMeasure)).toEqual(["ORDER BY", "created_at", "DESC"]);
    expect(wrap("short", font, 200, estimateMeasure)).toEqual(["short"]);
    expect(wrap("  ", font, 200, estimateMeasure)).toEqual([""]);
  });
});
