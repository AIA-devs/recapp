import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACTION_REST_MS,
  actionLength,
  actionPace,
  acted,
  CLEAR_KEYS,
  CLICK_MS,
  clickShare,
  HOLD_MS,
  KEY_MS,
  keyGap,
  MOVE_MS,
  OUTLINE_MS,
  REACT_MS,
  REST_MS,
  travelled,
  TYPING_CAP_MS,
  typedAt,
  aimShare,
  resultShare,
  segmentPace,
} from "./pace.js";
import { RESULT_PAUSE_MS, scrollMs } from "./scroll.js";

const click = { action: "click", value: "" } as const;
const phone = { action: "fill", value: "+1 212 555 0203" } as const;

test("a click is outlined, travelled to, rested on, clicked and then held, which takes about four seconds", () => {
  const pace = actionPace(click, actionLength(click));
  assert.equal(pace.moveFrom, OUTLINE_MS);
  assert.equal(pace.moveUntil, OUTLINE_MS + MOVE_MS);
  assert.equal(pace.actAt, OUTLINE_MS + MOVE_MS + REST_MS);
  assert.equal(pace.actUntil, pace.actAt + CLICK_MS);
  assert.equal(pace.swapAt, pace.actUntil + REACT_MS);
  assert.equal(pace.length, pace.swapAt + HOLD_MS);
  assert.equal(actionLength(click), 3950);
});

test("typing a phone number goes key by key at a readable pace", () => {
  assert.equal(keyGap(phone.value), KEY_MS);
  const pace = actionPace(phone, actionLength(phone));
  assert.equal(pace.keyGapMs, KEY_MS);
  assert.equal(pace.actUntil - pace.actAt, (15 + CLEAR_KEYS) * KEY_MS);
  assert.equal(actionLength(phone), 5430);
  const first = pace.actAt + CLEAR_KEYS * KEY_MS;
  assert.equal(typedAt(pace, phone.value, pace.actAt - 1), null);
  assert.equal(typedAt(pace, phone.value, pace.actAt), "", "the field is emptied first");
  assert.equal(typedAt(pace, phone.value, first), "+");
  assert.equal(typedAt(pace, phone.value, first + 4 * KEY_MS + 50), "+1 21");
  assert.equal(typedAt(pace, phone.value, pace.actUntil), phone.value);
  assert.equal(typedAt(pace, phone.value, pace.swapAt), null, "the page after the action shows the value itself");
});

test("a long value is typed faster so the typing never takes much more than the cap", () => {
  const long = { action: "fill", value: "x".repeat(120) } as const;
  assert.equal(keyGap(long.value), Math.floor(TYPING_CAP_MS / 120));
  const pace = actionPace(long, actionLength(long));
  assert.ok(pace.actUntil - pace.actAt <= TYPING_CAP_MS + CLEAR_KEYS * KEY_MS);
  assert.equal(keyGap("y".repeat(1000)), 0, "a value too long to type key by key appears at once");
  assert.equal(typedAt(actionPace({ action: "fill", value: "y".repeat(1000) }, 4000), "y".repeat(1000), 1800), "y".repeat(1000));
  assert.equal(keyGap(""), 0);
});

test("the cursor waits, eases to the target and rests there, and the click happens after the rest", () => {
  const pace = actionPace(click, actionLength(click));
  assert.equal(travelled(pace, 0), 0);
  assert.equal(travelled(pace, pace.moveFrom), 0);
  assert.ok(travelled(pace, pace.moveFrom + MOVE_MS * 0.1) < 0.1);
  assert.ok(Math.abs(travelled(pace, pace.moveFrom + MOVE_MS / 2) - 0.5) < 1e-9);
  assert.equal(travelled(pace, pace.moveUntil), 1);
  assert.equal(acted(pace, pace.actAt - 1), false);
  assert.equal(acted(pace, pace.actAt), true);
  assert.equal(clickShare(pace, pace.actAt - 1), null);
  assert.equal(clickShare(pace, pace.actAt), 0);
  assert.equal(clickShare(pace, pace.actAt + CLICK_MS / 2), 0.5);
  assert.equal(clickShare(pace, pace.actUntil), null);
});

