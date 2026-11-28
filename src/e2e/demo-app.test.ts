import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { request } from "node:http";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { DEMO_APP } from "./paths.js";
import { freePort, runProcess, sleep } from "./processes.js";

interface Idea {
  id: string;
  title: string;
  author: string;
}

let dir = "";
let port = 0;
let server: ChildProcess | null = null;

async function start(): Promise<number> {
  const began = Date.now();
  server = spawn(process.execPath, ["server.js"], { cwd: dir, env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: "ignore" });
  while (Date.now() - began < 5000) {
    const up = await fetch(`http://127.0.0.1:${port}/`).then(
      () => true,
      () => false,
    );
    if (up) return Date.now() - began;
    await sleep(20);
  }
  throw new Error("The demo did not start");
}

async function stop(): Promise<void> {
  const running = server;
  server = null;
  if (!running || running.exitCode !== null) return;
  const exited = new Promise((resolve) => running.once("exit", resolve));
  running.kill("SIGTERM");
  await exited;
}

async function ideas(): Promise<Idea[]> {
  const response = await fetch(`http://127.0.0.1:${port}/api/ideas`);
  assert.equal(response.status, 200);
  return (await response.json()) as Idea[];
}

function post(body: unknown): Promise<Response> {
  return fetch(`http://127.0.0.1:${port}/api/ideas`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "idea-board-"));
  await cp(DEMO_APP, dir, { recursive: true, filter: (source) => basename(source) !== "data" });
  port = await freePort();
});

after(async () => {
  await stop();
  await rm(dir, { recursive: true, force: true });
});

test("starts within a few seconds and serves the page and the seeded ideas", async () => {
  assert.ok((await start()) < 3000);
  const page = await fetch(`http://127.0.0.1:${port}/`);
  assert.match(await page.text(), /<title>Idea board<\/title>/);
  const seeded = await ideas();
  assert.equal(seeded.length, 6);
  assert.equal(seeded[0]?.title, "Weekly digest email");
});

test("adds an idea on top and rejects one without a title", async () => {
  const created = await post({ title: "  Search  ", author: "" });
  assert.equal(created.status, 201);
  const idea = (await created.json()) as Idea;
  assert.equal(idea.title, "Search");
  assert.equal(idea.author, "Anonymous");
  assert.equal((await ideas())[0]?.id, idea.id);
  const empty = await post({ title: "   " });
  assert.equal(empty.status, 400);
  assert.deepEqual(await empty.json(), { error: "Give your idea a title" });
});

test("keeps ideas across a restart and resets to the seed", async () => {
  await stop();
  await start();
  assert.equal((await ideas()).length, 7);
  const reset = await runProcess(process.execPath, ["reset.js"], { cwd: dir, env: process.env, timeoutMs: 10_000 });
  assert.equal(reset.code, 0);
  assert.equal((await ideas()).length, 6);
  const stored = JSON.parse(await readFile(join(dir, "data", "ideas.json"), "utf8")) as Idea[];
  assert.equal(stored.length, 6);
});

function raw(method: string, path: string, chunks: Buffer[] = []): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, method, path, headers: { "content-type": "application/json" } }, (res) => {
      const parts: Buffer[] = [];
      res.on("data", (part: Buffer) => parts.push(part));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(parts).toString("utf8") }));
    });
    req.on("error", reject);
    for (const chunk of chunks) req.write(chunk);
    req.end();
  });
}

test("answers unknown paths with 404 and does not serve files outside public", async () => {
  for (const path of ["/server.js", "/../store.js", "/public/../store.js", "/%2e%2e/store.js", "/data/ideas.json"]) {
    const response = await raw("GET", path);
    assert.equal(response.status, 404, path);
    assert.doesNotMatch(response.body, /import|"title"/, path);
  }
});

test("rejects bodies that are not an idea object", async () => {
  for (const body of ["null", "42", "[]", "\"text\"", "{"]) {
    const response = await raw("POST", "/api/ideas", [Buffer.from(body)]);
    assert.equal(response.status, 400, body);
  }
  const huge = await raw("POST", "/api/ideas", [Buffer.from(JSON.stringify({ title: "x".repeat(20_000) }))]);
  assert.equal(huge.status, 400);
});

test("keeps characters that arrive split across chunks", async () => {
  const body = Buffer.from(JSON.stringify({ title: "Caf\u00e9 \u{1F680} mode", author: "\u{1F600}Zo\u00eb" }));
  const cut = body.indexOf(Buffer.from("\u{1F680}")) + 2;
  const response = await raw("POST", "/api/ideas", [body.subarray(0, cut), body.subarray(cut)]);
  assert.equal(response.status, 201);
  const idea = JSON.parse(response.body) as Idea;
  assert.equal(idea.title, "Caf\u00e9 \u{1F680} mode");
  assert.equal(idea.author, "\u{1F600}Zo\u00eb");
});

test("keeps every idea when many are posted at once", async () => {
  const before = (await ideas()).length;
  const titles = Array.from({ length: 12 }, (_, index) => `Parallel ${index}`);
  const answers = await Promise.all(titles.map((title) => post({ title })));
  assert.deepEqual(
    answers.map((answer) => answer.status),
    titles.map(() => 201),
  );
  const after = await ideas();
  assert.equal(after.length, before + titles.length);
  for (const title of titles) assert.ok(after.some((idea) => idea.title === title), title);
});
