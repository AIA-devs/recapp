import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { LANDING } from "./paths.js";
import { freePort, runProcess, sleep } from "./processes.js";

interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
}

let dir = "";
let port = 0;
let server: ChildProcess | null = null;

async function start(): Promise<number> {
  const began = Date.now();
  server = spawn("npm", ["start"], { cwd: dir, env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: "ignore", detached: true });
  while (Date.now() - began < 8000) {
    const up = await fetch(`http://127.0.0.1:${port}/`).then(
      () => true,
      () => false,
    );
    if (up) return Date.now() - began;
    await sleep(20);
  }
  throw new Error("The landing page did not start");
}

async function stop(): Promise<void> {
  const running = server;
  server = null;
  if (!running || running.exitCode !== null || running.pid === undefined) return;
  const exited = new Promise((resolve) => running.once("exit", resolve));
  process.kill(-running.pid, "SIGTERM");
  await exited;
}

async function reviews(): Promise<Review[]> {
  const response = await fetch(`http://127.0.0.1:${port}/api/reviews`);
  assert.equal(response.status, 200);
  return (await response.json()) as Review[];
}

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "landing-"));
  await cp(LANDING.app, dir, { recursive: true, filter: (source) => basename(source) !== "data" });
  port = await freePort();
});

after(async () => {
  await stop();
  await rm(dir, { recursive: true, force: true });
});

test("starts with npm start on PORT and serves the page in Russian, still without a form", async () => {
  assert.ok((await start()) < 5000);
  const page = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  assert.match(page, /<html lang="ru">/);
  assert.match(page, /Чистый дом/);
  assert.match(page, /id="request"/);
  assert.doesNotMatch(page, /<form/);
  for (const price of ["2 900", "6 500", "9 800"]) assert.ok(page.includes(price), price);
  for (const path of ["/styles.css", "/app.js", "/icon.svg"]) assert.equal((await fetch(`http://127.0.0.1:${port}${path}`)).status, 200, path);
});

test("serves the seeded reviews and nothing outside public", async () => {
  const seeded = await reviews();
  assert.equal(seeded.length, 3);
  assert.ok(seeded.every((review) => review.rating >= 1 && review.rating <= 5));
  for (const path of ["/server.js", "/seed.json", "/data/reviews.json", "/public/../store.js"]) {
    assert.equal((await fetch(`http://127.0.0.1:${port}${path}`)).status, 404, path);
  }
});

test("npm run reset puts the reviews back", async () => {
  await writeFile(join(dir, "data", "reviews.json"), "[]\n");
  assert.equal((await reviews()).length, 0);
  const reset = await runProcess("npm", ["run", "reset"], { cwd: dir, env: process.env, timeoutMs: 15_000 });
  assert.equal(reset.code, 0);
  assert.equal((await reviews()).length, 3);
  assert.deepEqual(JSON.parse(await readFile(join(dir, "data", "reviews.json"), "utf8")), JSON.parse(await readFile(join(dir, "seed.json"), "utf8")));
});