test("a recording longer than the action stretches only the time the result stays on screen", () => {
  const length = actionLength(click, { durationMs: 7000.4 });
  assert.equal(length, 7001 + ACTION_REST_MS);
  assert.equal(actionLength(click, { durationMs: 900 }), actionLength(click));
  const natural = actionPace(click, actionLength(click));
  const told = actionPace(click, length);
  assert.deepEqual({ ...told, length: 0 }, { ...natural, length: 0 });
  assert.equal(told.length, length);
});

test("an action of a timeline made before keeps its order of things within the second it was given", () => {
  const pace = actionPace(phone, 1200);
  assert.equal(pace.length, 1200);
  assert.ok(pace.moveFrom < pace.moveUntil && pace.moveUntil < pace.actAt && pace.actAt < pace.actUntil && pace.actUntil < pace.swapAt && pace.swapAt < 1200);
  assert.equal(typedAt(pace, phone.value, pace.actUntil), phone.value);
});

test("an action without a target only waits a moment before the page changes", () => {
  const goto = actionPace({ action: "goto", value: "/" }, actionLength({ action: "goto", value: "/" }));
  assert.equal(goto.moveFrom, goto.moveUntil);
  assert.equal(goto.actAt, goto.actUntil);
  assert.ok(goto.swapAt > 0 && goto.length >= goto.swapAt + HOLD_MS);
  const press = actionPace({ action: "press", value: "Enter" }, 3000);
  assert.ok(press.actUntil > press.actAt);
});

test("changing the size of the window has no target and takes no time to do, like opening a page", () => {
  const goto = { action: "goto", value: "/" } as const;
  const resize = { action: "viewport", value: "phone" } as const;
  const pace = actionPace(resize, actionLength(resize));
  assert.equal(pace.scrollUntil, 0);
  assert.equal(pace.moveFrom, pace.moveUntil);
  assert.equal(pace.actAt, pace.actUntil);
  assert.equal(actionLength(resize), actionLength(goto));
  assert.deepEqual(pace, actionPace(goto, actionLength(goto)));
});

test("a target that has to be brought into view is scrolled to first, and the cursor travels after", () => {
  const plain = actionPace(click, actionLength(click));
  const length = actionLength(click, null, { toTarget: 500, toResult: 0 });
  const scrolled = actionPace(click, length, { toTarget: 500, toResult: 0 });
  assert.equal(scrolled.scrollUntil, scrollMs(500));
  assert.equal(scrolled.moveFrom, scrollMs(500) + OUTLINE_MS);
  assert.equal(scrolled.actAt, plain.actAt + scrollMs(500));
  assert.equal(length, plain.length + scrollMs(500));
  assert.equal(aimShare(scrolled, 0), 0);
  assert.equal(aimShare(scrolled, scrolled.scrollUntil / 2), 0.5);
  assert.equal(aimShare(scrolled, scrolled.scrollUntil), 1);
  assert.equal(aimShare(plain, 0), 1, "nothing to scroll: the page is where it should be");
});

test("a result outside the view is scrolled to after the page changes, and then held", () => {
  const plain = actionPace(click, actionLength(click));
  const scrolls = { toTarget: 0, toResult: 300 };
  const pace = actionPace(click, actionLength(click, null, scrolls), scrolls);
  assert.equal(pace.actAt, plain.actAt);
  assert.equal(pace.swapAt, plain.swapAt);
  assert.equal(pace.resultFrom, pace.swapAt + RESULT_PAUSE_MS);
  assert.equal(pace.resultUntil, pace.resultFrom + scrollMs(300));
  assert.equal(pace.length, pace.resultUntil + HOLD_MS);
  assert.equal(resultShare(pace, pace.resultFrom), 0);
  assert.equal(resultShare(pace, (pace.resultFrom + pace.resultUntil) / 2), 0.5);
  assert.equal(resultShare(pace, pace.length), 1);
  assert.equal(plain.resultFrom, plain.swapAt);
  assert.equal(plain.resultUntil, plain.swapAt, "nothing to scroll: no time is added");
});

test("the pace of a segment comes from its length and the scrolls it carries", () => {
  const scrolls = { toTarget: 200, toResult: 0 };
  const segment = { start: 1000, end: 1000 + actionLength(click, null, scrolls), scrolls };
  assert.deepEqual(segmentPace(click, segment), actionPace(click, segment.end - segment.start, scrolls));
  assert.deepEqual(segmentPace(click, { start: 0, end: 3950 }), actionPace(click, 3950));
});
