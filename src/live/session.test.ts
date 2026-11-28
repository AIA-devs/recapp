import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { chromium } from "playwright";
import { freePort, planLaunch, startApp, stopAllApps } from "../app.js";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { closeAllRecorders, Recorder, StepError } from "../recorder.js";
import { LiveSession, type SessionOptions, type Watcher } from "./session.js";
import type { LiveStatus } from "./status.js";

const hasBrowser = await chromium.launch({ headless: true }).then(
  (browser) => browser.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

const PRODUCT = `
const http = require("http");
const fs = require("fs");
const other = "http://127.0.0.1:" + process.env.OTHER_PORT;
const read = () => (fs.existsSync("count.txt") ? Number(fs.readFileSync("count.txt", "utf8")) : 0);
const page = () => '<!doctype html><title>Counter</title><h1>Counter</h1><p id="count">Count: ' + read() + '</p>' +
  '<button onclick="fetch(\\'/add\\', { method: \\'POST\\' }).then((r) => r.text()).then((t) => { document.getElementById(\\'count\\').textContent = \\'Count: \\' + t; })">Add</button>' +
  '<input aria-label="Note">' +
  '<a href="' + other + '/left">Leave</a> <a target="_blank" href="' + other + '/window">Elsewhere</a> <a href="/about">About</a>' +
  '<button onclick="document.title = String(confirm(\\'Really?\\'))">Ask</button>' +
  '<button onclick="for (;;) {}">Hang</button>';
http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/add") { fs.writeFileSync("count.txt", String(read() + 1)); return res.end(String(read())); }
  if (req.url === "/count") return res.end(String(read()));
  if (req.url === "/die") { res.end("bye"); return setTimeout(() => process.exit(3), 20); }
  res.setHeader("content-type", "text/html");
  res.end(page());
}).listen(Number(process.env.PORT), "127.0.0.1");
`;

const RUN = { kind: "web_app" as const, install: "", start: "node server.js", url: "http://localhost:4999", portEnv: "PORT", reset: "", notes: "" };

function act(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

function press(name: string): Beat {
  return act(`Press ${name}`, "click", { find: "role", role: "button", query: name });
}

function follow(name: string): Beat {
  return act(`Follow ${name}`, "click", { find: "role", role: "link", query: name });
}

const OPEN = act("Open the counter", "goto", { value: "/" });
const ADD = press("Add");

function showOf(beats: Beat[]): Presentation {
  return { points: [{ title: "Counting", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats }] };
}

const show = showOf([OPEN, ADD, ADD]);

let project = "";
let dir = "";
let recap: Recap;
let other: Server;
const hits: string[] = [];
const sessions: LiveSession[] = [];

function recapWith(snapshots: Snapshot[], changes: { start?: string; reset?: string; allowed?: boolean; presentation?: Presentation } = {}): Recap {
  const start = changes.start ?? RUN.start;
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: project },
    options: { model: null, language: null, reset: changes.allowed ?? false },
    stages: ["brief", "script", "app", "snapshots"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: { title: "Counter", summary: "", items: [], decisions: [], run: { ...RUN, start, reset: changes.reset ?? "" }, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation: changes.presentation ?? show,
    product: null,
    snapshots,
    failures: [],
    timeline: null,
  };
}

function unrecorded(beats: Beat[]): Recap {
  const snapshots = beats.map((_beat, index) => ({ id: index, pointIndex: 0, beatIndex: index, file: `9${String(index).padStart(3, "0")}.png`, url: "http://localhost:4999/", status: 200, box: null, before: null }));
  return recapWith(snapshots, { presentation: showOf(beats) });
}

function session(of: () => Recap | null = () => recap, options: SessionOptions = {}): LiveSession {
  const made = new LiveSession(dir, of, options);
  sessions.push(made);
  return made;
}

function watching(live: LiveSession): { statuses: LiveStatus[]; frames: Buffer[]; leave: () => void } {
  const statuses: LiveStatus[] = [];
  const frames: Buffer[] = [];
  const watcher: Watcher = { status: (status) => statuses.push(status), frame: (frame) => frames.push(frame) };
  return { statuses, frames, leave: live.watch(watcher) };
}

async function until(what: string, done: () => boolean | Promise<boolean>, limitMs = 15_000): Promise<void> {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    if (await done()) return;
    await pause(20);
  }
  assert.fail(`Waited ${limitMs} ms for ${what}`);
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function answers(url: string): Promise<boolean> {
  return fetch(url, { signal: AbortSignal.timeout(1000) }).then(
    () => true,
    () => false,
  );
}

async function count(origin: string): Promise<number> {
  return Number(await (await fetch(`${origin}/count`)).text());
}

function originOf(live: LiveSession): string {
  return new URL(live.status().url ?? "").origin;
}

function productPids(): number[] {
  const found: number[] = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      if (readFileSync(`/proc/${entry}/cmdline`, "utf8").split("\0").join(" ").includes("node server.js") && readFileSync(`/proc/${entry}/environ`, "utf8").includes(`OTHER_PORT=${(other.address() as AddressInfo).port}`)) found.push(Number(entry));
    } catch {}
  }
  return found;
}

