import { describe, expect, it } from "vitest";
import { Window } from "happy-dom";
import { BASELINE_SHIFT, baselineOffset, TEXT } from "../src/render/fonts.js";
import { estimateMeasure } from "../src/render/measure.js";
import { TextBlock } from "../src/render/text.js";

describe("baselineOffset", () => {
  it("is 0.31 of the font size", () => {
    expect(BASELINE_SHIFT).toBe(0.31);
    expect(baselineOffset(0)).toBe(0);
    expect(baselineOffset(10)).toBeCloseTo(3.1, 10);
    expect(baselineOffset(13)).toBeCloseTo(4.03, 10);
  });
});

describe("TextBlock placement", () => {
  const doc = new Window().document as unknown as Document;
  const block = (value: string, width: number) => {
    const parent = doc.createElementNS("http://www.w3.org/2000/svg", "g");
    const text = new TextBlock(doc, parent, "rv-label", TEXT.label, estimateMeasure);
    text.set(value, { x: 5, y: 100, anchor: "middle", width, line: 17 });
    text.strike(1);
    return parent;
  };

  it("uses the alphabetic baseline", () => {
    const parent = block("one", 200);
    expect(parent.querySelector("text")?.getAttribute("dominant-baseline")).toBeNull();
  });

  it("puts each baseline at the middle of its line plus the offset", () => {
    const parent = block("word ".repeat(30).trim(), 120);
    const spans = [...parent.querySelectorAll("tspan")];
    expect(spans.length).toBeGreaterThan(1);
    spans.forEach((span, i) => {
      expect(Number(span.getAttribute("y"))).toBeCloseTo(100 + i * 17 + 8.5 + baselineOffset(TEXT.label.size), 1);
    });
  });

  it("keeps the strike line at the middle of the line plus half a pixel", () => {
    const parent = block("one", 200);
    expect(Number(parent.querySelector("line")?.getAttribute("y1"))).toBeCloseTo(100 + 8.5 + 0.5, 5);
  });
});
