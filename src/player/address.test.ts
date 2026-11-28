import assert from "node:assert/strict";
import { test } from "node:test";
import { shownAddress } from "./address.js";

test("the address above the stage is the place inside the product, without where it runs", () => {
  assert.equal(shownAddress("http://localhost:43419/"), "/");
  assert.equal(shownAddress("http://localhost:43419/requests"), "/requests");
  assert.equal(shownAddress("http://localhost:43419/#request"), "/#request");
  assert.equal(shownAddress("http://127.0.0.1:4870/ideas?sort=votes#top"), "/ideas?sort=votes#top");
});

test("what is not an address is shown as it is", () => {
  assert.equal(shownAddress(""), "");
  assert.equal(shownAddress("about:blank"), "blank");
  assert.equal(shownAddress("not an address"), "not an address");
});
