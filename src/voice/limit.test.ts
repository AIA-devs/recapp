import assert from "node:assert/strict";
import { test } from "node:test";
import { SlidingLimit } from "./limit.js";

test("twelve in a minute pass and the thirteenth does not", () => {
  const limit = new SlidingLimit(12, 60_000);
  for (let index = 0; index < 12; index++) assert.equal(limit.take("a", 1000 + index), true);
  assert.equal(limit.take("a", 2000), false);
  assert.equal(limit.take("b", 2000), true);
  assert.equal(limit.waitMs("a", 2000), 59_000);
  assert.equal(limit.take("a", 61_000), true);
  assert.equal(limit.take("a", 61_000), false);
});
