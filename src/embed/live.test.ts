import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { freePort, processSource, stopAllApps } from "../app.js";
import { LiveSession } from "../live/session.js";
import type { Recap } from "../recap.js";
import { embedProxies } from "./index.js";
import { DRIVER_PATH } from "./protocol.js";
import { noBrowser } from "./testing.js";

const PRODUCT = `
const http = require("http");
http.createServer((req, res) => {
  res.setHeader("content-type", "text/html");
  res.end("<!doctype html><html><head><title>Counter</title></head><body><h1>Counter on " + process.env.PORT + "</h1><select aria-label='Kind of cleaning'><option value='standard'>Standard cleaning</option><option value='deep' selected>Deep cleaning</option></select></body></html>");
}).listen(Number(process.env.PORT), "127.0.0.1");
if (process.argv[2]) http.createServer((req, res) => res.end("{}")).listen(Number(process.argv[2]), "127.0.0.1");
`;

let project = "";
let dir = "";
let session: LiveSession;

let start = "node server.js";
let notes = "";

function recap(): Recap {
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: project },
    options: { model: null, language: null, reset: false },
    stages: [],
    requests: [],
    brief: { title: "Counter", summary: "", items: [], decisions: [], run: { kind: "web_app", install: "", start, url: "http://localhost:4999", portEnv: "PORT", reset: "", notes }, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation: { points: [{ title: "Counting", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [{ kind: "do", text: "Open the counter", action: "goto", find: "", role: "", query: "", value: "/" }] }] },
    product: null,
    snapshots: [{ id: 0, pointIndex: 0, beatIndex: 0, file: "9000.png", url: "http://localhost:4999/", status: 200, box: null, before: null }],
    failures: [],
    timeline: null,
  };
}

async function until(what: string, done: () => boolean): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (done()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail(`Waited too long for ${what}`);
}

before(async () => {
  if (noBrowser) return;
  project = await mkdtemp(join(tmpdir(), "recapp-embed-project-"));
  dir = await mkdtemp(join(tmpdir(), "recapp-embed-recap-"));
  await writeFile(join(project, "server.js"), PRODUCT);
  const gate = { viewer: () => ({ allowed: true }) as const };
  session = new LiveSession(dir, recap, { embed: embedProxies({ gate, host: "127.0.0.1", port: 4821 }) });
});

after(async () => {
  if (noBrowser) return;
  await session.close();
  await stopAllApps();
  await rm(project, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
});

test("the product's frame address appears with the live page and goes away with it", { skip: noBrowser }, async () => {
  assert.equal(session.status().embed, undefined);
  session.wake();
  await until("the live page", () => session.status().state === "ready" || session.status().state === "failed");
  const status = session.status();
  assert.equal(status.state, "ready", status.error ?? "");
  const port = status.embed?.port ?? 0;
  assert.ok(port > 0);
  const page = await fetch(`http://127.0.0.1:${port}/`);
  const body = await page.text();
  assert.match(body, /<h1>Counter on \d+<\/h1>/);
  assert.ok(body.includes(`<script src="${DRIVER_PATH}"></script>`));
  assert.equal(page.headers.get("content-security-policy"), "frame-ancestors http://127.0.0.1:4821");
  await session.sleep();
  assert.equal(session.status().embed, undefined);
  await assert.rejects(fetch(`http://127.0.0.1:${port}/`));
});

async function settled(): Promise<ReturnType<LiveSession["status"]>> {
  session.wake();
  await until("the live page", () => session.status().state === "ready" || session.status().state === "failed");
  return session.status();
}

const seesListeners = processSource() === null && "nothing here tells which process listens on a port";

test("a product that listens on a second port its notes name is stopped, and the live page says why", { skip: noBrowser || seesListeners }, async () => {
  const second = await freePort();
  start = `node server.js ${second}`;
  notes = `The page calls its API at http://localhost:${second}/api.`;
  try {
    const status = await settled();
    assert.equal(status.state, "failed");
    assert.equal(status.embed, undefined);
    const named = [4999, second].sort((a, b) => a - b);
    assert.match(status.error ?? "", new RegExp(`more than one port \\(${named[0]} and ${named[1]}\\)`));
    await assert.rejects(fetch(`http://127.0.0.1:${second}/`));
  } finally {
    start = "node server.js";
    notes = "";
    await session.sleep();
  }
});

test("a port in the notes that another program holds, or that nothing holds any more, does not keep the product out of the frame", { skip: noBrowser }, async () => {
  const storybook = createServer((req, res) => res.end("Storybook"));
  await new Promise<void>((resolve) => storybook.listen(0, "127.0.0.1", resolve));
  const side = (storybook.address() as AddressInfo).port;
  const gone = await freePort();
  notes = `Storybook ran at http://localhost:${side} for a side check, and the docs server on port ${gone} was stopped.`;
  try {
    const status = await settled();
    assert.equal(status.state, "ready", status.error ?? "");
    assert.ok((status.embed?.port ?? 0) > 0);
  } finally {
    notes = "";
    storybook.close();
    await session.sleep();
  }
});

test("a proxy that cannot start fails the live page with the reason", { skip: noBrowser }, async () => {
  const failing = new LiveSession(dir, recap, { embed: () => Promise.reject(new Error("no port is free")) });
  failing.wake();
  await until("the live page", () => failing.status().state === "ready" || failing.status().state === "failed");
  const status = failing.status();
  await failing.close();
  assert.equal(status.state, "failed");
  assert.equal(status.embed, undefined);
  assert.equal(status.error, "The product could not be put in a frame: no port is free");
});

test("without a proxy the live page does not start", { skip: noBrowser }, async () => {
  const bare = new LiveSession(dir, recap);
  bare.wake();
  await until("the live page", () => bare.status().state === "failed");
  const error = bare.status().error;
  await bare.close();
  assert.match(error ?? "", /no proxy/);
});

test("the copy is told that a native list did not open, with its options, when it clicks one", { skip: noBrowser }, async () => {
  const asking = new LiveSession(dir, recap, { embed: embedProxies({ gate: { viewer: () => ({ allowed: true }) }, host: "127.0.0.1", port: 4821 }) });
  try {
    await asking.copyAct({ kind: "do", text: "Opens the list", action: "click", find: "label", role: "", query: "Kind of cleaning", value: "" });
    const seen = await asking.copyLook();
    assert.match(seen.note ?? "", /^A script cannot open a native list of options, so nothing opened in the page\. The viewer does not have the real page open/);
    assert.match(seen.note ?? "", /1\. "Standard cleaning" \(value "standard"\)\n2\. "Deep cleaning" \(value "deep"\) \[chosen now\]/);
    assert.match(seen.aria, /combobox "Kind of cleaning"(?: \[focused\])?: Deep cleaning \[options: Standard cleaning \| Deep cleaning\]/);
    assert.equal((await asking.copyLook()).note, undefined);
  } finally {
    await asking.close();
  }
});
