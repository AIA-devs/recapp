import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { chromium } from "playwright";
import { freePort, stopAllApps } from "../app.js";
import { embedProxies } from "../embed/index.js";
import type { Beat, Presentation, Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { SessionStore, signInKey } from "../signin-store.js";
import { LiveSession, type SessionOptions } from "./session.js";

const hasBrowser = await chromium.launch({ headless: true }).then(
  (browser) => browser.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

const MARK = `recapp-live-session-${process.pid}`;

const PRODUCT = `
const http = require("http");
const fs = require("fs");
const read = () => (fs.existsSync("count.txt") ? Number(fs.readFileSync("count.txt", "utf8")) : 0);
const page = () => '<!doctype html><html><head><title>Counter</title></head><body><h1>Counter</h1><p id="count">Count: ' + read() + '</p>' +
  '<button onclick="fetch(\\'/add\\', { method: \\'POST\\' }).then((r) => r.text()).then((t) => { document.getElementById(\\'count\\').textContent = \\'Count: \\' + t; })">Add</button>' +
  '<button onclick="for (;;) {}">Hang</button></body></html>';
http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/add") { fs.writeFileSync("count.txt", String(read() + 1)); return res.end(String(read())); }
  if (req.url === "/count") return res.end(String(read()));
  if (req.url === "/whoami") return res.end(req.headers.cookie || "nobody");
  if (req.url === "/die") { res.end("bye"); return setTimeout(() => process.exit(3), 20); }
  res.setHeader("content-type", "text/html");
  res.end(page());
}).listen(Number(process.env.PORT), "127.0.0.1");
`;

const RUN = { kind: "web_app" as const, install: "", start: `node server.js ${MARK}`, url: "http://localhost:4999", portEnv: "PORT", reset: "", notes: "" };

function act(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

function press(name: string): Beat {
  return act(`Press ${name}`, "click", { find: "role", role: "button", query: name });
}

const OPEN = act("Open the counter", "goto", { value: "/" });
const ADD = press("Add");
const show: Presentation = { points: [{ title: "Counting", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [OPEN, ADD, ADD] }] };
const SNAPSHOTS: Snapshot[] = show.points[0]?.beats.map((_beat, index) => ({ id: index, pointIndex: 0, beatIndex: index, file: `${String(index).padStart(4, "0")}.png`, url: "http://localhost:4999/", status: 200, box: null, before: null })) ?? [];

let project = "";
let dir = "";
const sessions: LiveSession[] = [];
const gate = { viewer: () => ({ allowed: true }) as const };

function recapWith(snapshots: Snapshot[], changes: { start?: string; reset?: string; allowed?: boolean } = {}): Recap {
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: project },
    options: { model: null, language: null, reset: changes.allowed ?? false },
    stages: ["brief", "script", "app", "snapshots"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: { title: "Counter", summary: "", items: [], decisions: [], run: { ...RUN, start: changes.start ?? RUN.start, reset: changes.reset ?? "" }, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation: show,
    product: null,
    snapshots,
    failures: [],
    timeline: null,
  };
}

const recap = () => recapWith(SNAPSHOTS);

function session(of: () => Recap | null = recap, options: SessionOptions = {}): LiveSession {
  const made = new LiveSession(dir, of, { embed: embedProxies({ gate, host: "127.0.0.1", port: 4821 }), ...options });
  sessions.push(made);
  return made;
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

async function ready(live: LiveSession): Promise<string> {
  live.wake();
  await until("the live page to be ready", () => live.status().state !== "waking");
  assert.equal(live.status().state, "ready", live.status().error ?? "");
  return `http://127.0.0.1:${live.status().embed?.port ?? 0}`;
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

function processes(matches: (command: string) => boolean): number[] {
  const found: number[] = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      if (matches(readFileSync(`/proc/${entry}/cmdline`, "utf8").split("\0").join(" "))) found.push(Number(entry));
    } catch {}
  }
  return found;
}

function productPids(): number[] {
  return processes((command) => command.includes(MARK));
}

function browsersOfThisProcess(): number[] {
  return processes((command) => /headless|chrom/i.test(command)).filter((pid) => {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]) === process.pid;
    } catch {
      return false;
    }
  });
}

before(async () => {
  if (!hasBrowser) return;
  project = await mkdtemp(join(tmpdir(), "recapp-live-product-"));
  dir = await mkdtemp(join(tmpdir(), "recapp-live-recap-"));
  await writeFile(join(project, "server.js"), PRODUCT);
});

beforeEach(async () => {
  if (!hasBrowser) return;
  await rm(join(project, "count.txt"), { force: true });
});

after(async () => {
  await Promise.all(sessions.map((made) => made.close()));
  await stopAllApps(500);
  for (const folder of [project, dir]) if (folder) await rm(folder, { recursive: true, force: true });
});

