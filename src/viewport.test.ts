import assert from "node:assert/strict";
import { test } from "node:test";
import { DESKTOP, PHONE, sizeLabel, sizesOf, sizesProblem, TABLET } from "./viewport.js";

test("a size step names one size, or two or three different sizes to show side by side", () => {
  assert.deepEqual(sizesOf("phone"), [PHONE]);
  assert.deepEqual(sizesOf("1440x900"), [{ width: 1440, height: 900 }]);
  assert.deepEqual(sizesOf("phone, tablet, desktop"), [PHONE, TABLET, DESKTOP]);
  assert.deepEqual(sizesOf("Phone,Desktop"), [PHONE, DESKTOP]);
  assert.deepEqual(sizesOf("phone + 1440x900"), [PHONE, { width: 1440, height: 900 }]);
  assert.deepEqual(sizesOf("phone, tablet and desktop"), [PHONE, TABLET, DESKTOP]);
  assert.equal(sizesOf(""), null);
  assert.equal(sizesOf("phone, watch"), null);
  assert.equal(sizesOf("phone, phone"), null);
  assert.equal(sizesOf("phone, 390x844"), null);
  assert.equal(sizesOf("phone, tablet, desktop, 1440x900"), null);
});

test("a size step that cannot be shown says why", () => {
  assert.equal(sizesProblem("phone, desktop"), null);
  assert.match(sizesProblem("phone, watch") ?? "", /"watch" is not a size RECAPP can show/);
  assert.match(sizesProblem("phone, tablet, desktop, 1440x900") ?? "", /names 4 sizes: RECAPP shows at most 3 side by side/);
  assert.match(sizesProblem("phone, phone") ?? "", /names the same size twice/);
  assert.match(sizesProblem("") ?? "", /is not a size RECAPP can show/);
});

test("a size is named the way the viewer knows it", () => {
  assert.equal(sizeLabel(PHONE), "Phone · 390 px");
  assert.equal(sizeLabel(TABLET), "Tablet · 768 px");
  assert.equal(sizeLabel(DESKTOP), "Desktop · 1280 px");
  assert.equal(sizeLabel({ width: 1440, height: 900 }), "1440 × 900");
});
