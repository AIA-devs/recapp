import assert from "node:assert/strict";
import { test } from "node:test";
import { recapUrl } from "./recapUrl.js";

test("the recap address carries the origin, the recap and the query", () => {
  assert.equal(recapUrl("https://recapp.test", "687e5c68", { embed: "landing" }), "https://recapp.test/r/687e5c68?embed=landing");
  assert.equal(recapUrl("https://recapp.test", "687e5c68", { embed: "landing", autoplay: "force" }), "https://recapp.test/r/687e5c68?embed=landing&autoplay=force");
});

test("the viewer key is added last and an empty one is left out", () => {
  assert.equal(recapUrl("", "687e5c68", { embed: "landing" }, "key 1"), "/r/687e5c68?embed=landing&k=key+1");
  assert.equal(recapUrl("", "687e5c68", { embed: "landing" }, ""), "/r/687e5c68?embed=landing");
  assert.equal(recapUrl("", "687e5c68", {}), "/r/687e5c68");
});

test("the recap id is escaped and a missing one is written out as it always was", () => {
  assert.equal(recapUrl("", "a/b c", {}), "/r/a%2Fb%20c");
  assert.equal(recapUrl("", undefined, {}), "/r/undefined");
});
