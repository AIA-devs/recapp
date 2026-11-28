import assert from "node:assert/strict";
import { test } from "node:test";
import { Budget, forPlatform, keyPlan, leavesScript, MAX_QUEUED_INPUTS, modifierChanges, nextPress, parseMessage, queueInput, requestOf, type Input, type KeyInput, type PointerInput } from "./input.js";

function pointer(action: PointerInput["action"], x = 10, y = 20, extra: Partial<PointerInput> = {}): PointerInput {
  return { type: "pointer", action, x, y, button: "left", deltaX: 0, deltaY: 0, ...extra };
}

function key(action: KeyInput["action"], name: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { type: "key", action, key: name, code: "", shift: false, control: false, alt: false, meta: false, ...extra };
}

test("a restore names a snapshot", () => {
  assert.deepEqual(parseMessage('{"type":"restore","snapshotId":4}'), { type: "restore", snapshotId: 4 });
  assert.equal(parseMessage('{"type":"restore","snapshotId":-1}'), null);
  assert.equal(parseMessage('{"type":"restore","snapshotId":1.5}'), null);
  assert.equal(parseMessage('{"type":"restore","snapshotId":"4"}'), null);
  assert.equal(parseMessage('{"type":"restore"}'), null);
});

test("a pointer message is read as the contract writes it", () => {
  assert.deepEqual(parseMessage('{"type":"pointer","action":"down","x":100,"y":50,"button":2,"deltaX":0,"deltaY":0}'), pointer("down", 100, 50, { button: "right" }));
  assert.deepEqual(parseMessage('{"type":"pointer","action":"wheel","x":1,"y":2,"deltaX":3,"deltaY":-40}'), pointer("wheel", 1, 2, { deltaX: 3, deltaY: -40 }));
  assert.deepEqual(parseMessage('{"type":"pointer","action":"move","x":7.5,"y":8.25}'), pointer("move", 7.5, 8.25));
});

test("a pointer outside the page is brought to its edge", () => {
  assert.deepEqual(parseMessage('{"type":"pointer","action":"move","x":-5,"y":9000}'), pointer("move", 0, 800));
  assert.deepEqual(parseMessage('{"type":"pointer","action":"move","x":5000,"y":-1}'), pointer("move", 1280, 0));
});

test("a pointer message with a wrong field is dropped", () => {
  assert.equal(parseMessage('{"type":"pointer","action":"drag","x":1,"y":2}'), null);
  assert.equal(parseMessage('{"type":"pointer","action":"move","x":"1","y":2}'), null);
  assert.equal(parseMessage('{"type":"pointer","action":"move","y":2}'), null);
  assert.equal(parseMessage('{"type":"pointer","action":"down","x":1,"y":2,"button":7}'), null);
  assert.equal(parseMessage('{"type":"pointer","action":"down","x":1,"y":2,"button":"0"}'), null);
  assert.equal(parseMessage('{"type":"pointer","action":"wheel","x":1,"y":2,"deltaY":"far"}'), null);
});

test("a key message is read with its modifiers, which default to off", () => {
  assert.deepEqual(parseMessage('{"type":"key","action":"down","key":"Enter","code":"Enter","shift":false,"control":true,"alt":false,"meta":false}'), key("down", "Enter", { code: "Enter", control: true }));
  assert.deepEqual(parseMessage('{"type":"key","action":"up","key":"a"}'), key("up", "a"));
  assert.equal(parseMessage('{"type":"key","action":"press","key":"a"}'), null);
  assert.equal(parseMessage('{"type":"key","action":"down","key":""}'), null);
  assert.equal(parseMessage('{"type":"key","action":"down","key":"a","shift":"yes"}'), null);
  assert.equal(parseMessage(JSON.stringify({ type: "key", action: "down", key: "x".repeat(100) })), null);
});

test("text is taken as typed, and empty or huge text is dropped", () => {
  assert.deepEqual(parseMessage('{"type":"text","text":"hello"}'), { type: "text", text: "hello" });
  assert.equal(parseMessage('{"type":"text","text":""}'), null);
  assert.equal(parseMessage('{"type":"text","text":5}'), null);
  assert.equal(parseMessage(JSON.stringify({ type: "text", text: "x".repeat(10_001) })), null);
});