function browsersOfThisProcess(): number[] {
  const found: number[] = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const stat = readFileSync(`/proc/${entry}/stat`, "utf8");
      const parent = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
      if (parent === process.pid && /headless|chrom/i.test(readFileSync(`/proc/${entry}/cmdline`, "utf8"))) found.push(Number(entry));
    } catch {}
  }
  return found;
}

before(async () => {
  if (!hasBrowser) return;
  other = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.end("another service");
  });
  await new Promise<void>((resolve) => other.listen(0, "127.0.0.1", resolve));
  process.env.OTHER_PORT = String((other.address() as AddressInfo).port);
  project = await mkdtemp(join(tmpdir(), "recapp-live-product-"));
  dir = await mkdtemp(join(tmpdir(), "recapp-live-recap-"));
  await writeFile(join(project, "server.js"), PRODUCT);
  const app = await startApp(planLaunch(RUN, await freePort()), project, join(dir, "app.log"));
  const recorder = await Recorder.open(join(dir, "snapshots"), app.url);
  const snapshots: Snapshot[] = [];
  try {
    for (const [beatIndex, beat] of (show.points[0]?.beats ?? []).entries()) snapshots.push(await recorder.run(0, beatIndex, beat, app.url));
  } finally {
    await recorder.close();
    await app.stop();
  }
  recap = recapWith(snapshots);
});

beforeEach(async () => {
  if (!hasBrowser) return;
  await rm(join(project, "count.txt"), { force: true });
  hits.length = 0;
});

after(async () => {
  await Promise.all(sessions.map((made) => made.close()));
  await closeAllRecorders();
  await stopAllApps(500);
  await new Promise<void>((resolve) => (other ? other.close(() => resolve()) : resolve()));
  for (const folder of [project, dir]) if (folder) await rm(folder, { recursive: true, force: true });
});

