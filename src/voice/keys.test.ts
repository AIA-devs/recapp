import assert from "node:assert/strict";
import { test } from "node:test";
import { SpeechQueue } from "./keys.js";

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
