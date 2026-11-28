import assert from "node:assert/strict";
import { test } from "node:test";
import { difference, sameLook } from "./look.js";

function picture(rows: number[][]): number[] {
  return rows.flatMap((row) => row.flatMap((value) => [value, value, value, 255]));
}

const PAGE = [
  [250, 250, 250, 250],
  [20, 20, 250, 250],
  [250, 250, 250, 250],
  [250, 120, 120, 250],
  [250, 250, 250, 250],
];

test("the same picture looks the same", () => {
  assert.equal(difference(picture(PAGE), picture(PAGE)), 0);
  assert.equal(sameLook(picture(PAGE), picture(PAGE)), true);
});

test("a picture of the page scrolled on does not look like the page", () => {
  const scrolled = [...PAGE.slice(2), [250, 250, 250, 250], [250, 250, 250, 250]];
  assert.ok(difference(picture(PAGE), picture(scrolled)) > 0.1);
  assert.equal(sameLook(picture(PAGE), picture(scrolled)), false);
});

test("a tiny change such as a caret or a hover tint still looks the same", () => {
  const tinted = PAGE.map((row) => [...row]);
  tinted[0]![0] = 240;
  assert.equal(sameLook(picture(PAGE), picture(tinted)), true);
});

test("pictures of different sizes never look the same", () => {
  assert.equal(difference(picture(PAGE), picture(PAGE.slice(1))), 1);
  assert.equal(difference([], []), 1);
});
