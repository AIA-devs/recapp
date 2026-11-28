import assert from "node:assert/strict";
import { test } from "node:test";
import { actionForKey } from "../player/keys.js";
import { endsHold, HOLD_KEY_CODE, SpeechQueue, startsHold } from "./keys.js";

const press = { code: HOLD_KEY_CODE, repeat: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

test("the hold key starts a hold on the page, not while typing, repeating or with a modifier", () => {
  assert.equal(startsHold(press, "page"), true);
  assert.equal(startsHold(press, "text"), false);
  assert.equal(startsHold({ ...press, repeat: true }, "page"), false);
  assert.equal(startsHold({ ...press, ctrlKey: true }, "page"), false);
  assert.equal(startsHold({ ...press, metaKey: true }, "page"), false);
  assert.equal(startsHold({ ...press, code: "KeyK" }, "page"), false);
  assert.equal(endsHold({ code: HOLD_KEY_CODE }), true);
  assert.equal(endsHold({ code: "Space" }), false);
});

test("the hold key is not a key of the player", () => {
  for (const key of ["v", "V", "м", "М"]) {
    assert.equal(actionForKey({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false }, "page", "playing"), null);
  }
});

test("the parts of an answer are played in order, also when they arrive out of order", () => {
  const queue = new SpeechQueue<{ file: string }>();
  assert.equal(queue.next("q"), null);
  queue.add("q", 1, { file: "b" });
  assert.equal(queue.next("q"), null);
  queue.add("q", 0, { file: "a" });
  assert.deepEqual(queue.next("q"), { file: "a" });
  queue.advance("q");
  assert.deepEqual(queue.next("q"), { file: "b" });
  queue.advance("q");
  assert.equal(queue.drained("q"), true);
  assert.equal(queue.playedOf("q"), 2);
  queue.fill("q", [{ file: "x" }, { file: "y" }, { file: "c" }]);
  assert.deepEqual(queue.next("q"), { file: "c" });
});

test("a stopped answer plays nothing more", () => {
  const queue = new SpeechQueue<{ file: string }>();
  queue.add("q", 0, { file: "a" });
  queue.skip("q");
  queue.add("q", 1, { file: "b" });
  assert.equal(queue.next("q"), null);
  assert.equal(queue.playedOf("q"), 2);
});
