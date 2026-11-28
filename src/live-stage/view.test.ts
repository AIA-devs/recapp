import assert from "node:assert/strict";
import { test } from "node:test";
import { ASLEEP, type LiveStatus } from "../live/status.js";
import { INITIAL_STAGE, REPLACED, type StageState } from "./machine.js";
import { clickMessages } from "./messages.js";
import type { ShowStep } from "./target.js";
import { stageView } from "./view.js";

const STEPS: ShowStep[] = [0, 1, 2, 3].map((id) => ({ id, opensPage: id === 0 }));

function status(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): LiveStatus {
  return { ...ASLEEP, state, ...extra };
}

function stage(extra: Partial<StageState>): StageState {
  return { ...INITIAL_STAGE, ...extra };
}

test("on the show the pill tells the truth about the live page in the background", () => {
  assert.equal(stageView(INITIAL_STAGE, STEPS, null).pill?.text, "Live page: checking");
  assert.equal(stageView(stage({ status: status("waking") }), STEPS, null).pill?.tone, "busy");
  const ready = stageView(stage({ status: status("ready") }), STEPS, null).pill;
  assert.deepEqual([ready?.tone, ready?.action], ["ok", "open"]);
  assert.equal(stageView(stage({ status: status("asleep") }), STEPS, null).pill?.action, "open");
  const view = stageView(stage({ status: status("ready", { warning: "Not exact" }) }), STEPS, null);
  assert.equal(view.cover, null);
  assert.deepEqual(view.toasts, []);
});

test("a wake that failed in the background is neutral and says why", () => {
  const pill = stageView(stage({ status: status("failed", { error: "Port 4870 is taken" }) }), STEPS, null).pill;
  assert.equal(pill?.tone, "idle");
  assert.match(pill?.text ?? "", /Port 4870 is taken/);
  assert.equal(pill?.action, "open");
});

test("a page that is off the show gets a quiet note that shows it", () => {
  const pill = stageView(stage({ status: status("ready", { snapshotId: 2, offScript: true }) }), STEPS, null).pill;
  assert.deepEqual([pill?.tone, pill?.action], ["idle", "show"]);
  assert.match(pill?.text ?? "", /off the show/);
});

test("going live covers the snapshot with what is happening and the replay progress", () => {
  const going = stage({ mode: "going", phase: "asked", connected: true, target: 2, held: clickMessages({ x: 1, y: 1, inside: true }) });
  assert.equal(stageView({ ...going, connected: false }, STEPS, null).cover?.detail, "Connecting to RECAPP…");
  assert.match(stageView({ ...going, status: status("waking") }, STEPS, null).cover?.detail ?? "", /Starting the product/);
  const restoring = stageView({ ...going, status: status("restoring", { snapshotId: 0 }) }, STEPS, null).cover;
  assert.equal(restoring?.kind, "going");
  assert.deepEqual(restoring?.progress, { done: 1, total: 3 });
  assert.match(restoring?.note ?? "", /click goes through/);
  assert.equal(stageView({ ...going, held: [] }, STEPS, null).cover?.note, null);
  assert.equal(stageView(going, STEPS, null).pill?.text, "Opening the live page");
});

test("a stopped attempt shows its reason once and offers to try again", () => {
  const stopped = stageView(stage({ mode: "going", phase: "stopped", target: 2, problem: REPLACED, status: status("ready", { snapshotId: 5, warning: REPLACED }) }), STEPS, null);
  assert.deepEqual([stopped.cover?.kind, stopped.cover?.detail, stopped.cover?.action], ["stopped", REPLACED, "Try again"]);
  assert.deepEqual(stopped.toasts, []);
  assert.equal(stopped.pill?.tone, "bad");
});

test("on the live page failures, sleep and a lost connection are shown", () => {
  const live = stage({ mode: "live", connected: true, cause: "viewer", status: status("ready", { snapshotId: 2 }) });
  assert.deepEqual(stageView(live, STEPS, null), { pill: null, cover: null, banner: null, toasts: [], back: "header" });
  assert.equal(stageView({ ...live, status: status("failed", { error: "Browser crashed" }) }, STEPS, null).cover?.detail, "Browser crashed");
  assert.equal(stageView({ ...live, status: status("asleep") }, STEPS, null).cover?.action, "Wake it");
  assert.equal(stageView({ ...live, connected: false }, STEPS, null).banner?.kind, "offline");
  assert.equal(stageView({ ...live, status: status("restoring") }, STEPS, null).banner?.kind, "busy");
});

test("warnings and refusals are shown on the live page once and until dismissed", () => {
  const live = stage({ mode: "live", connected: true, cause: "viewer", status: status("ready", { snapshotId: 2, warning: "A dialog was answered with Cancel" }) });
  assert.deepEqual(stageView(live, STEPS, null).toasts, [{ kind: "warning", text: "A dialog was answered with Cancel" }]);
  assert.deepEqual(stageView(live, STEPS, "A dialog was answered with Cancel").toasts, []);
  assert.deepEqual(stageView({ ...live, notice: "A dialog was answered with Cancel" }, STEPS, null).toasts.length, 1);
  const more = stageView({ ...live, notice: "Too much input" }, STEPS, "A dialog was answered with Cancel").toasts;
  assert.deepEqual(more, [{ kind: "notice", text: "Too much input" }]);
});

test("there is one way back to the show at a time: the frame's own while live, the cover's while a cover is up", () => {
  const live = stage({ mode: "live", connected: true, cause: "app", status: status("ready", { snapshotId: 2 }) });
  assert.equal(stageView(live, STEPS, null).back, "header");
  for (const state of ["asleep", "failed"] as const) {
    const covered = stageView({ ...live, status: status(state, { error: "x" }) }, STEPS, null);
    assert.equal(covered.back, "cover");
    assert.ok(covered.cover);
  }
  assert.equal(stageView(stage({ mode: "going", phase: "asked", connected: true, target: 2 }), STEPS, null).back, "cover");
  assert.equal(stageView(stage({ status: status("ready") }), STEPS, null).back, null);
});

test("a live page that is still connecting says so instead of saying the connection was lost", () => {
  const live = stage({ mode: "live", connected: false, cause: "app", status: null });
  assert.match(stageView(live, STEPS, null).banner?.text ?? "", /Connecting to the live page/);
  assert.match(stageView({ ...live, status: status("ready") }, STEPS, null).banner?.text ?? "", /lost/);
});
