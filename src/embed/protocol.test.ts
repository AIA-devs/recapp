import assert from "node:assert/strict";
import { test } from "node:test";
import { DriverFailure, DriverLink, PROTOCOL, embedOrigin, embedUrl, fromFrame, isAnswer, isCommand, isDriverEvent, viewerPressOf, type Command } from "./protocol.js";

const target = { find: "label", role: "", query: "Your name" } as const;

test("the frame's address is the page's host with the port of the proxy", () => {
  assert.equal(embedOrigin({ protocol: "http:", hostname: "claude-box" }, { port: 4932 }), "http://claude-box:4932");
  assert.equal(embedOrigin({ protocol: "http:", hostname: "::1" }, { port: 4932 }), "http://[::1]:4932");
  assert.equal(embedUrl({ protocol: "http:", hostname: "localhost" }, { port: 5001 }, "tasks?open=1"), "http://localhost:5001/tasks?open=1");
});

test("only the frame at the proxy's address is listened to", () => {
  const frame = {};
  assert.equal(fromFrame({ origin: "http://claude-box:4932", source: frame }, "http://claude-box:4932", frame), true);
  assert.equal(fromFrame({ origin: "http://claude-box:4821", source: frame }, "http://claude-box:4932", frame), false);
  assert.equal(fromFrame({ origin: "http://claude-box:4932", source: {} }, "http://claude-box:4932", frame), false);
  assert.equal(fromFrame({ origin: "http://claude-box:4932", source: null }, "http://claude-box:4932", null), false);
});

test("messages of another shape are not taken for the driver's", () => {
  assert.equal(isCommand({ recapp: PROTOCOL, id: 1, type: "find", target }), true);
  assert.equal(isCommand({ recapp: PROTOCOL, id: 1, type: "eval" }), false);
  assert.equal(isCommand({ recapp: 2, id: 1, type: "find" }), false);
  assert.equal(isAnswer({ recapp: PROTOCOL, id: 1, ok: true, result: {} }), true);
  assert.equal(isAnswer({ recapp: PROTOCOL, id: 1, ok: false, code: "not-found", error: "Nothing matches" }), true);
  assert.equal(isAnswer({ recapp: PROTOCOL, id: 1, ok: false, code: "whatever", error: "x" }), false);
  assert.equal(isAnswer({ id: 1, ok: true, result: {} }), false);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "ready", url: "/", title: "Tasks" }), true);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "ready", url: 3 }), false);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "typed", id: 2, key: "a" }), true);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "viewer", input: "pointer" }), true);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "viewer", input: "space" }), true);
  assert.equal(isDriverEvent({ recapp: PROTOCOL, event: "viewer", input: "thought" }), false);
  assert.equal(isDriverEvent("ready"), false);
});

test("a command is answered by its number", async () => {
  const sent: Command[] = [];
  const link = new DriverLink((command) => sent.push(command));
  const found = link.send("find", { target });
  const seen = link.send("look", {});
  assert.deepEqual(sent[0], { recapp: PROTOCOL, id: 1, type: "find", target });
  assert.equal(link.pending, 2);
  link.receive({ recapp: PROTOCOL, id: 2, ok: true, result: { url: "/", title: "T", viewport: { width: 1280, height: 800 }, scroll: { x: 0, y: 0 }, aria: "- button" } });
  link.receive({ recapp: PROTOCOL, id: 1, ok: true, result: { box: { x: 1, y: 2, width: 3, height: 4 }, options: null } });
  assert.deepEqual((await found).box, { x: 1, y: 2, width: 3, height: 4 });
  assert.equal((await seen).aria, "- button");
  assert.equal(link.pending, 0);
});

test("a refusal carries its reason and its kind", async () => {
  const link = new DriverLink(() => {});
  const found = link.send("find", { target });
  link.receive({ recapp: PROTOCOL, id: 1, ok: false, code: "not-found", error: 'Nothing on the page matches label "Your name"' });
  await assert.rejects(found, (error: unknown) => error instanceof DriverFailure && error.code === "not-found" && /Your name/.test(error.message));
});

test("events come back to the caller and answers do not", () => {
  const link = new DriverLink(() => {});
  assert.deepEqual(link.receive({ recapp: PROTOCOL, event: "viewer", input: "key" }), { recapp: PROTOCOL, event: "viewer", input: "key" });
  assert.equal(link.receive({ recapp: PROTOCOL, id: 9, ok: true, result: {} }), null);
  assert.equal(link.receive({ something: "else" }), null);
});

test("an action that takes the page elsewhere ends as a navigation, and a question in flight fails", async () => {
  const link = new DriverLink(() => {});
  const acted = link.send("act", { step: { text: "Opens the task", action: "click", find: "text", role: "", query: "Buy milk", value: "" }, pace: "show" });
  const seen = link.send("look", {});
  const event = link.receive({ recapp: PROTOCOL, event: "leaving" });
  assert.equal(event?.event, "leaving");
  assert.equal((await acted).navigating, true);
  await assert.rejects(seen, (error: unknown) => error instanceof DriverFailure && error.code === "gone");
});

test("a page that never answers is given up on", async () => {
  const link = new DriverLink(() => {});
  await assert.rejects(link.send("ping", {}, 5), (error: unknown) => error instanceof DriverFailure && error.code === "timeout");
  assert.equal(link.pending, 0);
});

test("a frame that cannot be written to fails the command at once", async () => {
  const link = new DriverLink(() => {
    throw new Error("The frame is gone");
  });
  await assert.rejects(link.send("ping", {}), (error: unknown) => error instanceof DriverFailure && error.code === "gone");
});

test("dropping the link fails everything that waits", async () => {
  const link = new DriverLink(() => {});
  const waiting = link.send("quiet", { limitMs: 1000 });
  link.drop();
  await assert.rejects(waiting, (error: unknown) => error instanceof DriverFailure && error.code === "gone");
});

test("takes a key the viewer pressed in the page only with its key and its modifiers", () => {
  const press = { key: " ", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false };
  assert.deepEqual(viewerPressOf(press), press);
  assert.deepEqual(viewerPressOf({ ...press, extra: "x" }), press);
  assert.equal(viewerPressOf({ ...press, key: "" }), null);
  assert.equal(viewerPressOf({ ...press, key: "x".repeat(41) }), null);
  assert.equal(viewerPressOf({ ...press, repeat: "no" }), null);
  assert.equal(viewerPressOf(null), null);
  assert.equal(viewerPressOf("Space"), null);
});