test("the page is restored exactly, continued without starting over, and warns when it cannot be exact", { skip }, async () => {
  const live = session();
  assert.equal(live.status().state, "asleep");

  await live.restore(1);
  const first = live.status();
  assert.deepEqual([first.state, first.snapshotId, first.offScript, first.warning, first.error], ["ready", 1, false, null, null]);
  assert.equal(new URL(first.url ?? "").pathname, "/");
  const origin = originOf(live);
  const seen = await live.look();
  assert.equal(seen.title, "Counter");
  assert.equal(seen.url, first.url);
  assert.match(seen.aria, /Count: 1/);
  assert.equal(await count(origin), 1);

  const picture = await live.screenshot();
  assert.equal(picture.subarray(1, 4).toString("latin1"), "PNG");
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [1280, 800]);
  assert.equal(live.status().offScript, false, "looking and taking a picture keep the page on the script");

  await live.restore(2);
  assert.deepEqual([live.status().snapshotId, live.status().warning], [2, null]);
  assert.equal(await count(origin), 2, "going one snapshot on plays one action, not the whole show again");

  await live.restore(2);
  assert.equal(await count(origin), 2, "a restore to the snapshot the page is at plays nothing");

  const done = await live.act(ADD);
  assert.deepEqual(done, { url: first.url, status: null }, "an action that opens no page reports no page status");
  assert.equal(live.status().offScript, true);
  assert.equal(live.status().snapshotId, 2);
  assert.match((await live.look()).aria, /Count: 3/);

  await live.restore(0);
  const back = live.status();
  assert.deepEqual([back.state, back.snapshotId, back.offScript, back.error], ["ready", 0, false, null]);
  assert.match(back.warning ?? "", /not exactly at snapshot 0: its content is not what was recorded/);
  assert.match(back.warning ?? "", /cannot undo changes to the data/);
  assert.doesNotMatch(back.warning ?? "", /--reset/, "a project without a reset command is not told to allow one");

  await live.restore(1);
  assert.equal(live.status().warning !== null, true);
  await assert.rejects(live.act(press("Remove")), StepError);
  await assert.rejects(live.restore(9), /no snapshot 9/);

  assert.equal((await live.sleep()).state, "asleep");
  assert.equal(await answers(origin), false, "the product stops with the session");
});

test("with permission the product is stopped, its data put back and it is started again before a replay from a clean browser", { skip }, async () => {
  await writeFile(join(project, "count.txt"), "7");
  const allowed = recapWith(recap.snapshots, { reset: "rm -f count.txt", allowed: true });
  const live = session(() => allowed);
  await live.look();
  const before = productPids();
  await live.restore(1);
  assert.deepEqual([live.status().snapshotId, live.status().warning], [1, null], "data left by the preparation is put back first");
  assert.equal(await count(originOf(live)), 1);
  const after = productPids();
  assert.equal(after.length, 1);
  assert.notDeepEqual(after, before, "the product that held the old data was stopped and a new one started");
  await live.act(ADD);
  await live.act(ADD);
  await live.restore(0);
  assert.deepEqual([live.status().state, live.status().snapshotId, live.status().offScript, live.status().warning], ["ready", 0, false, null], "what the viewer changed is put back too");
  await live.restore(2);
  assert.equal(await count(originOf(live)), 2, "going on from a snapshot does not reset again");
  assert.equal(productPids().length, 1);
  await live.sleep();
});

