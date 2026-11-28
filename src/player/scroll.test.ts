import assert from "node:assert/strict";
import { test } from "node:test";
import { aimScroll, eased, resultScroll, SCROLL_MAX_MS, SCROLL_MIN_MS, scrollMs } from "./scroll.js";

const view = { scroll: 0, height: 800, page: 2000 };

test("a target comfortably in view stays where it is", () => {
  assert.equal(aimScroll({ top: 300, height: 40 }, view), 0);
  assert.equal(aimScroll({ top: 1300, height: 40 }, { ...view, scroll: 1000 }), 1000);
});

test("a target near an edge or out of view is brought to the middle", () => {
  assert.equal(aimScroll({ top: 760, height: 40 }, view), 380, "at the bottom edge");
  assert.equal(aimScroll({ top: 1500, height: 40 }, view), 1120, "below the view");
  assert.equal(aimScroll({ top: 1050, height: 40 }, { ...view, scroll: 1000 }), 670, "at the top edge");
});

test("where a target cannot be centred, the page goes as far as it goes", () => {
  assert.equal(aimScroll({ top: 1950, height: 40 }, view), 1200, "the bottom of the page");
  assert.equal(aimScroll({ top: 20, height: 40 }, { ...view, scroll: 500 }), 0, "the top of the page");
  assert.equal(aimScroll({ top: 760, height: 40 }, { ...view, page: 800 }), 0, "a page no taller than the view does not scroll");
});

test("a result in view does not move the page, and one outside it is brought in just far enough", () => {
  assert.equal(resultScroll(null, view), 0);
  assert.equal(resultScroll({ top: 400, height: 100 }, view), 0);
  assert.equal(resultScroll({ top: 820, height: 80 }, view), 140, "below: its bottom comes in with a margin");
  assert.equal(resultScroll({ top: 200, height: 80 }, { ...view, scroll: 600 }), 160, "above: its top comes in with a margin");
  assert.equal(resultScroll({ top: 900, height: 1000 }, view), 860, "taller than the view: its top");
  assert.equal(resultScroll({ top: 1980, height: 80 }, { ...view, page: 2060 }), 1260, "never past the end of the page");
});

test("a move of a few pixels is not worth a scroll", () => {
  assert.equal(aimScroll({ top: 700, height: 20 }, { ...view, scroll: 300 }), 300, "already comfortable");
  assert.equal(aimScroll({ top: 1950, height: 40 }, { ...view, scroll: 1190 }), 1190, "the page can go only 10 px further");
  assert.equal(resultScroll({ top: 760, height: 20 }, view), 0, "a result 20 px short of the margin");
  assert.equal(resultScroll({ top: 770, height: 40 }, view), 50);
});

test("a scroll takes longer over a longer way, within limits, and none when there is no way", () => {
  assert.equal(scrollMs(0), 0);
  assert.equal(scrollMs(0.4), 0);
  assert.equal(scrollMs(100), SCROLL_MIN_MS);
  assert.equal(scrollMs(500), 900);
  assert.equal(scrollMs(-500), 900);
  assert.equal(scrollMs(5000), SCROLL_MAX_MS);
});

test("the movement eases in and out", () => {
  assert.equal(eased(100, 300, 0), 100);
  assert.equal(eased(100, 300, 0.5), 200);
  assert.equal(eased(100, 300, 1), 300);
  assert.ok(eased(100, 300, 0.1) - 100 < 20);
});