test("waking starts the product behind its frame address without a browser, and sleep stops both", { skip }, async () => {
  const live = session();
  assert.deepEqual(live.status(), { state: "asleep", error: null });
  const origin = await ready(live);
  const page = await (await fetch(`${origin}/`)).text();
  assert.match(page, /<h1>Counter<\/h1>/);
  assert.equal(productPids().length, 1);
  assert.deepEqual(browsersOfThisProcess(), [], "no browser runs on the server for the viewer");
  assert.deepEqual(await live.sleep(), { state: "asleep", error: null });
  assert.equal(await answers(origin), false, "the frame address goes away with the session");
  await until("the product to stop", () => productPids().length === 0, 5000);
});

test("a browser runs on the server only while the copy needs a page, and goes with the session", { skip }, async () => {
  const live = session();
  await ready(live);
  assert.deepEqual(browsersOfThisProcess(), []);
  await live.copyRestore(1);
  assert.match((await live.copyLook()).aria, /Count: 1/, "the copy's page was brought to the moment with the show's steps");
  assert.equal(browsersOfThisProcess().length, 1);
  await live.sleep();
  await until("the copy's browser to be closed", () => browsersOfThisProcess().length === 0, 5000);
});

test("with permission the product is stopped, its data put back and it is started again", { skip }, async () => {
  await writeFile(join(project, "count.txt"), "7");
  const live = session(() => recapWith(SNAPSHOTS, { reset: "rm -f count.txt", allowed: true }));
  const origin = await ready(live);
  assert.equal(await count(origin), 7);
  const before = productPids();
  assert.equal(await live.putBack(), null);
  assert.equal(live.status().state, "ready");
  assert.equal(await count(origin), 0, "the frame address reaches the product that was started again");
  const started = productPids();
  assert.equal(started.length, 1);
  assert.notDeepEqual(started, before, "the product that held the old data was stopped and a new one started");
  await live.sleep();
});