test("the page in a frame has the product's data put back with permission, and is told why not without it", { skip }, async () => {
  await writeFile(join(project, "count.txt"), "7");
  const allowed = recapWith(recap.snapshots, { reset: "rm -f count.txt", allowed: true });
  const live = session(() => allowed);
  await live.restore(1);
  await live.act(ADD);
  const origin = originOf(live);
  const before = productPids();
  assert.equal(await live.putBack(), null);
  assert.deepEqual([live.status().state, live.status().snapshotId, live.status().warning], ["ready", null, null]);
  assert.notDeepEqual(productPids(), before, "the product was started again on clean data");
  assert.equal(await count(origin), 0);
  await live.sleep();

  await writeFile(join(project, "count.txt"), "7");
  const careful = session(() => recapWith(recap.snapshots, { reset: "rm -f count.txt", allowed: false }));
  await careful.restore(0);
  const kept = originOf(careful);
  assert.match((await careful.putBack()) ?? "", /^The product's data was not put back before this replay: the project has a command for that, "rm -f count\.txt", but RECAPP was not allowed/);
  assert.match(careful.status().warning ?? "", /not allowed/);
  assert.equal(await count(kept), 7);
  await careful.sleep();
});

test("without permission nothing is reset, and the warning says so even when the page matches", { skip }, async () => {
  const refused = recapWith(recap.snapshots, { reset: "rm -f count.txt", allowed: false });
  const careful = session(() => refused);
  await careful.restore(1);
  assert.match(careful.status().warning ?? "", /^The product's data was not put back before this replay: the project has a command for that, "rm -f count.txt", but RECAPP was not allowed to run it\. Start the recap with --reset/);
  assert.doesNotMatch(careful.status().warning ?? "", /not exactly/, "the page still matches, and that is not denied");
  await careful.sleep();

  await writeFile(join(project, "count.txt"), "7");
  await careful.restore(1);
  assert.match(careful.status().warning ?? "", /not exactly at snapshot 1/);
  assert.match(careful.status().warning ?? "", /but RECAPP was not allowed to run it/);
  assert.equal(await count(originOf(careful)), 8, "nothing was reset without permission");
  await careful.sleep();
});

test("a reset that fails is told with its exit code, never with what it printed, and the product still runs", { skip }, async () => {
  const broken = recapWith(recap.snapshots, { reset: "echo postgres://admin:secret@db is down >&2; exit 4", allowed: true });
  const unlucky = session(() => broken);
  await unlucky.restore(1);
  const warning = unlucky.status().warning ?? "";
  assert.match(warning, /The product's data was not put back before this replay: The reset command ".*" ended with code 4\. What it printed is in /);
  assert.equal(warning.split("is down").length, 2, "the output is not in the warning, only the command the brief gave");
  assert.deepEqual([unlucky.status().state, unlucky.status().snapshotId], ["ready", 1]);
  assert.equal(await count(originOf(unlucky)), 1);
  await unlucky.sleep();
});

test("following the show wakes the session and keeps the page at the snapshot on screen, one step at a time", { skip }, async () => {
  const live = session();
  const asked = live.follow(1);
  assert.notEqual(asked.state, "asleep", "following wakes a sleeping session");
  await until("the page at snapshot 1", () => live.status().state === "ready" && live.status().snapshotId === 1);
  const origin = originOf(live);
  assert.equal(await count(origin), 1);
  live.follow(2);
  await until("the page at snapshot 2", () => live.status().state === "ready" && live.status().snapshotId === 2);
  assert.equal(await count(origin), 2, "following one snapshot on plays one action");
  assert.equal(live.follow(2).snapshotId, 2, "following the snapshot the page is at plays nothing");
  assert.equal(await count(origin), 2);
  live.follow(9);
  await pause(200);
  assert.equal(live.status().snapshotId, 2, "a snapshot the show does not have is not followed");
  await live.sleep();
});

test("following leaves the page alone while somebody watches it or the copy has just acted on it", { skip }, async () => {
  const live = session();
  await live.restore(1);
  const watcher = watching(live);
  live.follow(2);
  await pause(400);
  assert.equal(live.status().snapshotId, 1, "a page somebody watches is not moved by the show");
  watcher.leave();
  await live.act(ADD);
  live.follow(2);
  await pause(400);
  assert.deepEqual([live.status().snapshotId, live.status().offScript], [1, true], "a page the copy just acted on is not moved by the show");
  await live.sleep();
});

test("restore, act, look and screenshot each wake a sleeping session and wait until it is ready", { skip }, async () => {
  const live = session();
  const done = await live.act(OPEN);
  assert.equal(done.status, 200);
  assert.deepEqual([live.status().state, live.status().snapshotId, live.status().offScript], ["ready", null, true]);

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

test("every address the page is sent to stays inside the product, and the address of the brief is taken for the live one", { skip }, async () => {
  const live = session();
  const opened = await live.act(OPEN);
  for (const value of ["//127.0.0.1:1/", "/\\127.0.0.1:1/", "http://localhost:1/", "file:///etc/hostname", `http://127.0.0.1:${process.env.OTHER_PORT}/`]) {
    await assert.rejects(live.act(act("Open another service", "goto", { value })), /Only addresses of the product/, value);
  }
  assert.equal((await live.look()).url, opened.url, "a refused address leaves the page where it was");
  const mapped = await live.act(act("Open the page the brief names", "goto", { value: "http://localhost:4999/about?x=1" }));
  assert.deepEqual([new URL(mapped.url).origin, new URL(mapped.url).pathname + new URL(mapped.url).search, mapped.status], [originOf(live), "/about?x=1", 200]);
  assert.deepEqual(hits, [], "nothing reached the other service");
  await live.sleep();
});

test("a link, a new window and a dialog cannot take the page out of the product, and the status says what was refused", { skip }, async () => {
  const live = session();
  await live.restore(0);
  const origin = originOf(live);

  await assert.rejects(live.act(follow("Leave")), /tried to go to http:\/\/127\.0\.0\.1:\d+\/left, which is outside the product/);
  assert.equal((await live.look()).url, `${origin}/`, "the page stayed where it was");
  assert.match(live.status().warning ?? "", /tried to go to .*\/left/);

  await assert.rejects(live.act(follow("Elsewhere")), /tried to open http:\/\/127\.0\.0\.1:\d+\/window in another window/);
  assert.equal((await live.look()).url, `${origin}/`);
  assert.match(live.status().warning ?? "", /in another window/);

  const asked = await live.act(press("Ask"));
  assert.equal(asked.url, `${origin}/`);
  assert.equal((await live.look()).title, "false", "the dialog was answered with Cancel");
  assert.match(live.status().warning ?? "", /showed a confirm dialog saying "Really\?"\. It was answered with Cancel\./);
  assert.deepEqual(hits, [], "nothing reached the other service");

  await live.restore(1);
  assert.equal(live.status().warning, null, "the next restore clears what was said");
  await live.sleep();
});

test("a show that opens another window is replayed with the page left where it was", { skip }, async () => {
  const old = unrecorded([OPEN, follow("Elsewhere"), ADD]);
  const live = session(() => old);
  await live.restore(2);
  const status = live.status();
  assert.deepEqual([status.state, status.snapshotId, status.offScript], ["ready", 2, false]);
  assert.match(status.warning ?? "", /could not be checked against snapshot 2: RECAPP has no record of what that snapshot's page contained/);
  assert.match(status.warning ?? "", /tried to open .*\/window in another window/);
  assert.equal(new URL(status.url ?? "").pathname, "/");
  assert.equal(await count(originOf(live)), 1);
  assert.deepEqual(hits, []);
  await live.sleep();
});

test("a replay that fails says the page is at no known snapshot", { skip }, async () => {
  const broken = unrecorded([OPEN, ADD, press("Remove"), ADD]);
  const live = session(() => broken);
  await assert.rejects(live.restore(3), /could not be brought to snapshot 3\. Replaying stopped after snapshot 1/);
  const status = live.status();
  assert.deepEqual([status.state, status.snapshotId, status.offScript, status.error], ["ready", 1, true, null]);
  assert.match(status.warning ?? "", /not known to be at any snapshot/);
  await live.restore(1);
  assert.deepEqual([live.status().snapshotId, live.status().offScript], [1, false]);
  assert.equal(await count(originOf(live)), 2, "after a failure the next restore starts from a clean browser");
  await live.sleep();
});

test("a watcher gets the status and frames, and its keys and text reach the page", { skip }, async () => {
  const live = session();
  const { statuses, frames, leave } = watching(live);
  assert.equal(statuses[0]?.state, "waking", "watching wakes the session and reports at once");
  await live.restore(0, true);
  await until("a frame of the page", () => frames.length > 0);
  assert.deepEqual([frames[0]?.[0], frames[0]?.[1]], [0xff, 0xd8]);
  assert.ok(statuses.some((status) => status.state === "restoring"));
  const origin = originOf(live);

  assert.equal(live.input({ type: "pointer", action: "move", x: 600, y: 600, button: "left", deltaX: 0, deltaY: 0 }), null);
  await pause(200);
  assert.equal(live.status().offScript, false, "moving the pointer keeps the page on the script");

  const key = (action: "down" | "up", name: string) => live.input({ type: "key", action, key: name, code: name, shift: false, control: false, alt: false, meta: false });
  for (const name of ["Tab", "Enter"]) {
    key("down", name);
    key("up", name);
  }
  await until("the Enter key to press the button", async () => (await count(origin)) === 1);
  assert.equal(live.status().offScript, true);
  assert.equal(statuses[statuses.length - 1]?.offScript, true);

  key("down", "Tab");
  key("up", "Tab");
  live.input({ type: "key", action: "down", key: "ф", code: "KeyA", shift: false, control: false, alt: false, meta: false });
  live.input({ type: "key", action: "down", key: "@", code: "KeyQ", shift: false, control: true, alt: true, meta: false });
  live.input({ type: "text", text: " hello" });
  await until("the typed text to appear", async () => /textbox "Note": ф@ hello/.test((await live.look()).aria));

  await live.sleep();
  assert.equal(statuses[statuses.length - 1]?.state, "asleep");
  assert.match(live.input({ type: "text", text: "late" }) ?? "", /asleep, so it takes no input/);
  leave();
});

test("frames are made only while somebody watches, and a new watcher gets the page as it is", { skip }, async () => {
  const live = session();
  await live.restore(0);
  const first = watching(live);
  await until("the first watcher's frame", () => first.frames.length > 0, 3000);
  first.leave();
  await live.act(ADD);
  await pause(300);
  const seen = first.frames.length;
  const second = watching(live);
  assert.equal(second.frames.length, 0, "no stale frame is kept while nobody watches");
  await until("the second watcher's frame", () => second.frames.length > 0, 3000);
  assert.equal(first.frames.length, seen);
  second.leave();
  await live.sleep();
});

test("a session nobody uses goes to sleep even with a client connected, and tells the client", { skip }, async () => {
  const live = session(() => recap, { idleMs: 600 });
  const { statuses, leave } = watching(live);
  await until("the session to wake", () => live.status().state === "ready");
  const origin = (await live.act(OPEN)).url;
  await until("the idle session to fall asleep", () => live.status().state === "asleep", 5000);
  assert.equal(statuses[statuses.length - 1]?.state, "asleep", "the connected client is told");
  assert.equal(await answers(origin), false);

  await live.restore(0);
  for (let turn = 0; turn < 6; turn++) {
    await pause(250);
    assert.equal(live.input({ type: "pointer", action: "move", x: 10 + turn, y: 10, button: "left", deltaX: 0, deltaY: 0 }), null, "input keeps the session awake");
  }
  assert.equal(live.status().state, "ready");
  await until("the session to fall asleep again", () => live.status().state === "asleep", 5000);

  await live.restore(0);
  for (let turn = 0; turn < 6; turn++) {
    await pause(250);
    assert.equal(live.keep().state, "ready", "the page in a frame keeps the session awake while it is used");
  }
  await until("the session to fall asleep once nobody keeps it", () => live.status().state === "asleep", 5000);
  assert.equal(live.keep().state, "asleep", "keeping does not wake a sleeping session");
  leave();
});

test("clients that only connect and reconnect do not keep the session awake", { skip }, async () => {
  const live = session(() => recap, { idleMs: 800 });
  await live.restore(0);
  const began = Date.now();
  let asleepAfter = 0;
  while (Date.now() - began < 5000 && asleepAfter === 0) {
    const visitor = watching(live);
    await pause(150);
    visitor.leave();
    if (visitor.statuses.some((status) => status.state === "asleep" || status.state === "waking")) asleepAfter = Date.now() - began;
  }
  assert.ok(asleepAfter > 0 && asleepAfter < 3000, `the session fell asleep ${asleepAfter} ms after its last use`);
  await live.sleep();
});

test("a newer restore from the viewer takes over, and the status never stops at the older one", { skip }, async () => {
  const live = session();
  const { statuses, leave } = watching(live);
  await until("the session to wake", () => live.status().state === "ready");
  const older = live.restore(2, true);
  const newer = live.restore(1, true);
  await Promise.all([older, newer]);
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 1]);
  const from = statuses.findIndex((status) => status.state === "restoring");
  const settled = statuses.slice(from).filter((status) => status.state === "ready");
  assert.deepEqual(
    settled.map((status) => status.snapshotId),
    [1],
    "ready is reported once, at the newest snapshot",
  );
  assert.equal(await count(originOf(live)), 1);

  const far = live.restore(2, true);
  await until("the replay to begin", () => live.status().state === "restoring");
  await live.restore(0, true);
  await far;
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 0]);
  leave();
  await live.sleep();
});

test("a restore that is replaced tells the code that asked for it, and an action waiting behind it finds the page ready", { skip }, async () => {
  const live = session();
  const { statuses, leave } = watching(live);
  await until("the session to wake", () => live.status().state === "ready");

  const fromCode = live.restore(2);
  const newer = live.restore(1);
  await assert.rejects(fromCode, /A newer restore took over/);
  await newer;
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 1]);

  const far = live.restore(2, true);
  await until("the replay to begin", () => live.status().state === "restoring");
  const acting = live.act(ADD);
  const last = live.restore(0, true);
  await far;
  await acting;
  await last;
  const acted = statuses.find((status) => status.offScript);
  assert.equal(acted?.state, "ready", "the action ran on a page whose status was ready, not still restoring");
  assert.deepEqual([live.status().state, live.status().snapshotId, live.status().offScript], ["ready", 0, false]);
  leave();
  await live.sleep();
});

