import assert from "node:assert/strict";
import { test } from "node:test";
import { embedOrigins, pageFramers } from "./config.js";

test("the origins allowed to frame the player are read as a list and nothing is added without them", () => {
  assert.deepEqual(embedOrigins(undefined), []);
  assert.deepEqual(embedOrigins(""), []);
  assert.deepEqual(embedOrigins(" http://claude-box:4872 , https://recapp.example.test/landing/,http://claude-box:4872"), ["http://claude-box:4872", "https://recapp.example.test"]);
  assert.deepEqual(embedOrigins("claude-box:4872, javascript:alert(1), *, ftp://files.test"), []);
  assert.equal(pageFramers([]), null);
  assert.equal(pageFramers(["http://claude-box:4872"]), "frame-ancestors 'self' http://claude-box:4872");
});
