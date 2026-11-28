import assert from "node:assert/strict";
import { test } from "node:test";
import { PlayerController } from "./controller.js";
import { SurfaceChoice } from "./surface.js";
import { ManualClock, say, timelineOf } from "./testing.js";
import { VisualPointer } from "./visual.js";

function setup() {
  const clock = new ManualClock();
  const timeline = timelineOf([{ title: "Talk", relatesTo: [1], beats: [say("One sentence that takes a while to say."), say("Another sentence after it.")], visual: { kind: "none", source: "", caption: "" } }]);
  const player = new PlayerController(timeline, clock);
  const pointer = new VisualPointer(player);
  const choice = new SurfaceChoice(player, pointer);
  return { clock, player, pointer, choice };
}

test("choosing a surface by hand pauses the show and keeps the choice with the live page as it was", () => {
  const { clock, player, choice } = setup();
  player.play();
  clock.runOn(500);
  choice.choose("visual", false);
  assert.equal(player.getState().status, "paused");
  assert.deepEqual(choice.get(), { surface: "visual", pageInUse: false, time: 500 });
  choice.choose("page", true);
  assert.deepEqual(choice.get(), { surface: "page", pageInUse: true, time: 500 });
});

test("the choice stands while the show stays where it is, and the show's own choice takes over once it plays on", () => {
  const { clock, player, choice } = setup();
  let changes = 0;
  choice.subscribe(() => changes++);
  choice.choose("page", false);
  clock.runOn(100);
  assert.equal(choice.get()?.surface, "page");
  player.play();
  assert.equal(choice.get(), null);
  assert.equal(changes, 2);
});

test("a seek forgets the choice, a pause on the same moment keeps it", () => {
  const { player, choice } = setup();
  player.seek(300);
  choice.choose("visual", false);
  player.pause();
  assert.equal(choice.get()?.surface, "visual");
  player.seek(900);
  assert.equal(choice.get(), null);
});

test("a new pointing at the picture replaces the choice, and clearing the pointing does not bring it back", () => {
  const { player, pointer, choice } = setup();
  player.seek(200);
  choice.choose("page", false);
  assert.ok(pointer.show({ pointIndex: 0, ids: ["row-1"], text: "" }));
  assert.equal(choice.get(), null);
  choice.choose("page", false);
  assert.equal(choice.get()?.surface, "page");
  pointer.clear();
  assert.equal(choice.get()?.surface, "page");
});

test("after destroy nothing is held or told", () => {
  const { player, choice } = setup();
  let changes = 0;
  choice.subscribe(() => changes++);
  choice.choose("visual", false);
  choice.destroy();
  assert.equal(choice.get(), null);
  player.seek(1000);
  assert.equal(changes, 1);
});
