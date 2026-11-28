import assert from "node:assert/strict";
import { test } from "node:test";
import { ASLEEP, type LiveStatus } from "../live/status.js";
import { INITIAL_STAGE, NOT_SENT, REPLACED, SLEPT, stepStage, TOO_LONG, type ShowMoment, type StageEvent, type StageState, type StageStep } from "./machine.js";
import { clickMessages, pointerMessage, type InputMessage } from "./messages.js";

const AT = { x: 600, y: 300, inside: true };
const PLAYING: ShowMoment = { time: 12_000, playing: true, target: 2, exact: true };
const CLICK = clickMessages(AT);
const MOVE = pointerMessage("move", AT);
const DOWN = pointerMessage("down", AT);
const UP = pointerMessage("up", AT);
const RESTORE_2 = { type: "restore", snapshotId: 2 };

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

function watching(now: ShowMoment = PLAYING, polled: LiveStatus = status("ready", { snapshotId: 0 })): Stage {
  const stage = new Stage(now);
  stage.on({ type: "status", status: polled });
  stage.take();
  return stage;
}

function going(now: ShowMoment = PLAYING, polled?: LiveStatus): Stage {
  const stage = watching(now, polled);
  stage.input(MOVE, DOWN);
  stage.input(UP);
  stage.on({ type: "connected" });
  stage.take();
  return stage;
}

function live(now: ShowMoment = PLAYING): Stage {
  const stage = going(now);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  stage.take();
  return stage;
}

test("the stage starts on the show and a polled status changes nothing on screen", () => {
  const stage = new Stage();
  assert.equal(stage.state.mode, "show");
  for (const state of ["waking", "ready", "restoring", "asleep", "failed"] as const) stage.status(state);
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
});

test("a move over the show does not leave it", () => {
  const stage = watching();
  assert.equal(stage.input(MOVE).player, null);
  assert.equal(stage.state.mode, "show");
});

test("a click on the show leaves it at that moment and holds the click until the stream is open and the page is there", () => {
  const stage = watching();
  const step = stage.input(MOVE, DOWN);
  assert.equal(stage.state.mode, "going");
  assert.equal(stage.state.phase, "connecting");
  assert.deepEqual(step.player, { type: "leave", time: 12_000 });
  assert.deepEqual(stage.take(), []);
  stage.input(UP);
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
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
  const stage = going();
  stage.input(pointerMessage("move", { x: 1, y: 1, inside: true }));
  stage.input(pointerMessage("move", { x: 2, y: 2, inside: true }));
  stage.input({ type: "text", text: "hello" });
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP, pointerMessage("move", { x: 2, y: 2, inside: true }), { type: "text", text: "hello" }]);
});

test("the status sent on connecting and a ready left over from waking are not arrival", () => {
  const stage = going();
  stage.status("ready", { snapshotId: 4 });
  stage.status("waking");
  stage.status("ready", { snapshotId: null });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), []);
});

test("a page that is already at the snapshot arrives at once, and its restore is a no-op", () => {
  const stage = going();
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP]);
});

test("only a ready at the target counts as arrival: a warning after restoring elsewhere is not", () => {
  const stage = going();
  stage.status("restoring", { snapshotId: 0 });
  stage.status("ready", { snapshotId: 4, warning: "The live page is not exactly at snapshot 4" });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2, warning: "The live page is not exactly at snapshot 2" });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP]);
});

test("a restore replaced by someone else's is asked for once more, then the click goes through", () => {
  const stage = going();
  stage.status("restoring", { snapshotId: 0 });
  stage.status("ready", { snapshotId: 5 });
  assert.equal(stage.state.phase, "asked");
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("ready", { snapshotId: 5 });
  assert.equal(stage.state.mode, "going");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP]);
});

test("a restore replaced twice stops with the reason instead of hanging", () => {
  const stage = going();
  stage.status("restoring");
  stage.status("ready", { snapshotId: 5 });
  stage.status("restoring");
  stage.status("ready", { snapshotId: 7 });
  assert.equal(stage.state.mode, "going");
  assert.equal(stage.state.phase, "stopped");
  assert.equal(stage.state.problem, REPLACED);
  assert.deepEqual(stage.state.held, []);
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.input(...CLICK);
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), []);
});

test("a failed restore stops with the server's words, and its refusal replaces them", () => {
  const stage = going();
  stage.status("restoring", { snapshotId: 0 });
  stage.status("ready", { snapshotId: 0, offScript: true, warning: "The live page could not be brought to snapshot 2. Replaying stopped after snapshot 0." });
  assert.equal(stage.state.phase, "stopped");
  assert.match(stage.state.problem ?? "", /could not be brought to snapshot 2/);
  assert.deepEqual(stage.take(), []);
  stage.on({ type: "refused", request: "restore", reason: "The product stopped answering" });
  assert.equal(stage.state.problem, "The product stopped answering");
  assert.equal(stage.state.mode, "going");
});

