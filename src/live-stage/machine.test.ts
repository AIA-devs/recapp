import assert from "node:assert/strict";
import { test } from "node:test";
import { ASLEEP, type LiveStatus } from "../live/status.js";
import { INITIAL_STAGE, stepStage, type ShowMoment, type StageEvent, type StageState, type StageStep } from "./machine.js";
import { clickMessages, pointerMessage, type InputMessage } from "./messages.js";

const AT = { x: 600, y: 300, inside: true };
const PLAYING: ShowMoment = { time: 12_000, playing: true, target: 2 };
const CLICK = clickMessages(AT);
const MOVE = pointerMessage("move", AT);
const DOWN = pointerMessage("down", AT);
const UP = pointerMessage("up", AT);

function status(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): LiveStatus {
  return { ...ASLEEP, state, ...extra };
}

class Stage {
  state: StageState = INITIAL_STAGE;
  sent: unknown[] = [];
  last: StageStep | null = null;

  constructor(public now: ShowMoment = PLAYING) {}

  on(event: StageEvent): StageStep {
    this.last = stepStage(this.state, event, this.now);
    this.state = this.last.state;
    this.sent.push(...this.last.send);
    return this.last;
  }

  status(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): StageStep {
    return this.on({ type: "status", status: status(state, extra) });
  }

  input(...input: InputMessage[]): StageStep {
    return this.on({ type: "input", input });
  }

  take(): unknown[] {
    const sent = this.sent;
    this.sent = [];
    return sent;
  }
}

function connected(now: ShowMoment = PLAYING, live: LiveStatus = status("ready", { snapshotId: 0 })): Stage {
  const stage = new Stage(now);
  stage.on({ type: "connected" });
  stage.on({ type: "status", status: live });
  stage.take();
  return stage;
}

test("the stage starts on the show and only connects in the background", () => {
  const stage = new Stage();
  assert.equal(stage.state.mode, "show");
  const step = stage.on({ type: "connected" });
  assert.deepEqual(step.send, []);
  stage.status("waking");
  stage.status("ready");
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
});

test("a move over the show does not leave it", () => {
  const stage = connected();
  const step = stage.input(MOVE);
  assert.equal(stage.state.mode, "show");
  assert.equal(step.player, null);
  assert.deepEqual(stage.take(), []);
});

test("a click on the show pauses it, asks for a restore and holds the click until the page is there", () => {
  const stage = connected();
  const step = stage.input(MOVE, DOWN);
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  assert.deepEqual(stage.state.left, PLAYING);

  stage.input(UP);
  stage.status("restoring", { snapshotId: null });
  stage.status("restoring", { snapshotId: 0 });
  stage.status("restoring", { snapshotId: 1 });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), []);

  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.cause, "viewer");
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP]);
});

test("input that arrives while going live is kept in order, with moves folded", () => {
  const stage = connected();
  stage.input(DOWN);
  stage.input(UP);
  stage.input(pointerMessage("move", { x: 1, y: 1, inside: true }));
  stage.input(pointerMessage("move", { x: 2, y: 2, inside: true }));
  stage.input({ type: "text", text: "hello" });
  stage.take();
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.deepEqual(stage.take(), [DOWN, UP, pointerMessage("move", { x: 2, y: 2, inside: true }), { type: "text", text: "hello" }]);
});

test("a status left over from waking does not count as the restore being done", () => {
  const stage = connected(PLAYING, status("asleep"));
  stage.input(...CLICK);
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("waking");
  stage.status("ready", { snapshotId: null });
  assert.equal(stage.state.mode, "going");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), CLICK);
});

test("someone else's restore finishing first is waited out", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.status("restoring", { snapshotId: 0 });
  stage.status("ready", { snapshotId: 4 });
  assert.equal(stage.state.mode, "going");
  stage.status("restoring", { snapshotId: 1 });
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), CLICK);
});

test("when the page is already at the snapshot the click goes straight through", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  const step = stage.input(MOVE, DOWN);
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }, MOVE, DOWN]);
  stage.input(UP);
  assert.deepEqual(stage.take(), [UP]);
});

test("a page that is at the snapshot but was acted on is restored first", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2, offScript: true }));
  stage.input(DOWN);
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
});

test("a restore that stops short goes live but does not send the held click", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.status("restoring", { snapshotId: 0 });
  stage.status("ready", { snapshotId: 0, warning: "The live page could not be brought to snapshot 2" });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.dropped, true);
  assert.deepEqual(stage.take(), []);
  stage.on({ type: "dismiss" });
  assert.equal(stage.state.dropped, false);
});

test("a restore that ends with a warning at the snapshot still sends the click", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2, warning: "The live page may not be exactly at snapshot 2" });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.dropped, false);
  assert.deepEqual(stage.take(), CLICK);
});

test("a refused restore stops going live, drops the click and can be tried again", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.on({ type: "refused", request: "restore", reason: "This recap has no snapshot 2" });
  assert.equal(stage.state.mode, "going");
  assert.equal(stage.state.phase, "stopped");
  assert.equal(stage.state.refused, "This recap has no snapshot 2");
  stage.input(...CLICK);
  assert.deepEqual(stage.state.held, []);
  stage.on({ type: "retry" });
  assert.equal(stage.state.refused, null);
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("a session that fails while going live says so and wakes again on retry", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.status("failed", { error: "The product exited" });
  assert.equal(stage.state.phase, "stopped");
  assert.deepEqual(stage.state.held, []);
  stage.on({ type: "retry" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("waking");
  stage.status("ready");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
});

test("a click before the stream is open is held until it opens and the page is restored", () => {
  const stage = new Stage();
  const step = stage.input(...CLICK);
  assert.equal(stage.state.mode, "going");
  assert.equal(stage.state.phase, "connecting");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), []);
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("waking");
  stage.status("ready");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.deepEqual(stage.take(), CLICK);
});