test("anything that is not a known message is dropped", () => {
  for (const raw of ["", "nonsense", "null", "[]", '"restore"', "{}", '{"type":"status"}', '{"type":"sleep"}']) assert.equal(parseMessage(raw), null);
});

test("moving the pointer or releasing something keeps the page on the script", () => {
  assert.equal(leavesScript(pointer("move")), false);
  assert.equal(leavesScript(pointer("up")), false);
  assert.equal(leavesScript(key("up", "a")), false);
});

test("pressing, scrolling and typing leave the script", () => {
  assert.equal(leavesScript(pointer("down")), true);
  assert.equal(leavesScript(pointer("wheel")), true);
  assert.equal(leavesScript(key("down", "a")), true);
  assert.equal(leavesScript({ type: "text", text: "hi" }), true);
});

test("queued pointer moves collapse into the latest one", () => {
  const queue: Input[] = [];
  queueInput(queue, pointer("move", 1, 1));
  queueInput(queue, pointer("move", 2, 2));
  queueInput(queue, pointer("move", 3, 3));
  assert.deepEqual(queue, [pointer("move", 3, 3)]);
});

test("queued wheel turns add up at the latest position", () => {
  const queue: Input[] = [];
  queueInput(queue, pointer("wheel", 1, 1, { deltaY: 100 }));
  queueInput(queue, pointer("wheel", 2, 2, { deltaX: 5, deltaY: 50 }));
  assert.deepEqual(queue, [pointer("wheel", 2, 2, { deltaX: 5, deltaY: 150 })]);
});

test("a press between two moves keeps all three in order", () => {
  const queue: Input[] = [];
  for (const input of [pointer("move", 1, 1), pointer("down", 1, 1), pointer("up", 1, 1), pointer("move", 2, 2), key("down", "a"), key("down", "a")]) queueInput(queue, input);
  assert.deepEqual(
    queue.map((input) => (input.type === "pointer" ? input.action : input.type)),
    ["move", "down", "up", "move", "key", "key"],
  );
});

test("a full queue refuses more input but still takes the latest move", () => {
  const queue: Input[] = [];
  for (let index = 0; index < MAX_QUEUED_INPUTS; index++) assert.equal(queueInput(queue, key("down", "a")), true);
  assert.equal(queueInput(queue, key("down", "b")), false);
  assert.equal(queue.length, MAX_QUEUED_INPUTS);
  const moves: Input[] = [];
  for (let index = 0; index < MAX_QUEUED_INPUTS - 1; index++) queueInput(moves, key("down", "a"));
  queueInput(moves, pointer("move", 1, 1));
  assert.equal(queueInput(moves, pointer("move", 9, 9)), true);
  assert.deepEqual(moves[moves.length - 1], pointer("move", 9, 9));
});

test("two quick presses in one place count as a double click", () => {
  const first = nextPress(null, 1000, 50, 50, "left");
  const second = nextPress(first, 1200, 52, 51, "left");
  const third = nextPress(second, 1350, 52, 51, "left");
  assert.deepEqual([first.count, second.count, third.count], [1, 2, 3]);
});

test("a slow, distant or other-button press starts counting again", () => {
  const first = nextPress(null, 1000, 50, 50, "left");
  assert.equal(nextPress(first, 1600, 50, 50, "left").count, 1);
  assert.equal(nextPress(first, 1100, 90, 50, "left").count, 1);
  assert.equal(nextPress(first, 1100, 50, 50, "right").count, 1);
});

test("modifiers the message reports are pressed or released to match", () => {
  assert.deepEqual(modifierChanges(new Set(), key("down", "a", { shift: true, control: true })), { press: ["Shift", "Control"], release: [] });
  assert.deepEqual(modifierChanges(new Set(["Shift", "Alt"]), key("down", "a", { shift: true })), { press: [], release: ["Alt"] });
  assert.deepEqual(modifierChanges(new Set(["Meta"]), key("up", "a")), { press: [], release: ["Meta"] });
});

test("the modifier key itself is left to its own message", () => {
  assert.deepEqual(modifierChanges(new Set(), key("down", "Shift", { shift: true })), { press: [], release: [] });
  assert.deepEqual(modifierChanges(new Set(["Shift"]), key("up", "Shift")), { press: [], release: [] });
  assert.deepEqual(modifierChanges(new Set(["Shift"]), key("down", "Control", { control: true })), { press: [], release: ["Shift"] });
});

