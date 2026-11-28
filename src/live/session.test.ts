import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { freePort, planLaunch, startApp, stopAllApps } from "../app.js";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { closeAllRecorders, Recorder, StepError } from "../recorder.js";
import { LiveSession, type Watcher } from "./session.js";
import type { LiveStatus } from "./status.js";

const hasBrowser = await chromium.launch({ headless: true }).then(
  (browser) => browser.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

const PRODUCT = `
const http = require("http");
let count = 0;
const page = () => '<!doctype html><title>Counter</title><h1>Counter</h1><p id="count">Count: ' + count + '</p>' +
  '<button onclick="fetch(\\'/add\\', { method: \\'POST\\' }).then((r) => r.text()).then((t) => { document.getElementById(\\'count\\').textContent = \\'Count: \\' + t; })">Add</button>' +
  '<input aria-label="Note">';
http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/add") return res.end(String(++count));
  if (req.url === "/count") return res.end(String(count));
  res.setHeader("content-type", "text/html");
  res.end(page());
}).listen(Number(process.env.PORT), "127.0.0.1");
`;

const RUN = { kind: "web_app" as const, install: "", start: "node server.js", url: "http://localhost:4999", portEnv: "PORT", notes: "" };

function act(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

const ADD = act("Add one", "click", { find: "role", role: "button", query: "Add" });
const show: Presentation = {
  points: [{ title: "Counting", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [act("Open the counter", "goto", { value: "/" }), ADD, ADD] }],
};

let project = "";
let dir = "";
let recap: Recap;
const sessions: LiveSession[] = [];

function recapWith(snapshots: Snapshot[], port: number | null, start = RUN.start): Recap {
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: project },
    options: { model: null, language: null },
    stages: ["brief", "script", "app", "snapshots"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: { title: "Counter", summary: "", items: [], decisions: [], run: { ...RUN, start }, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation: show,
    product: port === null ? null : { command: start, url: `http://localhost:${port}`, portEnv: "PORT", port, ownerChecked: true },
    snapshots,
    failures: [],
    timeline: null,
  };
}

function session(of: () => Recap | null = () => recap, idleMs?: number): LiveSession {
  const made = new LiveSession(dir, of, idleMs);
  sessions.push(made);
  return made;
}

async function until(what: string, done: () => boolean | Promise<boolean>, limitMs = 15_000): Promise<void> {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (await done()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail(`Waited ${limitMs} ms for ${what}`);
}

function answers(url: string): Promise<boolean> {
  return fetch(url, { signal: AbortSignal.timeout(1000) }).then(
    () => true,
    () => false,
  );
}

before(async () => {
  if (!hasBrowser) return;
  project = await mkdtemp(join(tmpdir(), "recapp-live-product-"));
  dir = await mkdtemp(join(tmpdir(), "recapp-live-recap-"));
  await writeFile(join(project, "server.js"), PRODUCT);
  const port = await freePort();
  const app = await startApp(planLaunch(RUN, port), project, join(dir, "app.log"));
  const recorder = await Recorder.open(join(dir, "snapshots"));
  const snapshots: Snapshot[] = [];
  try {
    for (const [beatIndex, beat] of (show.points[0]?.beats ?? []).entries()) snapshots.push(await recorder.run(0, beatIndex, beat, app.url));
  } finally {
    await recorder.close();
    await app.stop();
  }
  recap = recapWith(snapshots, port);
});

after(async () => {
  await Promise.all(sessions.map((made) => made.close()));
  await closeAllRecorders();
  await stopAllApps(500);
  for (const folder of [project, dir]) if (folder) await rm(folder, { recursive: true, force: true });
});

test("the page is restored exactly, continued without starting over, and says when it cannot be exact", { skip }, async () => {
  const live = session();
  assert.equal(live.status().state, "asleep");

  await live.restore(1);
  const first = live.status();
  assert.deepEqual([first.state, first.snapshotId, first.offScript, first.warning, first.error], ["ready", 1, false, null, null]);
  assert.equal(new URL(first.url ?? "").pathname, "/");
  const origin = new URL(first.url ?? "").origin;
  const seen = await live.look();
  assert.equal(seen.title, "Counter");
  assert.equal(seen.url, first.url);
  assert.match(seen.aria, /Count: 1/);
  assert.equal(await (await fetch(`${origin}/count`)).text(), "1");

  const picture = await live.screenshot();
  assert.equal(picture.subarray(1, 4).toString("latin1"), "PNG");
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [1280, 800]);
  assert.equal(live.status().offScript, false, "looking and taking a picture keep the page on the script");

  await live.restore(2);
  assert.deepEqual([live.status().snapshotId, live.status().warning], [2, null]);
  assert.equal(await (await fetch(`${origin}/count`)).text(), "2", "going one snapshot on plays one action, not the whole show again");

  await live.restore(2);
  assert.equal(await (await fetch(`${origin}/count`)).text(), "2", "a restore to the snapshot the page is at plays nothing");

  const done = await live.act(ADD);
  assert.deepEqual(done, { url: first.url, status: 200 });
  assert.equal(live.status().offScript, true);
  assert.equal(live.status().snapshotId, 2);
  assert.match((await live.look()).aria, /Count: 3/);

  await live.restore(0);
  const back = live.status();
  assert.deepEqual([back.state, back.snapshotId, back.offScript], ["ready", 0, false]);
  assert.match(back.warning ?? "", /not exactly at snapshot 0: its content is not what was recorded/);
  assert.match(back.warning ?? "", /cannot undo changes to the data/);
  assert.equal(back.error, null);

  await assert.rejects(live.act(act("Press a button that is not there", "click", { find: "role", role: "button", query: "Remove" })), StepError);
  await assert.rejects(live.restore(9), /no snapshot 9/);

  assert.equal((await live.sleep()).state, "asleep");
  assert.equal(await answers(origin), false, "the product stops with the session");
});

test("restore, act, look and screenshot each wake a sleeping session and wait until it is ready", { skip }, async () => {
  const live = session();
  const done = await live.act(act("Open the counter", "goto", { value: "/" }));
  assert.equal(done.status, 200);
  assert.deepEqual([live.status().state, live.status().snapshotId, live.status().offScript], ["ready", null, true]);

  for (const value of ["//127.0.0.1:1/", "/\\127.0.0.1:1/", "http://localhost:1/", "file:///etc/hostname"]) {
    await assert.rejects(live.act(act("Open another service", "goto", { value })), /Only addresses of the product/, value);
  }
  assert.equal((await live.look()).url, done.url, "a refused address leaves the page where it was");

  assert.equal((await live.sleep()).state, "asleep");
  assert.deepEqual(await live.look(), { url: "about:blank", title: "", aria: "" });
  assert.equal(live.status().state, "ready");

  assert.equal((await live.sleep()).state, "asleep");
  const picture = await live.screenshot();
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [1280, 800]);
  assert.equal(live.status().state, "ready");

  assert.equal((await live.sleep()).state, "asleep");
  await live.restore(0);
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 0]);

  const waiting = live.look();
  const asleep = live.sleep();
  assert.match((await waiting).aria, /^$|Count/, "a call that was waiting when the session was put to sleep wakes it again");
  await asleep;
  await live.sleep();
});