test("a refused restore stops going live, drops the click and can be tried again", () => {
  const stage = going();
  stage.on({ type: "refused", request: "restore", reason: "This recap has no snapshot 2" });
  assert.equal(stage.state.phase, "stopped");
  assert.equal(stage.state.problem, "This recap has no snapshot 2");
  stage.input(...CLICK);
  assert.deepEqual(stage.state.held, []);
  stage.on({ type: "retry" });
  assert.equal(stage.state.problem, null);
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("a refusal of input while going live does not stop it", () => {
  const stage = going();
  stage.on({ type: "refused", request: "key", reason: "The live page is being brought to a snapshot" });
  assert.equal(stage.state.phase, "asked");
});

test("going live that makes no progress times out with a reason, and only the latest timer counts", () => {
  const stage = going();
  const armed = stage.state.progress;
  stage.status("restoring", { snapshotId: 0 });
  stage.on({ type: "timeout", progress: armed });
  assert.equal(stage.state.phase, "asked");
  stage.on({ type: "timeout", progress: stage.state.progress });
  assert.equal(stage.state.phase, "stopped");
  assert.equal(stage.state.problem, TOO_LONG);
  assert.deepEqual(stage.state.held, []);
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(stage.take(), []);
});

test("a click before the stream connects also times out", () => {
  const stage = watching();
  stage.input(...CLICK);
  stage.on({ type: "timeout", progress: stage.state.progress });
  assert.equal(stage.state.phase, "stopped");
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), []);
});

