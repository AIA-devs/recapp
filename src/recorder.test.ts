import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import type { Beat } from "./presentation.js";
import { ariaFileOf, closeAllRecorders, PageHung, Recorder, StepError } from "./recorder.js";

test("what a snapshot's page contained is kept next to its picture", () => {
  assert.equal(ariaFileOf("0004.png"), "0004.aria.yml");
});

const hasBrowser = await chromium.launch({ headless: true }).then(
  (found) => found.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

function beat(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

function follow(name: string): Beat {
  return beat(`Follow ${name}`, "click", { find: "role", role: "link", query: name });
}

let product: Server;
let other: Server;
let origin = "";
let elsewhere = "";
const hits: string[] = [];
const dirs: string[] = [];

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));
}

async function folder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-recorder-"));
  dirs.push(dir);
  return dir;
}

before(async () => {
  if (!hasBrowser) return;
  other = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.end("another service");
  });
  elsewhere = await listen(other);
  product = createServer((req, res) => {
    if (req.url === "/away") return res.writeHead(302, { location: `${elsewhere}/by-redirect` }).end();
    res.setHeader("content-type", "text/html");
    if (req.url === "/empty") return res.end("");
    res.end(`<title>Product</title><h1>Page ${req.url}</h1><a href="/second">Second</a> <a href="${elsewhere}/by-link">Leave</a> <a target="_blank" href="${elsewhere}/by-window">Elsewhere</a> <button onclick="for (;;) {}">Hang</button>`);
  });
  origin = await listen(product);
});

after(async () => {
  await closeAllRecorders();
  for (const server of [product, other]) if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

test("a recorded step keeps its picture, the frame before it and what the page contained", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const first = await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const second = await recorder.run(0, 1, follow("Second"), origin);
  await recorder.close();
  assert.deepEqual([first.id, first.file, first.before, first.status], [0, "0000.png", null, 200]);
  assert.deepEqual([second.id, second.file, second.url], [1, "0001.png", `${origin}/second`]);
  assert.deepEqual(second.before, { file: "0001-before.png", url: `${origin}/` });
  assert.ok(second.box && second.box.width > 0);
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png", "0001-before.png", "0001.aria.yml", "0001.png"]);
  assert.match(await readFile(join(dir, "0001.aria.yml"), "utf8"), /heading "Page \/second"/);
});

test("a step that tries to leave the product fails with the address that was refused, and leaves no files or gap behind", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  for (const [step, said] of [
    [follow("Leave"), /tried to go to \S+\/by-link, which is outside the product/],
    [follow("Elsewhere"), /tried to open \S+\/by-window in another window/],
    [beat("Open a page that sends the browser away", "goto", { value: "/away" }), /tried to go to \S+\/by-redirect, which is outside the product/],
    [beat("Open another service", "goto", { value: `${elsewhere}/direct` }), /Only addresses of the product/],
  ] as const) {
    await assert.rejects(recorder.run(0, 1, step, origin), (error: unknown) => {
      assert.ok(error instanceof StepError, step.text);
      assert.match(error.message, said);
      assert.equal(error.url, `${origin}/`, "the page stayed in the product");
      return true;
    });
  }
  const next = await recorder.run(0, 2, follow("Second"), origin);
  await recorder.close();
  assert.equal(next.id, 1, "failed steps take no id");
  assert.deepEqual(hits, [], "nothing reached the other service");
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png", "0001-before.png", "0001.aria.yml", "0001.png"]);
});

test("a page whose content cannot be saved is still a good step", { skip }, async () => {
  const dir = await folder();
  await mkdir(join(dir, "0000.aria.yml"));
  const recorder = await Recorder.open(dir, origin);
  const first = await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const second = await recorder.run(0, 1, follow("Second"), origin);
  await recorder.close();
  assert.deepEqual([first.id, second.id], [0, 1]);
  assert.equal(existsSync(join(dir, "0000.png")), true);
  assert.equal(existsSync(join(dir, "0001.aria.yml")), true);
});

test("an address written the way the brief has it is opened on the product as it runs now", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin, ["http://localhost:4870"]);
  const opened = await recorder.run(0, 0, beat("Open the page the brief names", "goto", { value: "http://localhost:4870/second?tab=1" }), origin);
  await recorder.close();
  assert.equal(opened.url, `${origin}/second?tab=1`);
  assert.equal(opened.status, 200);
});

test("an empty page is recorded as empty, so a later check has something to compare with", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open an empty page", "goto", { value: "/empty" }), origin);
  await recorder.close();
  assert.equal(existsSync(join(dir, "0000.aria.yml")), true);
  assert.equal(await readFile(join(dir, "0000.aria.yml"), "utf8"), "");
});

test("a page that hangs fails its step after the limit, and the steps after it at once, without asking for a repair", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin, [], 2500);
  await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const began = Date.now();
  await assert.rejects(recorder.run(0, 1, beat("Press the button that never returns", "click", { find: "role", role: "button", query: "Hang" }), origin), (error: unknown) => {
    assert.ok(error instanceof PageHung);
    assert.ok(!(error instanceof StepError), "a hung page is not a step the copy could repair");
    assert.match(error.message, /The page stopped answering: "Press the button that never returns" was not finished after 3 s/);
    return true;
  });
  assert.ok(Date.now() - began < 8000, `gave up after ${Date.now() - began} ms`);
  const again = Date.now();
  await assert.rejects(recorder.run(0, 2, follow("Second"), origin), /stopped answering earlier in the show/);
  assert.ok(Date.now() - again < 500);
  await recorder.close();
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png"]);
});
