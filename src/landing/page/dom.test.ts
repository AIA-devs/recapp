import assert from "node:assert/strict";
import { test } from "node:test";
import { pressable, typing } from "./dom.js";

function element(tagName: string, extra: Record<string, unknown> = {}): unknown {
  return { tagName, ...extra };
}

test("typing is true for fields and editable elements only", () => {
  for (const tag of ["INPUT", "TEXTAREA", "SELECT"]) assert.equal(typing(element(tag)), true, tag);
  assert.equal(typing(element("DIV", { isContentEditable: true })), true);
  for (const tag of ["DIV", "BUTTON", "A", "BODY"]) assert.equal(typing(element(tag)), false, tag);
});

test("typing is false for anything that is not an element", () => {
  for (const target of [null, undefined, {}, "INPUT", 3, { tagName: 3 }]) assert.equal(typing(target), false);
});

test("pressable asks the element whether it sits in a link or a button", () => {
  const asked: string[] = [];
  const inside = {
    closest(selector: string) {
      asked.push(selector);
      return {};
    },
  };
  const outside = { closest: () => null };
  assert.equal(pressable(inside), true);
  assert.deepEqual(asked, ["a[href], button"]);
  assert.equal(pressable(outside), false);
});

test("pressable is false for anything that cannot be asked", () => {
  for (const target of [null, undefined, {}, { closest: "a" }, "button"]) assert.equal(pressable(target), false);
});
