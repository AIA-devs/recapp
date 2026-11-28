import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { get } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { previewServer, rewriteOf } from "./serve.js";

const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

const STREAMING = `
let release = null;
export async function POST(request) {
  const url = new URL(request.url);
  const text = await request.text();
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode("first:" + text + ":" + url.searchParams.get("recap") + ":" + request.headers.get("content-type") + "\\n"));
      await new Promise((resolve) => { release = resolve; });
      controller.enqueue(encoder.encode("second:" + process.env.RECAPP_PREVIEW_TEST + "\\n"));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream; charset=utf-8", "x-accel-buffering": "no" } });
}
export function GET() {
  release?.();
  return Response.json({ released: release !== null });
}
`;

const FETCHING = `export default { fetch: (request) => Response.json({ method: request.method }, { status: 201 }) };`;

async function site() {
  const root = await mkdtemp(join(tmpdir(), "recapp-preview-"));
  roots.push(root);
  await mkdir(join(root, "demo"), { recursive: true });
  await mkdir(join(root, "api"), { recursive: true });
  await writeFile(join(root, "index.html"), "landing page");
  await writeFile(join(root, "demo", "index.html"), "player page");
  await writeFile(join(root, "demo", "app.js"), "console.log(1);");
  await writeFile(join(root, "vercel.json"), JSON.stringify({ rewrites: [{ source: "/r/:id", destination: "/demo/index.html" }] }));
  await writeFile(join(root, "api", "stream.mjs"), STREAMING);
  await writeFile(join(root, "api", "fetching.mjs"), FETCHING);
  const server = await previewServer(root);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function rawStatus(address: string): Promise<number> {
  const url = new URL(address);
  return new Promise((resolve, reject) => {
    get({ host: url.hostname, port: url.port, path: address.slice(url.origin.length) }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    }).once("error", reject);
  });
}

test("rewrites match one path segment per parameter", () => {
  const rewrites = [{ source: "/r/:id", destination: "/demo/index.html" }, { source: "/x/:name/y", destination: "/to/:name.html" }];
  assert.equal(rewriteOf(rewrites, "/r/abcd1234"), "/demo/index.html");
  assert.equal(rewriteOf(rewrites, "/r/abcd1234/"), "/demo/index.html");
  assert.equal(rewriteOf(rewrites, "/x/page/y"), "/to/page.html");
  assert.equal(rewriteOf(rewrites, "/r/"), null);
  assert.equal(rewriteOf(rewrites, "/r/a/b"), null);
  assert.equal(rewriteOf(rewrites, "/other"), null);
});

test("the preview serves files, applies the rewrites and answers 404 otherwise", async () => {
  const base = await site();
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(await page.text(), "landing page");
  const player = await fetch(`${base}/r/abcd1234?embed=landing`);
  assert.equal(player.status, 200);
  assert.equal(await player.text(), "player page");
  assert.equal(await (await fetch(`${base}/demo/`)).text(), "player page");
  const script = await fetch(`${base}/demo/app.js`);
  assert.equal(script.headers.get("content-type"), "text/javascript; charset=utf-8");
  assert.equal((await fetch(`${base}/missing.html`)).status, 404);
  assert.equal(await rawStatus(`${base}/demo/..%2F..%2F..%2Fetc%2Fpasswd`), 400);
  assert.equal(await rawStatus(`${base}/demo/%2e%2e/%2e%2e/etc/passwd`), 404);
  assert.equal((await fetch(`${base}/api/stream.mjs`)).status, 404);
});

test("the preview routes /api/<name> to the function and streams its answer", async () => {
  process.env.RECAPP_PREVIEW_TEST = "passed through";
  const base = await site();
  const response = await fetch(`${base}/api/stream?recap=abcd1234`, { method: "POST", headers: { "content-type": "application/json" }, body: '{"a":1}' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.equal(response.headers.get("x-accel-buffering"), "no");
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  const first = await reader.read();
  assert.equal(decoder.decode(first.value), 'first:{"a":1}:abcd1234:application/json\n');
  assert.deepEqual(await (await fetch(`${base}/api/stream`)).json(), { released: true });
  let rest = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    rest += decoder.decode(chunk.value, { stream: true });
  }
  assert.equal(rest, "second:passed through\n");

  const viaDefault = await fetch(`${base}/api/fetching`, { method: "POST", body: "x" });
  assert.equal(viaDefault.status, 201);
  assert.deepEqual(await viaDefault.json(), { method: "POST" });
  assert.equal((await fetch(`${base}/api/stream`, { method: "PUT", body: "x" })).status, 405);
  assert.equal((await fetch(`${base}/api/nothing`, { method: "POST", body: "x" })).status, 404);
});
