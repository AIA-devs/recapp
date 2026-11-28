import assert from "node:assert/strict";
import { test } from "node:test";
import { scaleOf, toPage, toScreen } from "./point.js";

const PAGE = { width: 1280, height: 800 };

test("a frame of the page's own size maps one to one", () => {
  const rect = { left: 0, top: 0, width: 1280, height: 800 };
  assert.deepEqual(toPage(0, 0, rect, PAGE), { x: 0, y: 0, inside: true });
  assert.deepEqual(toPage(640, 400, rect, PAGE), { x: 640, y: 400, inside: true });
});

test("a scaled and moved frame maps back to page pixels", () => {
  const rect = { left: 100, top: 50, width: 640, height: 400 };
  assert.deepEqual(toPage(100, 50, rect, PAGE), { x: 0, y: 0, inside: true });
  assert.deepEqual(toPage(420, 250, rect, PAGE), { x: 640, y: 400, inside: true });
  assert.deepEqual(toPage(739, 449, rect, PAGE), { x: 1278, y: 798, inside: true });
  assert.equal(scaleOf(rect, PAGE), 0.5);
});

test("a phone-sized frame maps a tap on a small button to its page position", () => {
  const rect = { left: 16, top: 120, width: 358, height: 223.75 };
  const point = toPage(16 + 1127 * (358 / 1280), 120 + 651 * (223.75 / 800), rect, PAGE);
  assert.deepEqual(point, { x: 1127, y: 651, inside: true });
});

test("bars of a letterboxed frame are outside the page", () => {
  const wide = { left: 0, top: 0, width: 1600, height: 800 };
  assert.deepEqual(toPage(160, 400, wide, PAGE), { x: 0, y: 400, inside: true });
  assert.deepEqual(toPage(800, 400, wide, PAGE), { x: 640, y: 400, inside: true });
  assert.deepEqual(toPage(100, 400, wide, PAGE), { x: 0, y: 400, inside: false });
  assert.deepEqual(toPage(1500, 400, wide, PAGE), { x: 1279, y: 400, inside: false });

  const tall = { left: 0, top: 0, width: 640, height: 800 };
  assert.deepEqual(toPage(320, 400, tall, PAGE), { x: 640, y: 400, inside: true });
  assert.deepEqual(toPage(320, 100, tall, PAGE), { x: 640, y: 0, inside: false });
  assert.deepEqual(toPage(320, 700, tall, PAGE), { x: 640, y: 799, inside: false });
});

test("a point outside the frame is clamped to the page edge and marked outside", () => {
  const rect = { left: 100, top: 100, width: 640, height: 400 };
  assert.deepEqual(toPage(50, 300, rect, PAGE), { x: 0, y: 400, inside: false });
  assert.deepEqual(toPage(900, 600, rect, PAGE), { x: 1279, y: 799, inside: false });
  assert.deepEqual(toPage(740, 500, rect, PAGE), { x: 1279, y: 799, inside: false });
});

test("a frame with no size or a point that is not a number maps to nothing", () => {
  assert.equal(toPage(10, 10, { left: 0, top: 0, width: 0, height: 400 }, PAGE), null);
  assert.equal(toPage(Number.NaN, 10, { left: 0, top: 0, width: 640, height: 400 }, PAGE), null);
  assert.equal(toScreen(10, 10, { left: 0, top: 0, width: 0, height: 0 }, PAGE), null);
});

test("a page position goes to the screen and back to itself", () => {
  const rect = { left: 37.5, top: 112.25, width: 913, height: 570.625 };
  for (const [x, y] of [
    [0, 0],
    [1127, 651],
    [640, 400],
    [1279, 799],
  ] as const) {
    const screen = toScreen(x, y, rect, PAGE);
    assert.ok(screen);
    assert.deepEqual(toPage(screen.x, screen.y, rect, PAGE), { x, y, inside: true });
  }
});