test("sleep while waking answers at once, and waking again never runs two products", { skip }, async () => {
  const live = session();
  assert.equal(live.wake().state, "waking");
  const began = Date.now();
  assert.equal((await live.sleep()).state, "asleep");
  assert.ok(Date.now() - began < 200, `sleep answered after ${Date.now() - began} ms`);
  await until("what was starting to be stopped", () => productPids().length === 0, 10_000);

  live.wake();
  void live.sleep();
  live.wake();
  void live.sleep();
  assert.equal(live.wake().state, "waking");
  await until("the session to be ready", () => live.status().state === "ready");
  assert.equal(productPids().length, 1);
  await live.restore(0);
  assert.equal(new URL(live.status().url ?? "").pathname, "/");
  await live.sleep();
  assert.equal(productPids().length, 0);
});

test("sleep in the middle of a restore stops everything and the restore says so", { skip }, async () => {
  const live = session();
  await live.look();
  const restoring = live.restore(2);
  await until("the replay to begin", () => live.status().state === "restoring");
  const [outcome, status] = await Promise.all([restoring.then(() => "restored", (error: unknown) => (error instanceof Error ? error.message : String(error))), live.sleep()]);
  assert.match(outcome, /put to sleep/);
  assert.equal(status.state, "asleep");
  assert.equal(productPids().length, 0);
});

