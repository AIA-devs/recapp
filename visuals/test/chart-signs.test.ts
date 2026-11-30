import { describe, expect, it } from "vitest";
import { SignLayer, type SignEntry } from "../src/render/signs.js";
import { FakeHost } from "./host.js";

const identity = (p: { x: number; y: number }) => p;

function drawn(halo: boolean | undefined, entry: Partial<SignEntry>): Element {
  const host = new FakeHost();
  const doc = host.document;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  const layer = new SignLayer(doc, svg, "t");
  layer.draw([{ shapes: [{ id: "a", form: "inset", rect: { x: 10, y: 10, width: 40, height: 60 }, ...(halo === undefined ? {} : { halo }) }], selected: false, hovered: false, focused: false, pointed: false, opacity: 1, ...entry }], identity);
  return svg as unknown as Element;
}

function halos(root: Element): Element[] {
  return [...root.querySelectorAll(".rv-sign-halo")].filter((el) => el.getAttribute("opacity") !== "0");
}

describe("signs: an inset shape with a halo draws the paper halo under each ring (chart section 12)", () => {
  it("selection draws a halo for the ring and for the brackets", () => {
    const shown = halos(drawn(true, { selected: true }));
    expect(shown.length).toBe(2);
    for (const el of shown) expect(el.getAttribute("d")).toBeTruthy();
  });

  it("hover, keyboard focus and pointing each draw their halo", () => {
    expect(halos(drawn(true, { hovered: true })).length).toBe(1);
    expect(halos(drawn(true, { focused: true })).length).toBe(1);
    expect(halos(drawn(true, { pointed: true })).length).toBe(1);
  });

  it("without the option no halo is drawn", () => {
    expect(halos(drawn(undefined, { selected: true })).length).toBe(0);
    expect(halos(drawn(false, { selected: true })).length).toBe(0);
  });
});
