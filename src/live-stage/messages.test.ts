import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMessage } from "../live/input.js";
import {
  bytesOf,
  clickMessages,
  isBrowserShortcut,
  keyPress,
  planTyped,
  collapse,
  isEscapeTwice,
  parseServerMessage,
  MAX_TEXT,
  planPress,
  pointerMessage,
  textMessages,
  touches,
  TouchGesture,
  wheelMessage,
  type InputMessage,
  type KeyPressLike,
} from "./messages.js";

const PAGE = { width: 1280, height: 800 };
const AT = { x: 300, y: 200, inside: true };

function press(key: string, code: string, extra: Partial<KeyPressLike> = {}): KeyPressLike {
  return { key, code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, isComposing: false, ...extra };
}

test("pointer presses carry the page position and the button", () => {
  assert.deepEqual(pointerMessage("down", AT, 0), { type: "pointer", action: "down", x: 300, y: 200, button: 0, deltaX: 0, deltaY: 0 });
  assert.equal(pointerMessage("down", AT, 2).button, 2);
  assert.equal(pointerMessage("up", AT, 1).button, 1);
  assert.equal(pointerMessage("down", AT, 4).button, 0);
  assert.deepEqual(
    clickMessages(AT).map((message) => message.action),
    ["move", "down", "up"],
  );
});

test("a wheel turn becomes pixels whatever unit the browser counted in", () => {
  assert.deepEqual(wheelMessage(AT, { deltaX: 0, deltaY: 120, deltaMode: 0 }, PAGE), { type: "pointer", action: "wheel", x: 300, y: 200, button: 0, deltaX: 0, deltaY: 120 });
  assert.equal(wheelMessage(AT, { deltaX: 0, deltaY: 3, deltaMode: 1 }, PAGE)?.deltaY, 120);
  assert.equal(wheelMessage(AT, { deltaX: 1, deltaY: 0, deltaMode: 2 }, PAGE)?.deltaX, 800);
  assert.equal(wheelMessage(AT, { deltaX: 0, deltaY: -1e9, deltaMode: 0 }, PAGE)?.deltaY, -20_000);
  assert.equal(wheelMessage(AT, { deltaX: 0, deltaY: 0, deltaMode: 0 }, PAGE), null);
  assert.equal(wheelMessage(AT, { deltaX: Number.NaN, deltaY: 4, deltaMode: 0 }, PAGE), null);
});

test("a key that types a character is sent as a key alone, never also as text", () => {
  const plan = planPress(press("a", "KeyA"), "down");
  assert.deepEqual(plan, { kind: "send", message: { type: "key", action: "down", key: "a", code: "KeyA", shift: false, control: false, alt: false, meta: false } });
  const space = planPress(press(" ", "Space"), "down");
  assert.equal(space.kind, "send");
  assert.equal(space.kind === "send" && space.message.key, " ");
  assert.equal(planPress(press("a", "KeyA"), "up").kind, "send");
});

test("modifiers travel with the key", () => {
  const plan = planPress(press("A", "KeyA", { shiftKey: true, ctrlKey: true, altKey: true, metaKey: true }), "down");
  assert.ok(plan.kind === "send");
  assert.deepEqual([plan.message.shift, plan.message.control, plan.message.alt, plan.message.meta], [true, true, true, true]);
  const shift = planPress(press("Shift", "ShiftLeft", { shiftKey: true }), "down");
  assert.ok(shift.kind === "send" && shift.message.key === "Shift" && shift.message.shift);
  const enter = planPress(press("Enter", "Enter"), "down");
  assert.ok(enter.kind === "send" && enter.message.code === "Enter");
});

