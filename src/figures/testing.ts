import assert from "node:assert/strict";
import { figureRequest, type FigureRequest } from "./request.js";

export function rawRequest(slug: string, change: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug,
    name: "Range with a cursor",
    summary: "Bars of a quantity over a range with a cursor.",
    whatItShows: "Bars over a range, a cursor in it and what lies on each side.",
    dataSketch: { axis: { from: 0, to: 10 } },
    steps: ["move cursor", "drain above"],
    whyNotExisting: [{ template: "table", missing: "no axis and no cursor" }],
    fallbackUsed: "table",
    lostByFallback: "the viewer does not see where the cursor sits",
    example: { point: 1, beats: [2, 3], narration: "The price sits in a gap." },
    priority: 2,
    ...change,
  };
}

export function validRequest(value: unknown, recap = "aaaa1111"): FigureRequest {
  const result = figureRequest(value);
  assert.ok("request" in result, "problem" in result ? result.problem : "");
  return { ...result.request, example: { ...result.request.example, recap } };
}
