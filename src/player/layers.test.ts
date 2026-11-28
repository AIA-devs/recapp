import assert from "node:assert/strict";
import { test } from "node:test";
import type { Picture } from "./frame.js";
import { arrived, drawn, isReady, NO_LAYERS, pruned, swapped } from "./layers.js";

const view = (file: string): Picture => ({ snapshotId: 1, file, url: "/", before: false });
const page = (file: string, scroll: number): Picture => ({ snapshotId: 1, file, url: "/", before: true, page: { height: 2000, scroll } });
const shownFiles = (layers: ReturnType<typeof drawn>) => layers.filter((layer) => layer.shown).map((layer) => layer.file);

test("the first picture is drawn at once, there being nothing to keep", () => {
  const layers = swapped(NO_LAYERS, view("0011.png"), null);
  assert.deepEqual(drawn(layers, view("0011.png")), [{ file: "0011.png", picture: view("0011.png"), shown: true, front: true }]);
});

test("until a new picture has arrived, the last one stays drawn with its own place and scale, and the new one is hidden", () => {
  let layers = arrived(swapped(NO_LAYERS, view("0011.png"), null), "0011.png");
  const panning = page("0012-before-page.png", 4);
  layers = swapped(layers, panning, view("0011.png"));
  assert.deepEqual(drawn(layers, panning), [
    { file: "0011.png", picture: view("0011.png"), shown: true, front: false },
    { file: "0012-before-page.png", picture: panning, shown: false, front: true },
  ]);
  layers = arrived(layers, "0012-before-page.png");
  assert.deepEqual(shownFiles(drawn(layers, page("0012-before-page.png", 200))), ["0012-before-page.png"]);
});

test("a whole page that is left keeps its pan while the picture after the action arrives, and is never drawn at the scale of a view", () => {
  let layers = arrived(swapped(NO_LAYERS, page("0012-before-page.png", 479), null), "0012-before-page.png");
  const held = page("0012-before-page.png", 479);
  layers = swapped(layers, view("0012.png"), held);
  const layered = drawn(layers, view("0012.png"));
  assert.deepEqual(layered[0], { file: "0012-before-page.png", picture: held, shown: true, front: false }, "the page stays panned, at its own height");
  assert.equal(layered[1]?.shown, false);
  layers = arrived(layers, "0012.png");
  assert.deepEqual(shownFiles(drawn(layers, view("0012.png"))), ["0012.png"]);
});

test("the pictures an action is about to need are kept warm, and one that has arrived is drawn the moment it is wanted", () => {
  const coming = ["0012-before.png", "0012.png", "0012-before-page.png"];
  let layers = arrived(swapped(NO_LAYERS, view("0011.png"), null, coming), "0011.png");
  const warm = drawn(layers, view("0011.png"), coming);
  assert.deepEqual(
    warm.map((layer) => [layer.file, layer.shown]),
    [
      ["0011.png", true],
      ["0012-before.png", false],
      ["0012.png", false],
      ["0012-before-page.png", false],
    ],
  );
  layers = arrived(arrived(layers, "0012-before-page.png"), "0012.png");
  layers = swapped(layers, page("0012-before-page.png", 0), view("0011.png"), coming);
  assert.equal(isReady(layers), true);
  assert.deepEqual(shownFiles(drawn(layers, page("0012-before-page.png", 0), coming)), ["0012-before-page.png"], "no wait and nothing kept behind");
  layers = swapped(layers, view("0012.png"), page("0012-before-page.png", 479), coming);
  assert.deepEqual(shownFiles(drawn(layers, view("0012.png"), coming)), ["0012.png"]);
});

test("a picture that is no longer mounted has to arrive again", () => {
  let layers = arrived(swapped(NO_LAYERS, view("a.png"), null, ["b.png"]), "a.png");
  layers = arrived(layers, "b.png");
  layers = pruned(layers, []);
  assert.deepEqual(layers.loaded, ["a.png"]);
  layers = swapped(layers, view("b.png"), view("a.png"), []);
  assert.equal(isReady(layers), false);
  assert.equal(layers.back?.file, "a.png");
});

test("pictures that come faster than they arrive keep the last one that was drawn, and going back to it draws it at once", () => {
  let layers = arrived(swapped(NO_LAYERS, view("a.png"), null), "a.png");
  layers = swapped(layers, view("b.png"), view("a.png"));
  layers = swapped(layers, view("c.png"), view("b.png"));
  assert.equal(layers.back?.file, "a.png");
  layers = swapped(layers, view("a.png"), view("c.png"));
  assert.equal(isReady(layers), true);
  assert.equal(layers.back, null);
});

test("a moment without a picture draws none", () => {
  const layers = arrived(swapped(NO_LAYERS, view("a.png"), null), "a.png");
  const none = swapped(layers, null, view("a.png"));
  assert.equal(none.front, null);
  assert.deepEqual(drawn(none, null), []);
});