test("paste shortcuts are left to the paste event, which sends the text", () => {
  assert.deepEqual(planPress(press("v", "KeyV", { ctrlKey: true }), "down"), { kind: "paste" });
  assert.deepEqual(planPress(press("v", "KeyV", { metaKey: true }), "down"), { kind: "paste" });
  assert.deepEqual(planPress(press("V", "KeyV", { ctrlKey: true, shiftKey: true }), "down"), { kind: "paste" });
  assert.deepEqual(planPress(press("Insert", "Insert", { shiftKey: true }), "down"), { kind: "paste" });
  assert.equal(planPress(press("v", "KeyV", { ctrlKey: true, altKey: true }), "down").kind, "send");
  assert.deepEqual(textMessages("hello"), [{ type: "text", text: "hello" }]);
});

test("keys that are still being composed or cannot be named are not sent", () => {
  assert.deepEqual(planPress(press("a", "KeyA", { isComposing: true }), "down"), { kind: "ignore" });
  assert.deepEqual(planPress(press("Process", "KeyA"), "down"), { kind: "ignore" });
  assert.deepEqual(planPress(press("Unidentified", ""), "down"), { kind: "ignore" });
  assert.deepEqual(planPress(press("Dead", "Quote"), "down"), { kind: "ignore" });
  assert.deepEqual(planPress(press("", ""), "down"), { kind: "ignore" });
  assert.deepEqual(planPress(press("x".repeat(41), "KeyX"), "down"), { kind: "ignore" });
});

test("text is split into pieces the server accepts, without breaking characters", () => {
  assert.deepEqual(textMessages(""), []);
  assert.deepEqual(textMessages("one\r\ntwo\rthree"), [{ type: "text", text: "one\ntwo\nthree" }]);
  const long = "a".repeat(MAX_TEXT - 1) + "😀" + "b".repeat(10);
  const pieces = textMessages(long);
  assert.equal(pieces.length, 2);
  assert.equal(pieces[0]?.text, "a".repeat(MAX_TEXT - 1));
  assert.equal(pieces[1]?.text, "😀" + "b".repeat(10));
  assert.equal(pieces.map((piece) => piece.text).join(""), long);
});

test("every message the stage makes is one the server accepts as it was meant", () => {
  const made: InputMessage[] = [
    ...clickMessages(AT),
    pointerMessage("down", AT, 2),
    wheelMessage(AT, { deltaX: 3, deltaY: -40, deltaMode: 0 }, PAGE)!,
    ...textMessages("pasted"),
  ];
  const key = planPress(press("Enter", "Enter", { shiftKey: true }), "down");
  if (key.kind === "send") made.push(key.message);
  for (const message of made) {
    const parsed = parseMessage(JSON.stringify(message));
    assert.ok(parsed, `the server refused ${JSON.stringify(message)}`);
    assert.equal(parsed.type, message.type);
    if (parsed.type === "pointer" && message.type === "pointer") {
      assert.deepEqual([parsed.action, parsed.x, parsed.y, parsed.deltaX, parsed.deltaY], [message.action, message.x, message.y, message.deltaX, message.deltaY]);
      assert.equal(parsed.button, ["left", "middle", "right"][message.button]);
    }
  }
});

test("presses, wheels and text touch the page, moves and releases do not", () => {
  assert.equal(touches(pointerMessage("move", AT)), false);
  assert.equal(touches(pointerMessage("up", AT)), false);
  assert.equal(touches(pointerMessage("down", AT)), true);
  assert.equal(touches(wheelMessage(AT, { deltaX: 0, deltaY: 5, deltaMode: 0 }, PAGE)!), true);
  const up = planPress(press("a", "KeyA"), "up");
  assert.ok(up.kind === "send" && !touches(up.message));
  const down = planPress(press("a", "KeyA"), "down");
  assert.ok(down.kind === "send" && touches(down.message));
  assert.equal(touches({ type: "text", text: "x" }), true);
});

test("Escape twice within a moment gives the keyboard back", () => {
  const escape = press("Escape", "Escape");
  assert.equal(isEscapeTwice(escape, null, 1000), false);
  assert.equal(isEscapeTwice(escape, 1000, 1400), true);
  assert.equal(isEscapeTwice(escape, 1000, 1700), false);
  assert.equal(isEscapeTwice(press("Escape", "Escape", { shiftKey: true }), 1000, 1100), false);
  assert.equal(isEscapeTwice(press("a", "KeyA"), 1000, 1100), false);
});

