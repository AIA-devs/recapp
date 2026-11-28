import assert from "node:assert/strict";
import { test } from "node:test";
import { DriverFailure } from "../embed/protocol.js";
import { FrameRoom, readPageAnswer, type FrameHost, type PageCommand } from "./frames.js";

function host(): FrameHost & { sent: PageCommand[] } {
  const sent: PageCommand[] = [];
  return { sent, send: (command) => sent.push(command) };
}

const STEP = { text: "Write the name", action: "fill" as const, find: "label" as const, role: "", query: "Name", value: "Ann" };

test("the copy's command goes to the viewer whose page is ready, the latest one when there are several", () => {
  const room = new FrameRoom();
  const first = host();
  const second = host();
  room.join(first);
  room.join(second);
  assert.equal(room.current(), null, "a page that has not said it is ready is not used");
  room.setReady(first, true);
  room.setReady(second, true);
  assert.equal(room.current(), second);
  room.setReady(second, false);
  assert.equal(room.current(), first);
});

test("an answer from the page settles the command it names", async () => {
  const room = new FrameRoom();
  const page = host();
  room.join(page);
  room.setReady(page, true);
  const acting = room.act(page, STEP, "show");
  assert.deepEqual(page.sent, [{ type: "page", id: 1, command: "act", step: STEP, pace: "show" }]);
  assert.equal(room.answer({ id: 99, ok: true, result: {} }), false, "an answer nobody waits for is ignored");
  assert.equal(room.answer({ id: 1, ok: true, result: { url: "/#request", title: "Clean Home" } }), true);
  assert.deepEqual(await acting, { url: "/#request", title: "Clean Home" });
  const looking = room.look(page);
  room.answer({ id: 2, ok: false, code: "outside-product", error: "The address is outside the product" });
  await assert.rejects(looking, (error: unknown) => error instanceof DriverFailure && error.code === "outside-product" && /outside the product/.test(error.message));
});

test("a page that goes away while the copy waits fails the command at once", async () => {
  const room = new FrameRoom();
  const page = host();
  const leave = room.join(page);
  room.setReady(page, true);
  const serializing = room.serialize(page);
  leave();
  await assert.rejects(serializing, /closed the page/);
  assert.equal(room.current(), null);
});

test("a session that goes to sleep fails what the copy waits for, and the page stays known", async () => {
  const room = new FrameRoom();
  const page = host();
  room.join(page);
  room.setReady(page, true);
  const looking = room.look(page);
  room.drop("The live page was put to sleep");
  await assert.rejects(looking, /put to sleep/);
  assert.equal(room.current(), page);
});

test("answers from the page are read strictly", () => {
  assert.deepEqual(readPageAnswer({ id: 3, ok: true, result: { aria: "- heading" } }), { id: 3, ok: true, result: { aria: "- heading" } });
  assert.deepEqual(readPageAnswer({ id: 3, ok: false, code: "covered", error: "Something covers it" }), { id: 3, ok: false, code: "covered", error: "Something covers it" });
  assert.deepEqual(readPageAnswer({ id: 3, ok: false, code: "nonsense" }), { id: 3, ok: false, code: "failed", error: "The viewer's page did not say why" });
  for (const broken of [null, [], { id: 0, ok: true, result: {} }, { id: 1.5, ok: true, result: {} }, { id: 2, ok: "yes" }, { id: 2, ok: true }]) assert.equal(readPageAnswer(broken), null, JSON.stringify(broken));
});
