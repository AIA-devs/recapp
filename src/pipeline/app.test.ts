import assert from "node:assert/strict";
import { test } from "node:test";
import { resetNote } from "./app.js";

test("a product without a reset command gets no word about resetting", () => {
  assert.equal(resetNote("", true), "");
  assert.equal(resetNote("", false), "");
});

test("an allowed reset is named in the note", () => {
  assert.equal(resetNote("npm run reset", true), ', after resetting its data with "npm run reset"');
});

test("a reset command that was not allowed is said, with the way to allow it", () => {
  assert.match(resetNote("npm run reset", false), /was not reset: "npm run reset" runs only when RECAPP is started with --reset/);
});
