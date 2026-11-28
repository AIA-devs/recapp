import assert from "node:assert/strict";
import { test } from "node:test";
import { embedOriginFrom, frameScale, inStep, placeIn, planFrame, productAddress, reloadsPage, targetIndex } from "./embed.js";

test("the frame is sent to the place inside the product, whatever origin the show recorded", () => {
  assert.equal(placeIn("http://localhost:40595/#request"), "/#request");
  assert.equal(placeIn("http://localhost:4999/requests?r=2"), "/requests?r=2");
  assert.equal(placeIn("/?r=3#request"), "/?r=3#request");
  assert.equal(placeIn("about"), "/about");
});

test("only a change of document reloads the frame; a new fragment on the same document does not", () => {
  assert.equal(reloadsPage(null, "/#request"), true);
  assert.equal(reloadsPage("/", "/#request"), false);
  assert.equal(reloadsPage("/#top", "/#request"), false);
  assert.equal(reloadsPage("/", "/requests"), true);
  assert.equal(reloadsPage("/?r=2#request", "/?r=3#request"), true);
  assert.equal(reloadsPage("/requests", "/requests"), true, "going to the same address without a fragment loads it again");
});

test("the frame keeps the page's size and is scaled down to the stage as the pictures are", () => {
  assert.equal(frameScale({ width: 640, height: 400 }, { width: 1280, height: 800 }), 0.5);
  assert.equal(frameScale({ width: 1002, height: 900 }, { width: 1280, height: 800 }), 1002 / 1280);
  assert.equal(frameScale({ width: 0, height: 400 }, { width: 1280, height: 800 }), 1);
});

test("the embedded product's origin is the machine of the page on the proxy's port", () => {
  assert.equal(embedOriginFrom("?embed=4942&t=45000", "http:", "claude-box"), "http://claude-box:4942");
  assert.equal(embedOriginFrom("?t=4", "http:", "claude-box"), null);
  assert.equal(embedOriginFrom("?embed=evil.example", "http:", "claude-box"), null);
  assert.equal(embedOriginFrom("?embed=99999", "http:", "claude-box"), null);
  assert.equal(embedOriginFrom("?embed=4942", "http:", "::1"), "http://[::1]:4942");
});

test("the address bar shows the frame's place on the product's address", () => {
  assert.equal(productAddress("/requests", "http://localhost:40595/#request"), "http://localhost:40595/requests");
  assert.equal(productAddress(null, "http://localhost:40595/"), "http://localhost:40595/");
  assert.equal(productAddress("/x", null), "/x");
});

test("the frame plays the next step of the show when the show moves on by one", () => {
  assert.deepEqual(planFrame({ at: 2, target: 3, dirty: false, broken: null }), { kind: "step", index: 3 });
  assert.deepEqual(planFrame({ at: -1, target: 0, dirty: false, broken: null }), { kind: "step", index: 0 });
  assert.deepEqual(planFrame({ at: 2, target: 6, dirty: false, broken: null }), { kind: "step", index: 3 }, "a jump forward is played one step at a time");
  assert.deepEqual(planFrame({ at: 3, target: 3, dirty: false, broken: null }), { kind: "none" });
});

test("a seek backwards, a page the viewer changed, or a frame at no known step starts again from a clean page", () => {
  assert.deepEqual(planFrame({ at: 5, target: 2, dirty: false, broken: null }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: 3, target: 3, dirty: true, broken: null }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: null, target: 0, dirty: false, broken: null }), { kind: "fresh" });
});

test("nothing is played before the show reaches the product, or past a step that failed", () => {
  assert.deepEqual(planFrame({ at: null, target: null, dirty: false, broken: null }), { kind: "none" });
  assert.deepEqual(planFrame({ at: 3, target: 6, dirty: false, broken: 4 }), { kind: "none" });
  assert.deepEqual(planFrame({ at: 3, target: 2, dirty: false, broken: 4 }), { kind: "fresh" }, "seeking back before the failed step tries again from the start");
});

test("the frame is in step with the show only at the show's step, untouched and not past a failure", () => {
  assert.equal(inStep({ at: 3, target: 3, dirty: false, broken: null }), true);
  assert.equal(inStep({ at: 3, target: 4, dirty: false, broken: null }), false);
  assert.equal(inStep({ at: 3, target: 3, dirty: true, broken: null }), false);
  assert.equal(inStep({ at: 3, target: 5, dirty: false, broken: 4 }), false);
  assert.equal(inStep({ at: null, target: null, dirty: false, broken: null }), false);
});

test("the show's snapshot is found among the steps in their order", () => {
  assert.equal(targetIndex([0, 1, 2, 5], 5), 3);
  assert.equal(targetIndex([0, 1, 2, 5], 4), null);
  assert.equal(targetIndex([0, 1], null), null);
});