test("a short touch is a click where it started", () => {
  const gesture = new TouchGesture(100, 100, AT, 0.5);
  assert.equal(gesture.move(103, 104), null);
  assert.equal(gesture.dragged, false);
  assert.deepEqual(gesture.end(), clickMessages(AT));
});

test("a drag scrolls the page under the finger by the distance in page pixels", () => {
  const gesture = new TouchGesture(100, 300, AT, 0.25);
  const first = gesture.move(100, 280);
  assert.deepEqual(first, { type: "pointer", action: "wheel", x: 300, y: 200, button: 0, deltaX: 0, deltaY: 80 });
  assert.equal(gesture.dragged, true);
  assert.deepEqual(gesture.move(110, 290), { type: "pointer", action: "wheel", x: 300, y: 200, button: 0, deltaX: -40, deltaY: -40 });
  assert.equal(gesture.move(110, 290), null);
  assert.deepEqual(gesture.end(), []);
});

test("queued moves keep only the latest and queued wheels add up", () => {
  const queue: InputMessage[] = [];
  collapse(queue, pointerMessage("move", { x: 1, y: 1, inside: true }));
  collapse(queue, pointerMessage("move", { x: 2, y: 2, inside: true }));
  collapse(queue, pointerMessage("down", AT));
  collapse(queue, wheelMessage(AT, { deltaX: 0, deltaY: 10, deltaMode: 0 }, PAGE)!);
  collapse(queue, wheelMessage(AT, { deltaX: 5, deltaY: 10, deltaMode: 0 }, PAGE)!);
  assert.deepEqual(
    queue.map((message) => (message.type === "pointer" ? [message.action, message.x, message.deltaX, message.deltaY] : message.type)),
    [
      ["move", 2, 0, 0],
      ["down", 300, 0, 0],
      ["wheel", 300, 5, 20],
    ],
  );
});

test("status and refusal messages from the server are read, anything else is ignored", () => {
  assert.deepEqual(parseServerMessage(JSON.stringify({ type: "status", state: "ready", snapshotId: 3, offScript: true, url: "http://localhost:4000/", warning: "w", error: null })), {
    type: "status",
    status: { state: "ready", snapshotId: 3, offScript: true, url: "http://localhost:4000/", warning: "w", error: null },
  });
  assert.deepEqual(parseServerMessage(JSON.stringify({ type: "status", state: "waking" })), {
    type: "status",
    status: { state: "waking", snapshotId: null, offScript: false, url: null, warning: null, error: null },
  });
  assert.deepEqual(parseServerMessage(JSON.stringify({ type: "refused", request: "restore", reason: "No snapshot 9" })), { type: "refused", request: "restore", reason: "No snapshot 9" });
  assert.equal(parseServerMessage(JSON.stringify({ type: "refused", request: "restore" }))?.type, "refused");
  assert.equal(parseServerMessage(JSON.stringify({ type: "status", state: "dreaming" })), null);
  assert.equal(parseServerMessage(JSON.stringify({ type: "frame" })), null);
  assert.equal(parseServerMessage("[1,2]"), null);
  assert.equal(parseServerMessage("not json"), null);
});

test("a status from the stream keeps where the product can be embedded, or why it cannot", () => {
  const base = { type: "status", state: "ready", snapshotId: null, offScript: false, url: null, warning: null, error: null };
  assert.deepEqual(parseServerMessage(JSON.stringify({ ...base, embed: { port: 41951 } })), { type: "status", status: { state: "ready", snapshotId: null, offScript: false, url: null, warning: null, error: null, embed: { port: 41951 } } });
  assert.deepEqual(parseServerMessage(JSON.stringify({ ...base, embedProblem: "The product listens on more than one port." })), { type: "status", status: { state: "ready", snapshotId: null, offScript: false, url: null, warning: null, error: null, embedProblem: "The product listens on more than one port." } });
  for (const port of [0, 70000, 1.5, "4000"]) assert.equal(parseServerMessage(JSON.stringify({ ...base, embed: { port } }))?.type === "status" && "embed" in ((parseServerMessage(JSON.stringify({ ...base, embed: { port } })) as { status: object }).status), false, String(port));
});