test("a character is pressed by what it types, and typed as text when the keyboard does not have it", () => {
  assert.deepEqual(keyPlan(key("down", "a", { code: "KeyA" })), { names: ["a"], text: "a" });
  assert.deepEqual(keyPlan(key("down", "ф", { code: "KeyA" })), { names: ["ф"], text: "ф" });
  assert.deepEqual(keyPlan(key("down", "\u{1F600}", { code: "" })), { names: ["\u{1F600}"], text: "\u{1F600}" });
});

test("a shortcut falls back to the physical key and never types text", () => {
  assert.deepEqual(keyPlan(key("down", "ф", { code: "KeyA", control: true })), { names: ["ф", "KeyA"], text: null });
  assert.deepEqual(keyPlan(key("down", "c", { code: "KeyC", meta: true })), { names: ["c", "KeyC"], text: null });
});

test("a named key is pressed by its name, then by its physical key", () => {
  assert.deepEqual(keyPlan(key("down", "Enter", { code: "NumpadEnter" })), { names: ["Enter", "NumpadEnter"], text: null });
  assert.deepEqual(keyPlan(key("down", "ArrowLeft")), { names: ["ArrowLeft"], text: null });
});

test("keys that type nothing on their own are skipped", () => {
  for (const name of ["Dead", "Unidentified", "Process", "AltGraph"]) assert.deepEqual(keyPlan(key("down", name, { code: "KeyE" })), { names: [], text: null });
});

test("a character made with AltGr is typed as text, not taken for a shortcut", () => {
  assert.deepEqual(keyPlan(key("down", "@", { code: "KeyQ", control: true, alt: true })), { names: [], text: "@" });
  assert.deepEqual(keyPlan(key("down", "\u20ac", { code: "KeyE", control: true, alt: true })), { names: [], text: "\u20ac" });
});

test("Control with Alt and a plain letter stays a shortcut", () => {
  assert.deepEqual(keyPlan(key("down", "k", { code: "KeyK", control: true, alt: true })), { names: ["k", "KeyK"], text: null });
});

test("a character made with Option on a Mac is typed as text", () => {
  assert.deepEqual(keyPlan(key("down", "\u00e5", { code: "KeyA", alt: true })), { names: ["\u00e5"], text: "\u00e5" });
});

test("a Mac's Command becomes Control where the browser runs on Linux or Windows", () => {
  assert.deepEqual(forPlatform(key("down", "c", { code: "KeyC", meta: true }), "linux"), key("down", "c", { code: "KeyC", control: true }));
  assert.deepEqual(forPlatform(key("down", "Meta", { code: "MetaLeft", meta: true }), "linux"), key("down", "Control", { code: "ControlLeft", control: true }));
  assert.deepEqual(forPlatform(key("up", "Meta", { code: "MetaRight" }), "win32"), key("up", "Control", { code: "ControlRight" }));
  assert.deepEqual(keyPlan(forPlatform(key("down", "v", { code: "KeyV", meta: true }), "linux")), { names: ["v", "KeyV"], text: null });
});

test("Command stays Command where the browser runs on a Mac, and other keys are untouched", () => {
  const command = key("down", "c", { code: "KeyC", meta: true });
  assert.equal(forPlatform(command, "darwin"), command);
  const plain = key("down", "a", { code: "KeyA", shift: true });
  assert.equal(forPlatform(plain, "linux"), plain);
});

test("a connection may send only so many bytes a second", () => {
  let now = 10_000;
  const budget = new Budget(1000, () => now);
  assert.equal(budget.take(600), true);
  assert.equal(budget.take(400), true);
  assert.equal(budget.take(1), false);
  now += 999;
  assert.equal(budget.take(1), false);
  now += 1;
  assert.equal(budget.take(1000), true);
  assert.equal(budget.take(1), false);
});

test("a message larger than the whole budget is never taken", () => {
  const budget = new Budget(1000, () => 5000);
  assert.equal(budget.take(1001), false);
  assert.equal(budget.take(1000), true);
});

test("the kind of a request is read even when the request is not valid", () => {
  assert.equal(requestOf('{"type":"restore","snapshotId":"x"}'), "restore");
  assert.equal(requestOf('{"type":"pointer"}'), "pointer");
  assert.equal(requestOf("not json"), "unknown");
  assert.equal(requestOf('{"type":5}'), "unknown");
  assert.equal(requestOf("null"), "unknown");
});