test("a page that hangs fails the session after the limit instead of holding it awake, and it can be woken again", { skip }, async () => {
  const live = session(() => recap, { idleMs: 60_000, stepLimitMs: 2500, quickLimitMs: 2500 });
  await live.restore(0);
  const began = Date.now();
  await assert.rejects(live.act(press("Hang")), /The page stopped answering: "Press Hang" was not finished after 3 s\. It was stopped/);
  assert.ok(Date.now() - began < 9000, `gave up after ${Date.now() - began} ms`);
  assert.equal(live.status().state, "failed");
  assert.match(live.status().error ?? "", /The page stopped answering/);
  await until("the product and the browser to stop", () => productPids().length === 0 && browsersOfThisProcess().length === 0, 8000);

  const { leave } = watching(live);
  await live.restore(0);
  const key = (action: "down" | "up", name: string) => live.input({ type: "key", action, key: name, code: name, shift: false, control: false, alt: false, meta: false });
  for (const name of ["Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Enter"]) {
    key("down", name);
    key("up", name);
  }
  await until("the session to give up on the page the viewer's input hung", () => live.status().state === "failed", 9000);
  assert.match(live.status().error ?? "", /The live page did not answer for 3 s while a viewer's input was being passed to it\. It was stopped/);
  await until("everything to stop again", () => productPids().length === 0 && browsersOfThisProcess().length === 0, 8000);
  leave();

  await live.restore(1);
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 1], "later calls are not blocked behind the hung one");
  await live.sleep();
});