test("the browser keeps its own shortcuts: reload, find, print, save, zoom, the address bar and devtools", () => {
  const browser = [
    press("F5", "F5"),
    press("r", "KeyR", { ctrlKey: true }),
    press("r", "KeyR", { metaKey: true }),
    press("R", "KeyR", { ctrlKey: true, shiftKey: true }),
    press("f", "KeyF", { ctrlKey: true }),
    press("p", "KeyP", { metaKey: true }),
    press("s", "KeyS", { ctrlKey: true }),
    press("=", "Equal", { ctrlKey: true }),
    press("-", "Minus", { metaKey: true }),
    press("0", "Digit0", { ctrlKey: true }),
    press("l", "KeyL", { ctrlKey: true }),
    press("d", "KeyD", { altKey: true }),
    press("F6", "F6"),
    press("I", "KeyI", { ctrlKey: true, shiftKey: true }),
    press("ˆ", "KeyI", { metaKey: true, altKey: true }),
    press("к", "KeyR", { ctrlKey: true }),
  ];
  for (const shortcut of browser) {
    assert.equal(isBrowserShortcut(shortcut), true, `${shortcut.key} with ${JSON.stringify(shortcut)}`);
    assert.deepEqual(planPress(shortcut, "down"), { kind: "browser" });
  }
  const page = [
    press("a", "KeyA", { ctrlKey: true }),
    press("c", "KeyC", { metaKey: true }),
    press("z", "KeyZ", { ctrlKey: true }),
    press("b", "KeyB", { ctrlKey: true }),
    press("k", "KeyK", { metaKey: true }),
    press("∂", "KeyD", { altKey: true }),
    press("ArrowLeft", "ArrowLeft", { altKey: true }),
    press("Enter", "Enter"),
    press("Tab", "Tab"),
    press("r", "KeyR"),
  ];
  for (const key of page) assert.equal(planPress(key, "down").kind, "send", `${key.key} with ${JSON.stringify(key)}`);
});

test("what an on-screen keyboard or a text field types becomes text or a key, never both", () => {
  assert.deepEqual(planTyped({ inputType: "insertText", data: "é" }), [{ type: "text", text: "é" }]);
  assert.deepEqual(planTyped({ inputType: "insertReplacementText", data: "their" }), [{ type: "text", text: "their" }]);
  assert.deepEqual(planTyped({ inputType: "insertLineBreak", data: null }), keyPress("Enter", "Enter"));
  assert.deepEqual(planTyped({ inputType: "deleteContentBackward", data: null }), keyPress("Backspace", "Backspace"));
  assert.deepEqual(planTyped({ inputType: "deleteContentForward", data: null }), keyPress("Delete", "Delete"));
  assert.deepEqual(planTyped({ inputType: "insertCompositionText", data: "に" }), []);
  assert.deepEqual(planTyped({ inputType: "insertFromPaste", data: "pasted" }), []);
  assert.deepEqual(planTyped({ inputType: "insertText", data: null }), []);
  assert.deepEqual(
    keyPress("Enter", "Enter").map((message) => message.action),
    ["down", "up"],
  );
});

test("a pasted text piece fits the server's limit on characters and on bytes per message", () => {
  const worst = textMessages("\u0001".repeat(MAX_TEXT + 5));
  assert.equal(worst.length, 2);
  for (const piece of worst) {
    assert.ok(parseMessage(JSON.stringify(piece)), "the server refused a piece");
    assert.ok(bytesOf(piece) <= 64 * 1024, `a piece is ${bytesOf(piece)} bytes`);
  }
  assert.equal(parseMessage(JSON.stringify({ type: "text", text: "a".repeat(MAX_TEXT + 1) })), null);
});
