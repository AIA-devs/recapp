import { describe, expect, it } from "vitest";
import { heldEnd } from "../src/templates/chart/values.js";

const ghost = (at: number, opacity: number, leaving: boolean) => ({ at, opacity, leaving, neighbours: [] });

describe("chart: the row of a changed bar stands beyond its ghost (section 8.2)", () => {
  it("a bar that shrinks keeps its row at the old end while the ghost of this step is there, however faintly", () => {
    expect(heldEnd(180, [ghost(260, 0, false)])).toBe(260);
    expect(heldEnd(180, [ghost(260, 1, false)])).toBe(260);
  });

  it("the row glides to the new end as the ghost of the step before leaves", () => {
    expect(heldEnd(180, [ghost(260, 1, true)])).toBe(260);
    expect(heldEnd(180, [ghost(260, 0.5, true)])).toBe(220);
    expect(heldEnd(180, [ghost(260, 0, true)])).toBe(180);
  });

  it("a bar that grows rides with its end", () => {
    expect(heldEnd(260, [ghost(180, 1, false)])).toBe(260);
  });

  it("a negative bar stands beyond its old end on its own side", () => {
    expect(heldEnd(-4, [ghost(-9, 1, false)])).toBe(-9);
    expect(heldEnd(4, [ghost(-9, 1, false)])).toBe(4);
  });

  it("without a ghost the row rides with the end", () => {
    expect(heldEnd(180, [])).toBe(180);
  });
});