test("a watcher gets the status and frames, and its keys and text reach the page", { skip }, async () => {
  const live = session();
  const statuses: LiveStatus[] = [];
  const frames: Buffer[] = [];
  const watcher: Watcher = { status: (status) => statuses.push(status), frame: (frame) => frames.push(frame) };
  const leave = live.watch(watcher);
  assert.equal(statuses[0]?.state, "waking", "watching wakes the session and reports at once");
  await live.restore(0, true);
  await until("a frame of the page", () => frames.length > 1);
  assert.deepEqual([frames[0]?.[0], frames[0]?.[1]], [0xff, 0xd8]);
  assert.ok(statuses.some((status) => status.state === "restoring"));
  const origin = new URL(live.status().url ?? "").origin;
  const before = Number(await (await fetch(`${origin}/count`)).text());

  live.input({ type: "pointer", action: "move", x: 600, y: 600, button: "left", deltaX: 0, deltaY: 0 });
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(live.status().offScript, false, "moving the pointer keeps the page on the script");

  const key = (action: "down" | "up", name: string) => live.input({ type: "key", action, key: name, code: name, shift: false, control: false, alt: false, meta: false });
  for (const name of ["Tab", "Enter"]) {
    key("down", name);
    key("up", name);
  }
  await until("the Enter key to press the button", async () => Number(await (await fetch(`${origin}/count`)).text()) === before + 1);
  assert.equal(live.status().offScript, true);
  assert.equal(statuses[statuses.length - 1]?.offScript, true);

  key("down", "Tab");
  key("up", "Tab");
  live.input({ type: "key", action: "down", key: "ф", code: "KeyA", shift: false, control: false, alt: false, meta: false });
  live.input({ type: "text", text: " hello" });
  await until("the typed text to appear", async () => /textbox "Note": ф hello/.test((await live.look()).aria));

  await live.sleep();
  assert.equal(statuses[statuses.length - 1]?.state, "asleep");
  leave();
});

test("a session nobody watches or uses goes to sleep, and a watcher keeps it awake", { skip }, async () => {
  const live = session(() => recap, 400);
  const leave = live.watch({ status() {}, frame() {} });
  await until("the session to wake", () => live.status().state === "ready");
  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.equal(live.status().state, "ready", "a connected watcher holds the session awake");
  leave();
  await until("the idle session to fall asleep", () => live.status().state === "asleep", 5000);
  await live.restore(0);
  assert.equal(live.status().state, "ready");
  await until("the session to fall asleep again", () => live.status().state === "asleep", 5000);
});

test("a product that does not start leaves the session failed with the reason", { skip }, async () => {
  const broken = recapWith(recap.snapshots, null, "echo no product here && exit 3");
  const live = session(() => broken);
  assert.equal(live.wake().state, "waking");
  await until("the wake to fail", () => live.status().state === "failed", 20_000);
  assert.match(live.status().error ?? "", /ended before the product answered/);
  await assert.rejects(live.look(), /ended before the product answered/);
});

test("a recap that is still being prepared, or has nothing to open, cannot be woken", { skip }, async () => {
  const preparing = recapWith(recap.snapshots, null);
  preparing.stages[3] = { name: "snapshots", status: "running", note: null, error: null, startedAt: null, finishedAt: null };
  const early = session(() => preparing);
  early.wake();
  await until("the wake to be refused", () => early.status().state === "failed");
  assert.match(early.status().error ?? "", /still being prepared/);

  const nothing = session(() => recapWith([], null));
  nothing.wake();
  await until("the wake to be refused", () => nothing.status().state === "failed");
  assert.match(nothing.status().error ?? "", /no browser steps/);
});
