import { describe, expect, it } from "vitest";
import { chartEngine, chartScene, withPlot, withSteps } from "./chart-fixtures.js";

describe("chart: every negative number the template draws has the sign U+2212 (section 10)", () => {
  it("a bar label and a struck old number", () => {
    const scene = withSteps(withPlot(chartScene(), { delta: false }), [{ values: { "old.list": -5 } }, { values: { "old.list": -9 } }]);
    const engine = chartEngine(scene);
    const first = engine.leaving(0, 1000, "full").values.get("old.list");
    expect(first?.text.to).toBe("−5");
    const second = engine.leaving(1, 0, "full").values.get("old.list");
    expect(second?.text.to).toBe("−9");
    expect(second?.struck.map((piece) => piece.text)).toEqual(["−5"]);
  });
});