test("frames are tried again when the screencast does not start", { skip }, async () => {
  const live = session();
  await live.restore(0);
  const cdp = (live as unknown as { running: { view: { cdp: { send: (method: string, params?: unknown) => Promise<unknown> } } } }).running.view.cdp;
  const send = cdp.send.bind(cdp);
  let refusedOnce = false;
  cdp.send = (method, params) => {
    if (method === "Page.startScreencast" && !refusedOnce) {
      refusedOnce = true;
      return Promise.reject(new Error("the browser was busy"));
    }
    return send(method, params);
  };
  const { frames, leave } = watching(live);
  await until("a frame after the second try", () => frames.length > 0, 5000);
  assert.equal(refusedOnce, true);
  leave();
  await live.sleep();
});

test("a product that stops on its own fails the session with the reason, and it can be woken again", { skip }, async () => {
  const live = session();
  await live.restore(0);
  const origin = originOf(live);
  await fetch(`${origin}/die`);
  await until("the session to notice", () => live.status().state === "failed", 5000);
  assert.match(live.status().error ?? "", /The product stopped on its own/);
  assert.deepEqual([live.status().snapshotId, live.status().url, live.status().warning], [null, null, null]);
  await until("the browser to be closed", () => browsersOfThisProcess().length === 0, 5000);
  await live.restore(1);
  assert.deepEqual([live.status().state, live.status().snapshotId], ["ready", 1]);
  await live.sleep();
});

