import assert from "node:assert/strict";
import { test } from "node:test";
import { frameWidth, railFits, railWidth } from "./rail.js";

const ratio = 1280 / 800;
const room = (width: number, height: number) => ({ width, height, ratio, address: 32, gap: 12 });

test("the frame takes the height it is given and gets its width from its proportions", () => {
  assert.equal(frameWidth(room(1416, 661)), (661 - 32) * 1.6);
  assert.equal(frameWidth(room(366, 600)), 366);
  assert.equal(frameWidth(room(1000, 20)), 0);
});

test("what is left of the width is the rail", () => {
  assert.equal(Math.round(railWidth(room(1416, 661))), 398);
  assert.equal(railWidth(room(366, 600)), 0);
});

test("there is a rail on a laptop window and none in a narrow one or when the panel takes the room", () => {
  assert.equal(railFits(room(1416, 661)), true);
  assert.equal(railFits(room(1704, 840)), true);
  assert.equal(railFits(room(1256, 560)), true);
  assert.equal(railFits(room(1016, 661)), false);
  assert.equal(railFits(room(366, 228)), false);
  assert.equal(railFits(room(1100, 600)), false);
  assert.equal(railFits(room(1100, 500)), true);
  assert.equal(railFits(room(0, 0)), false);
  assert.equal(railFits(room(1416, 661), 400), false);
});
