import assert from "node:assert/strict";
import { test } from "node:test";
import { AnswerStops } from "./answerStops.js";

test("dropping an answer sends its stop once, and dropping nothing sends nothing", () => {
  const sent: string[] = [];
  const stops = new AnswerStops((id) => sent.push(id));
  stops.drop(null);
  stops.drop("aaaaaaaaaaaa");
  stops.drop("aaaaaaaaaaaa");
  stops.drop("bbbbbbbbbbbb");
  assert.deepEqual(sent, ["aaaaaaaaaaaa", "bbbbbbbbbbbb"]);
});