test("a browser that dies fails the session and stops the product", { skip }, async () => {
  const live = session();
  await live.restore(0);
  const origin = originOf(live);
  const browsers = browsersOfThisProcess();
  assert.equal(browsers.length, 1);
  process.kill(browsers[0] ?? 0, "SIGKILL");
  await until("the session to notice", () => live.status().state === "failed", 5000);
  assert.match(live.status().error ?? "", /browser showing the live page stopped/);
  await until("the product to stop", async () => !(await answers(origin)), 5000);
  await assert.rejects(live.restore(9), /no snapshot 9/);
});

test("a product that does not start leaves the session failed with the reason", { skip }, async () => {
  const broken = recapWith(recap.snapshots, { start: "echo no product here && exit 3" });
  const live = session(() => broken);
  assert.equal(live.wake().state, "waking");
  await until("the wake to fail", () => live.status().state === "failed", 20_000);
  assert.match(live.status().error ?? "", /ended before the product answered/);
  assert.equal(live.status().warning, null);
  await assert.rejects(live.look(), /ended before the product answered/);
});

test("a recap that is still being prepared, or has nothing to open, cannot be woken", { skip }, async () => {
  const preparing = recapWith(recap.snapshots);
  preparing.stages[3] = { name: "snapshots", status: "running", note: null, error: null, startedAt: null, finishedAt: null };
  const early = session(() => preparing);
  early.wake();
  await until("the wake to be refused", () => early.status().state === "failed");
  assert.match(early.status().error ?? "", /still being prepared/);

  const nothing = session(() => recapWith([]));
  nothing.wake();
  await until("the wake to be refused", () => nothing.status().state === "failed");
  assert.match(nothing.status().error ?? "", /no browser steps/);
});