test("without permission nothing is reset, and the note says so", { skip }, async () => {
  await writeFile(join(project, "count.txt"), "7");
  const careful = session(() => recapWith(SNAPSHOTS, { reset: "rm -f count.txt", allowed: false }));
  const origin = await ready(careful);
  assert.match((await careful.putBack()) ?? "", /^The product's data was not put back before this replay: the project has a command for that, "rm -f count\.txt", but RECAPP was not allowed to run it\. Start the recap with --reset/);
  assert.equal(await count(origin), 7);
  await careful.sleep();
});

test("a reset that fails is told with its exit code, never with what it printed, and the product still runs", { skip }, async () => {
  const unlucky = session(() => recapWith(SNAPSHOTS, { reset: "echo postgres://admin:secret@db is down >&2; exit 4", allowed: true }));
  const origin = await ready(unlucky);
  const note = (await unlucky.putBack()) ?? "";
  assert.match(note, /The product's data was not put back before this replay: The reset command ".*" ended with code 4\. What it printed is in /);
  assert.equal(note.split("is down").length, 2, "the output is not in the note, only the command the brief gave");
  assert.equal(unlucky.status().state, "ready");
  assert.equal(await count(origin), 0);
  await unlucky.sleep();
});

test("a session nobody uses goes to sleep, and the page in a frame keeps it awake while it is used", { skip }, async () => {
  const live = session(recap, { idleMs: 600 });
  const origin = await ready(live);
  await until("the idle session to fall asleep", () => live.status().state === "asleep", 5000);
  assert.equal(await answers(origin), false);

  await ready(live);
  for (let turn = 0; turn < 6; turn++) {
    await pause(250);
    assert.equal(live.keep().state, "ready", "keeping holds the session awake");
  }
  await until("the session to fall asleep once nobody keeps it", () => live.status().state === "asleep", 5000);
  assert.equal(live.keep().state, "asleep", "keeping does not wake a sleeping session");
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
  await live.sleep();
  assert.equal(productPids().length, 0);
});

test("a page of the copy's that hangs fails the session after the limit, and it can be woken again", { skip }, async () => {
  const live = session(recap, { idleMs: 60_000, stepLimitMs: 2500, quickLimitMs: 2500 });
  await ready(live);
  const began = Date.now();
  await assert.rejects(live.copyAct(press("Hang")), /did not answer for 5 s while "Press Hang" was being done on it/);
  assert.ok(Date.now() - began < 12_000, `gave up after ${Date.now() - began} ms`);
  assert.equal(live.status().state, "failed");
  assert.match(live.status().error ?? "", /It was stopped, together with the product, and can be woken again/);
  await until("the product and the browser to stop", () => productPids().length === 0 && browsersOfThisProcess().length === 0, 8000);
  await ready(live);
  await live.sleep();
});

test("a product that stops on its own fails the session with the reason, and it can be woken again", { skip }, async () => {
  const live = session();
  const origin = await ready(live);
  await fetch(`${origin}/die`);
  await until("the session to notice", () => live.status().state === "failed", 5000);
  assert.match(live.status().error ?? "", /The product stopped on its own/);
  assert.equal(live.status().embed, undefined);
  await ready(live);
  await live.sleep();
});

test("a product that does not start leaves the session failed with the reason", { skip }, async () => {
  const live = session(() => recapWith(SNAPSHOTS, { start: "echo no product here && exit 3" }));
  assert.equal(live.wake().state, "waking");
  await until("the wake to fail", () => live.status().state === "failed", 20_000);
  assert.match(live.status().error ?? "", /ended before the product answered/);
  await assert.rejects(live.copyLook(), /ended before the product answered/);
});

test("a recap that is still being prepared, or has nothing to open, cannot be woken", { skip }, async () => {
  const preparing = recapWith(SNAPSHOTS);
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

test("a sign-in the product's page hands over is kept for the project, given to every page after it, and the product moves to its own address for the next one", { skip }, async () => {
  const own = await freePort();
  const behind = recapWith([]);
  behind.signIn = { provider: "https://idp.example.com", page: "/" };
  if (behind.brief) behind.brief.run.url = `http://localhost:${own}`;
  const store = new SessionStore(join(dir, "signin"));
  const first = session(() => behind, { sessions: store });
  const origin = await ready(first);
  assert.equal(new URL(origin).port, String(own), "a recap that met a sign-in is served at the product's own address");
  assert.equal(first.status().signedIn, null);
  const hand = (body: object, cookie = ""): Promise<Response> => fetch(`${origin}/__recapp/session`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body) });
  assert.equal((await hand({ local: {}, session: {} })).status, 204);
  assert.equal(first.status().signedIn, null, "a page that holds nothing is not a sign-in");
  assert.equal((await hand({ local: { theme: "dark" }, session: { token: "t-1" } }, "sid=abc; recapp_key_4821=secret")).status, 204);
  assert.equal(first.status().signedIn?.origin, origin);
  const key = signInKey(behind) ?? "";
  await until("the sign-in to be kept", async () => (await store.read(key)) !== null);
  assert.deepEqual({ ...(await store.read(key)), savedAt: "" }, { origin, savedAt: "", cookies: { sid: "abc" }, local: { theme: "dark" }, session: { token: "t-1" } });
  assert.match(await (await fetch(`${origin}/__recapp/driver.js`)).text(), /"session":\{"token":"t-1"\}/);
  assert.equal((await hand({ local: { theme: "dark", draft: "x" }, session: { token: "t-2" }, update: true })).status, 204);
  await until("the renewed token to be kept", async () => (await store.read(key))?.session.token === "t-2");
  assert.deepEqual((await store.read(key))?.local, { theme: "dark" }, "nothing else of the page is added");
  assert.equal((await fetch(`${origin}/__recapp/session`, { method: "POST", headers: { "content-type": "application/json", origin: "http://evil.example" }, body: "{}" })).status, 400);
  await first.sleep();

  const plain = recapWith(SNAPSHOTS);
  if (plain.brief) plain.brief.run.url = `http://localhost:${own}`;
  await store.remove(signInKey(plain) ?? "");
  const second = session(() => plain, { sessions: store });
  const elsewhere = await ready(second);
  assert.notEqual(new URL(elsewhere).port, String(own), "a recap that never met a sign-in keeps the frame away from the product's own address");
  const address = await second.signIn();
  assert.equal(address.declared, `http://localhost:${own}`);
  assert.equal(address.status.embed?.port, own, "asked for a sign-in, the product moves to its own address");
  assert.equal(await answers(elsewhere), false);
  assert.match(await (await fetch(`http://127.0.0.1:${own}/`)).text(), /<h1>Counter<\/h1>/);
});

test("a recap with a test account signs the live page in when it wakes and removes the account when it sleeps", { skip }, async () => {
  const account = recapWith(SNAPSHOTS);
  if (account.brief) {
    account.brief.run.signIn = {
      account: "a test counter",
      where: "the local file",
      prepare: "echo made > account.txt; echo RECAPP_SID=good",
      steps: [{ action: "cookie", find: "", role: "", query: "sid", value: "{{SID}}" }],
      check: "/",
      cleanup: 'echo "removed $RECAPP_SID" > account.txt',
    };
  }
  const store = new SessionStore(join(dir, "account"));
  const live = session(() => account, { sessions: store });
  const origin = await ready(live);
  assert.equal(await readFile(join(project, "account.txt"), "utf8"), "made\n");
  assert.ok(live.status().signedIn, "the live page says it is signed in");
  assert.deepEqual((await store.read(signInKey(account) ?? ""))?.cookies, { sid: "good" });
  assert.equal(await (await fetch(`${origin}/whoami`)).text(), "sid=good", "the frame gets the account's cookie without a sign-in of the viewer's own");
  await live.sleep();
  assert.equal(await readFile(join(project, "account.txt"), "utf8"), "removed good\n");
  assert.equal(await store.read(signInKey(account) ?? ""), null, "the sign-in of the removed account is not kept");
  assert.doesNotMatch(readFileSync(join(dir, "live.log"), "utf8"), /RECAPP_SID=good/);
});
