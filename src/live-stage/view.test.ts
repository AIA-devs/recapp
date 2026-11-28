import assert from "node:assert/strict";
import { test } from "node:test";
import { ASLEEP, type LiveStatus } from "../live/status.js";
import { INITIAL_STAGE, type StageState } from "./machine.js";
import { clickMessages } from "./messages.js";
import { stageView } from "./view.js";

const IDS = [0, 1, 2, 3];

function status(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): LiveStatus {
  return { ...ASLEEP, state, ...extra };
}

function stage(extra: Partial<StageState>): StageState {
  return { ...INITIAL_STAGE, connected: true, ...extra };
}

test("on the show the pill tells the truth about the live page in the background", () => {
  assert.equal(stageView({ ...INITIAL_STAGE }, IDS, null).pill?.text, "Live page: connecting");
  assert.equal(stageView(stage({ connected: false, status: status("ready") }), IDS, null).pill?.text, "Live page: reconnecting");
  assert.equal(stageView(stage({ status: status("waking") }), IDS, null).pill?.tone, "busy");
  const ready = stageView(stage({ status: status("ready") }), IDS, null).pill;
  assert.equal(ready?.tone, "ok");
  assert.equal(ready?.action, "try");
  assert.equal(stageView(stage({ status: status("asleep") }), IDS, null).pill?.action, "try");
  const failed = stageView(stage({ status: status("failed", { error: "Port taken" }) }), IDS, null).pill;
  assert.equal(failed?.tone, "bad");
  assert.equal(failed?.action, "retry");
  assert.equal(failed?.title, "Port taken");
  const view = stageView(stage({ status: status("ready", { warning: "Not exact" }) }), IDS, null);
  assert.equal(view.cover, null);
  assert.deepEqual(view.toasts, []);
});

test("going live covers the snapshot with what is happening and the replay progress", () => {
  const going = stage({ mode: "going", phase: "asked", target: 2, held: clickMessages({ x: 1, y: 1, inside: true }) });
  assert.equal(stageView({ ...going, connected: false }, IDS, null).cover?.detail, "Connecting to RECAPP…");
  assert.match(stageView({ ...going, status: status("waking") }, IDS, null).cover?.detail ?? "", /Starting the product/);
  const restoring = stageView({ ...going, status: status("restoring", { snapshotId: 0 }) }, IDS, null).cover;
  assert.equal(restoring?.kind, "going");
  assert.deepEqual(restoring?.progress, { done: 1, total: 3 });
  assert.match(restoring?.note ?? "", /click goes through/);
  assert.equal(stageView({ ...going, held: [] }, IDS, null).cover?.note, null);
  assert.equal(stageView(going, IDS, null).pill?.text, "Opening the live page");
});

test("a stopped attempt names its reason and offers to try again", () => {
  const refused = stageView(stage({ mode: "going", phase: "stopped", target: 2, refused: "No snapshot 2" }), IDS, null).cover;
  assert.deepEqual([refused?.kind, refused?.detail, refused?.action], ["stopped", "No snapshot 2", "Try again"]);
  const failed = stageView(stage({ mode: "going", phase: "stopped", target: 2, status: status("failed", { error: "The product exited with code 1" }) }), IDS, null).cover;
  assert.equal(failed?.detail, "The product exited with code 1");
  assert.equal(stageView(stage({ mode: "going", phase: "stopped", target: 2, refused: "x" }), IDS, null).pill?.tone, "bad");
  const slept = stageView(stage({ mode: "going", phase: "stopped", target: 2, status: status("asleep") }), IDS, null).cover;
  assert.match(slept?.detail ?? "", /sleep/);
});

test("on the live page failures, sleep, lost connections and other actors are shown", () => {
  const live = stage({ mode: "live", cause: "viewer", status: status("ready", { snapshotId: 2 }) });
  assert.deepEqual(stageView(live, IDS, null), { pill: null, cover: null, banner: null, toasts: [] });
  assert.equal(stageView({ ...live, status: status("failed", { error: "Browser crashed" }) }, IDS, null).cover?.detail, "Browser crashed");
  assert.equal(stageView({ ...live, status: status("asleep") }, IDS, null).cover?.action, "Wake it");
  assert.equal(stageView({ ...live, connected: false }, IDS, null).banner?.kind, "offline");
  assert.equal(stageView({ ...live, status: status("restoring") }, IDS, null).banner?.kind, "busy");
  assert.equal(stageView({ ...live, cause: "outside" }, IDS, null).banner?.kind, "outside");
});

test("warnings, refusals and an unsent click are shown on the live page until dismissed", () => {
  const live = stage({ mode: "live", cause: "viewer", status: status("ready", { snapshotId: 2, warning: "A dialog was answered with Cancel" }) });
  assert.deepEqual(stageView(live, IDS, null).toasts, [{ kind: "warning", text: "A dialog was answered with Cancel" }]);
  assert.deepEqual(stageView(live, IDS, "A dialog was answered with Cancel").toasts, []);
  const more = stageView({ ...live, refused: "Outside the product", dropped: true }, IDS, "A dialog was answered with Cancel").toasts;
  assert.deepEqual(
    more.map((toast) => toast.kind),
    ["refused", "dropped"],
  );
  assert.match(more[0]?.text ?? "", /Outside the product/);
});
