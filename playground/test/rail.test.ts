import { describe, expect, it } from "vitest";
import { RAIL_MIN_WIDTH, frameWidth, railFits, railWidth } from "../src/product/rail";

const ratio = 1280 / 800;
const room = (width: number, height: number) => ({ width, height, ratio, address: 32, gap: 12 });

describe("the room for the product's rail", () => {
  it("gives the frame the height it is given and gets its width from its proportions", () => {
    expect(frameWidth(room(1416, 661))).toBe((661 - 32) * 1.6);
    expect(frameWidth(room(366, 600))).toBe(366);
    expect(frameWidth(room(1000, 20))).toBe(0);
  });

  it("leaves the rail what is left of the width", () => {
    expect(Math.round(railWidth(room(1416, 661)))).toBe(398);
    expect(railWidth(room(366, 600))).toBe(0);
  });

  it("has a rail on a laptop window and none in a narrow one or when the panel takes the room", () => {
    expect(railFits(room(1416, 661))).toBe(true);
    expect(railFits(room(1704, 840))).toBe(true);
    expect(railFits(room(1256, 560))).toBe(true);
    expect(railFits(room(1016, 661))).toBe(false);
    expect(railFits(room(366, 228))).toBe(false);
    expect(railFits(room(1100, 600))).toBe(false);
    expect(railFits(room(1100, 500))).toBe(true);
    expect(railFits(room(0, 0))).toBe(false);
    expect(railFits(room(1416, 661), 400)).toBe(false);
  });

  it("asks for the least width the product asks for", () => {
    expect(RAIL_MIN_WIDTH).toBe(260);
    expect(railFits(room(1000, 20))).toBe(false);
  });
});