test("a session that fails or sleeps while going live says so and wakes again on retry", () => {
  const stage = going();
  stage.status("failed", { error: "The product exited" });
  assert.equal(stage.state.problem, "The product exited");
  stage.on({ type: "retry" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("waking");
  stage.status("ready");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");

  const slept = going();
  slept.status("asleep");
  assert.equal(slept.state.problem, SLEPT);
});

test("a stream that drops while going live asks again when it is back", () => {
  const stage = going();
  stage.on({ type: "disconnected" });
  assert.equal(stage.state.phase, "connecting");
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("ready", { snapshotId: 2 });
  assert.deepEqual(stage.take(), [MOVE, DOWN, UP]);
});

test("while live, input goes straight to the page, and nothing is sent while it is restoring, asleep or cut off", () => {
  const stage = live();
  stage.input({ type: "text", text: "a" });
  assert.deepEqual(stage.take(), [{ type: "text", text: "a" }]);
  stage.status("restoring");
  stage.input(...CLICK);
  stage.on({ type: "disconnected" });
  stage.input(...CLICK);
  assert.deepEqual(stage.take(), []);
  assert.equal(stage.state.mode, "live");
});

test("refused input while live is noted once, and not when the warning already says it", () => {
  const stage = live();
  stage.on({ type: "refused", request: "pointer", reason: "Too much input" });
  assert.equal(stage.state.notice, "Too much input");
  stage.on({ type: "dismiss" });
  assert.equal(stage.state.notice, null);
  stage.status("ready", { snapshotId: 2, warning: "A dialog was answered with Cancel" });
  stage.on({ type: "refused", request: "key", reason: "A dialog was answered with Cancel" });
  assert.equal(stage.state.notice, null);
});

test("a live page that fell asleep wakes and goes back to the moment that was left when touched", () => {
  const stage = live();
  stage.status("asleep");
  stage.now = { time: 12_000, playing: false, target: 2, exact: true };
  const step = stage.input(...CLICK);
  assert.equal(stage.state.mode, "going");
  assert.equal(step.player, null);
  assert.deepEqual(stage.state.left, PLAYING);
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("waking");
  stage.status("ready");
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("Back always continues the show, also when it was paused before the page was touched", () => {
  const paused = { time: 5000, playing: false, target: 1, exact: true };
  const stage = watching(paused);
  stage.input(...CLICK);
  const back = stage.on({ type: "back" });
  assert.equal(stage.state.mode, "returning");
  assert.deepEqual(back.player, { type: "back" });
  stage.input(...CLICK);
  assert.equal(stage.state.mode, "returning");
  stage.on({ type: "returned" });
  assert.equal(stage.state.mode, "show");
});

test("Back while going live drops the click, and the page ending off the show later does not pull the viewer out", () => {
  const stage = going();
  stage.on({ type: "back" });
  stage.on({ type: "returned" });
  stage.on({ type: "disconnected" });
  stage.status("ready", { snapshotId: 1, offScript: true, warning: "The live page could not be brought to snapshot 2" });
  stage.on({ type: "refused", request: "restore", reason: "The live page could not be brought to snapshot 2" });
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
});

test("the page going off the show without the viewer never takes over the stage", () => {
  const stage = watching(PLAYING, status("ready", { snapshotId: 2 }));
  const step = stage.status("ready", { snapshotId: 2, offScript: true });
  assert.equal(stage.state.mode, "show");
  assert.equal(step.player, null);
});

test("playing or seeking the show while live goes back to the snapshots", () => {
  const stage = live();
  assert.equal(stage.on({ type: "show", time: 12_000, playing: false }).state.mode, "live");
  assert.equal(stage.on({ type: "show", time: 30_000, playing: false }).state.mode, "show");
  const again = live();
  assert.equal(again.on({ type: "show", time: 12_000, playing: true }).state.mode, "show");
});

test("the viewer can open the live page at the moment on screen without clicking into it", () => {
  const stage = watching();
  const step = stage.on({ type: "open" });
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(step.player, { type: "leave", time: 12_000 });
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("the app can show an awake live page as it is and go back to the snapshots", () => {
  const stage = watching(PLAYING, status("ready", { snapshotId: 4, offScript: true }));
  const step = stage.on({ type: "showLive" });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.cause, "app");
  assert.deepEqual(step.player, { type: "leave", time: 12_000 });
  stage.on({ type: "connected" });
  stage.status("ready", { snapshotId: 4, offScript: true });
  assert.deepEqual(stage.take(), []);
  stage.input(...CLICK);
  assert.equal(stage.state.cause, "viewer");
  assert.deepEqual(stage.take(), CLICK);
  const back = stage.on({ type: "showSnapshots" });
  assert.equal(stage.state.mode, "show");
  assert.equal(back.player, null);
});

test("the app asking for the live page never restores it, even when the last status said it was asleep", () => {
  const stage = watching(PLAYING, status("asleep"));
  const step = stage.on({ type: "showLive" });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.cause, "app");
  assert.deepEqual(step.player, { type: "leave", time: 12_000 });
  stage.on({ type: "connected" });
  stage.status("ready", { snapshotId: 4, offScript: true });
  assert.deepEqual(stage.take(), []);
  stage.status("asleep");
  stage.on({ type: "retry" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
});

test("a failed session can be woken from the show", () => {
  const stage = watching(PLAYING, status("failed", { error: "No browser" }));
  assert.equal(stage.on({ type: "retry" }).wake, true);
  assert.equal(watching().on({ type: "retry" }).wake, false);
});

test("a moment with nothing to restore to never goes live by a click, but the app can still show the page as it is", () => {
  const stage = watching({ time: 0, playing: true, target: null, exact: false });
  stage.input(...CLICK);
  stage.on({ type: "open" });
  assert.equal(stage.state.mode, "show");
  assert.deepEqual(stage.take(), []);
  stage.on({ type: "showLive" });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("held input is capped", () => {
  const stage = going();
  for (let index = 0; index < 400; index++) stage.input({ type: "text", text: "x" });
  assert.equal(stage.state.held.length, 200);
});

test("a click on a picture the live page cannot match goes live but is not sent", () => {
  const stage = watching({ time: 9000, playing: true, target: 1, exact: false });
  stage.input(...CLICK);
  stage.on({ type: "connected" });
  stage.take();
  stage.input({ type: "text", text: "typed while going" });
  stage.status("restoring");
  stage.status("ready", { snapshotId: 1 });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.notice, NOT_SENT);
  assert.deepEqual(stage.take(), []);
  stage.input(...CLICK);
  assert.deepEqual(stage.take(), CLICK);
});

test("opening a live page whose picture cannot be matched leaves no note when nothing was clicked", () => {
  const stage = watching({ time: 9000, playing: true, target: 1, exact: false });
  stage.on({ type: "open" });
  stage.on({ type: "connected" });
  stage.status("ready", { snapshotId: 1 });
  assert.equal(stage.state.mode, "live");
  assert.equal(stage.state.notice, null);
});

test("a live page shown for the copy at a moment with no snapshot wakes again without a restore", () => {
  const stage = watching({ time: 100, playing: false, target: null, exact: false });
  stage.on({ type: "showLive" });
  stage.on({ type: "connected" });
  stage.status("ready", { offScript: true });
  stage.status("asleep");
  assert.equal(stage.on({ type: "retry" }).wake, true);
  assert.equal(stage.input(...CLICK).wake, true);
  stage.status("failed", { error: "The product stopped" });
  assert.equal(stage.on({ type: "retry" }).wake, true);
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
});

test("right after the app shows the live page, an old asleep status cannot turn a click into a restore", () => {
  const stage = watching(PLAYING, status("asleep"));
  stage.on({ type: "showLive" });
  assert.equal(stage.state.status, null);
  stage.on({ type: "connected" });
  stage.input(...CLICK);
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), []);
  stage.status("ready", { snapshotId: 4, offScript: true });
  stage.input(...CLICK);
  assert.deepEqual(stage.take(), CLICK);
});

test("a click while the show waits at the end of a point goes live, and Back continues from there", () => {
  const waiting = { time: 48_289, playing: false, target: 2, exact: true };
  const stage = watching(waiting);
  const step = stage.input(...CLICK);
  assert.equal(stage.state.mode, "going");
  assert.deepEqual(step.player, { type: "leave", time: 48_289 });
  stage.on({ type: "connected" });
  assert.deepEqual(stage.take(), [RESTORE_2]);
  stage.status("restoring");
  stage.status("ready", { snapshotId: 2 });
  assert.equal(stage.state.mode, "live");
  assert.deepEqual(stage.take(), CLICK);
  assert.equal(stage.on({ type: "show", time: 48_289, playing: false }).state.mode, "live");
  assert.deepEqual(stage.on({ type: "back" }).player, { type: "back" });
});