test("a stream that drops while going live asks again when it is back", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.on({ type: "disconnected" });
  assert.equal(stage.state.phase, "connecting");
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("ready", { snapshotId: 2 });
  assert.deepEqual(stage.take(), CLICK);
});

test("while live, input goes straight to the page, and nothing is sent while it is restoring, asleep or cut off", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.input(...CLICK);
  stage.take();
  stage.input({ type: "text", text: "a" });
  assert.deepEqual(stage.take(), [{ type: "text", text: "a" }]);
  stage.status("restoring");
  stage.input(...CLICK);
  stage.on({ type: "disconnected" });
  stage.input(...CLICK);
  assert.deepEqual(stage.take(), []);
  assert.equal(stage.state.mode, "live");
});

test("a live page that fell asleep wakes and returns to the moment that was left when touched", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.input(...CLICK);
  stage.status("ready", { snapshotId: 2, offScript: true });
  stage.take();
  stage.status("asleep");
  stage.now = { time: 12_000, playing: false, target: 2 };
  const step = stage.input(...CLICK);
  assert.equal(stage.state.mode, "going");
  assert.equal(step.player, null);
  assert.deepEqual(stage.state.left, PLAYING);
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("waking");
  stage.status("ready");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("returning continues the show from the moment it was left", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.input(...CLICK);
  const back = stage.on({ type: "back" });
  assert.equal(stage.state.mode, "returning");
  assert.deepEqual(back.player, { type: "resume", time: 12_000, playing: true });
  stage.input(...CLICK);
  assert.equal(stage.state.mode, "returning");
  stage.on({ type: "returned" });
  assert.equal(stage.state.mode, "show");
});

test("returning to a paused show leaves it paused where it was", () => {
  const paused = { time: 5000, playing: false, target: 1 };
  const stage = connected(paused, status("ready", { snapshotId: 1 }));
  stage.input(...CLICK);
  assert.deepEqual(stage.on({ type: "back" }).player, { type: "resume", time: 5000, playing: false });
});

test("leaving while going live drops the held click", () => {
  const stage = connected();
  stage.input(...CLICK);
  stage.take();
  stage.on({ type: "back" });
  stage.on({ type: "returned" });
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
});

test("playing or seeking the show while live goes back to the snapshots", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.input(...CLICK);
  assert.equal(stage.on({ type: "show", time: 12_000, playing: false }).state.mode, "live");
  assert.equal(stage.on({ type: "show", time: 30_000, playing: false }).state.mode, "show");

  stage.input(...CLICK);
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.on({ type: "show", time: 12_000, playing: true }).state.mode, "show");
});

test("the page going off the show without the viewer brings the live page up", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  const step = stage.status("ready", { snapshotId: 2, offScript: true });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.cause, "outside");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), []);
});

test("the viewer's own input going through after returning does not count as someone else acting", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.input(...CLICK);
  stage.on({ type: "back" });
  stage.on({ type: "returned" });
  stage.status("ready", { snapshotId: 2, offScript: true });
  assert.equal(stage.state.mode, "show");
});

test("a page that was already off the show when the stream opened does not take over", () => {
  const stage = new Stage();
  stage.on({ type: "connected" });
  stage.status("ready", { snapshotId: 3, offScript: true });
  assert.equal(stage.state.mode, "show");
});

test("the viewer touching a page someone else is acting on takes over without a restore", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 2 }));
  stage.status("ready", { snapshotId: 2, offScript: true });
  stage.input(...CLICK);
  assert.equal(stage.state.cause, "viewer");
  assert.deepEqual(stage.take(), CLICK);
});

test("the app can show the live page as it is and go back to the snapshots", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 4, offScript: true }));
  const step = stage.on({ type: "showLive" });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.cause, "app");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), []);
  const back = stage.on({ type: "showSnapshots" });
  assert.equal(stage.state.mode, "show");
  assert.equal(back.player, null);
});

test("the app asking for a sleeping live page brings it to the moment on screen first", () => {
  const stage = connected(PLAYING, status("asleep"));
  stage.on({ type: "showLive" });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
});

test("a failed session can be woken from the show", () => {
  const stage = connected(PLAYING, status("failed", { error: "No browser" }));
  assert.equal(stage.on({ type: "retry" }).wake, true);
  const ready = connected(PLAYING);
  assert.equal(ready.on({ type: "retry" }).wake, false);
});

test("a show without snapshots never leaves the show", () => {
  const stage = connected({ time: 0, playing: true, target: null });
  stage.input(...CLICK);
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
});

test("the viewer can open the live page at the moment on screen without clicking into it", () => {
  const stage = connected(PLAYING, status("ready", { snapshotId: 0 }));
  const step = stage.on({ type: "open" });
  assert.equal(stage.state.mode, "going");
  assert.equal(stage.state.cause, "viewer");
  assert.deepEqual(step.player, { type: "pause" });
  assert.deepEqual(stage.take(), [{ type: "restore", snapshotId: 2 }]);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
  assert.equal(stage.on({ type: "open" }).state.mode, "live");
});
