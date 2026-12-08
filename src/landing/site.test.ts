import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { after, test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import { buildTimeline, SHOW_PACE } from "../presentation.js";
import type { Recap } from "../recap.js";
import { BRIDGE_LINES } from "../voice/bridge.js";
import { speechHash } from "../voice/cache.js";
import { insideLine, pickedLine } from "../voice/guide.js";
import { buildSite, landingConfig, SiteError, VERCEL_CONFIG, type FunctionsOptions } from "./site.js";

const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

const NARRATION = { provider: "elevenlabs", model: "eleven_flash_v2_5", voiceId: "voice-1" };
const clipName = (index: number) => `${String(index).repeat(64)}.mp3`;

function fixtureRecap(): Recap {
  const recap = sampleRecap("abcd1234", "/work/project");
  recap.stages = [{ name: "brief", status: "done", note: null, error: null, startedAt: null, finishedAt: null }];
  recap.snapshots = recap.snapshots.map((snapshot) => (snapshot.id === 1 ? { ...snapshot, before: { file: "0001-before.png", url: snapshot.url } } : snapshot));
  const clips = [
    { pointIndex: 0, beatIndex: 1, file: clipName(1), durationMs: 1500, words: [{ text: "Voting", startMs: 0, endMs: 300 }] },
    { pointIndex: 1, beatIndex: 0, file: clipName(2), durationMs: 1200 },
    { pointIndex: 1, beatIndex: 2, file: clipName(1), durationMs: 1500 },
  ];
  recap.narration = { ...NARRATION, characters: 80, clips };
  recap.timeline = buildTimeline(recap.presentation ?? { points: [] }, recap.snapshots, [], clips);
  return recap;
}

async function fixture(recap: Recap = fixtureRecap()) {
  const root = await mkdtemp(join(tmpdir(), "recapp-landing-"));
  roots.push(root);
  const home = join(root, "home");
  const repo = join(root, "repo");
  const recapDir = join(home, "recaps", recap.id);
  await mkdir(join(recapDir, "snapshots"), { recursive: true });
  await mkdir(join(home, "voice"), { recursive: true });
  await mkdir(join(repo, "visuals", "dist"), { recursive: true });
  await mkdir(join(repo, "landing", "demo", "data", "ffff0000"), { recursive: true });
  await mkdir(join(repo, "landing", "api"), { recursive: true });
  await writeFile(join(recapDir, "recap.json"), JSON.stringify(recap, null, 2));
  for (const file of ["0000.png", "0001.png", "0001-before.png", "0002.png", "0000.aria.yml"]) await writeFile(join(recapDir, "snapshots", file), `image ${file}`);
  for (const file of [clipName(1), clipName(2), clipName(3)]) await writeFile(join(home, "voice", file), `audio ${file}`);
  const bridge = BRIDGE_LINES.map((text, index) => ({ text, hash: speechHash({ name: NARRATION.provider, model: NARRATION.model, voiceId: NARRATION.voiceId }, text, "en"), durationMs: 900 + index }));
  for (const line of bridge) {
    await writeFile(join(home, "voice", `${line.hash}.mp3`), `audio ${line.text}`);
    await writeFile(join(home, "voice", `${line.hash}.json`), JSON.stringify({ format: "mp3", durationMs: line.durationMs, characters: line.text.length, words: [{ text: "Back", startMs: 0, endMs: 200 }] }));
  }
  await writeFile(join(home, "tour.json"), JSON.stringify({ recapId: recap.id }));
  await writeFile(join(repo, "visuals", "dist", "visuals.js"), "export const library = true;\n");
  await writeFile(join(repo, "landing", "demo", "stale.txt"), "old");
  await writeFile(join(repo, "landing", "demo", "data", "ffff0000", "recap.json"), "{}");
  await writeFile(join(repo, "landing", "api", "stale.mjs"), "old");
  const calls: FunctionsOptions[] = [];
  const webEnv: Record<string, string>[] = [];
  const options = {
    home,
    repoRoot: repo,
    web: async (repoRoot: string, env: Record<string, string>) => {
      webEnv.push(env);
      await mkdir(join(repoRoot, "landing", "demo", "assets"), { recursive: true });
      await writeFile(join(repoRoot, "landing", "demo", "index.html"), "<!doctype html>");
    },
    functions: async (given: FunctionsOptions) => {
      calls.push(given);
      await mkdir(given.outDir, { recursive: true });
      await writeFile(join(given.outDir, "ask.mjs"), "export default {};");
      return ["api/ask.mjs"];
    },
  };
  return { root, home, repo, recap, bridge, calls, webEnv, options };
}

async function tree(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(dir, path)] = createHash("sha256").update(await readFile(path)).digest("hex");
  }
  return files;
}

test("the build lays out the landing with only the files the show uses", async () => {
  const { home, repo, recap, bridge, calls, options } = await fixture();
  const built = await buildSite(options);
  assert.deepEqual(built, { recapId: "abcd1234", also: [], snapshots: 3, recordings: 2, bridge: 4, own: 0, unspoken: [], staged: 0, stagedCharacters: 0, functions: ["api/ask.mjs"], pages: 0 });
  const landing = join(repo, "landing");
  const files = Object.keys(await tree(landing)).sort();
  assert.deepEqual(
    files,
    [
      "api/ask.mjs",
      "config.js",
      "demo/data/abcd1234/bridge.json",
      "demo/data/abcd1234/lines.json",
      "demo/data/abcd1234/recap.json",
      "demo/data/abcd1234/snapshots/0000.png",
      "demo/data/abcd1234/snapshots/0001-before.png",
      "demo/data/abcd1234/snapshots/0001.png",
      ...[clipName(1), clipName(2), ...bridge.map((line) => `${line.hash}.mp3`)].map((file) => `demo/data/abcd1234/voice/${file}`).sort(),
      "demo/index.html",
      "demo/lib/visuals.js",
      "vercel.json",
    ].sort(),
  );
  const served = JSON.parse(await readFile(join(landing, "demo", "data", "abcd1234", "recap.json"), "utf8")) as unknown;
  const paced = buildTimeline(recap.presentation ?? { points: [] }, recap.snapshots, [], recap.narration?.clips ?? [], SHOW_PACE);
  assert.equal(recap.timeline?.pace, undefined);
  assert.equal(paced.pace, SHOW_PACE, "a recap timed before the pace is timed again for the page");
  assert.deepEqual(served, { ...recap, timeline: JSON.parse(JSON.stringify(paced)) as unknown, session: { ...recap.session, sessionId: "", cwd: "project" }, status: "ready" });
  assert.deepEqual(JSON.parse(await readFile(join(landing, "demo", "data", "abcd1234", "bridge.json"), "utf8")), {
    lines: bridge.map((line) => ({ file: `${line.hash}.mp3`, durationMs: line.durationMs, text: line.text, words: [{ text: "Back", startMs: 0, endMs: 200 }] })),
  });
  assert.equal(await readFile(join(landing, "demo", "lib", "visuals.js"), "utf8"), "export const library = true;\n");
  assert.equal(await readFile(join(landing, "demo", "data", "abcd1234", "snapshots", "0001-before.png"), "utf8"), "image 0001-before.png");
  assert.deepEqual(JSON.parse(await readFile(join(landing, "vercel.json"), "utf8")), VERCEL_CONFIG);
  assert.deepEqual(VERCEL_CONFIG, {
    rewrites: [{ source: "/r/:id", destination: "/demo/index.html" }],
    functions: { "api/ask.mjs": { maxDuration: 120 }, "api/transcribe.mjs": { maxDuration: 30 }, "api/access.mjs": { maxDuration: 15 } },
  });
  assert.equal(await readFile(join(landing, "config.js"), "utf8"), landingConfig("abcd1234"));
  assert.equal(landingConfig("abcd1234"), 'window.RECAPP_LANDING = {\n  recappOrigin: window.location.origin,\n  tourRecapId: "abcd1234",\n  viewerKey: ""\n};\n');
  assert.deepEqual(calls, [{ home, recapId: "abcd1234", repoRoot: repo, outDir: join(landing, "api") }]);
});

test("the agent's own lines go with the show when they were recorded, and those that were not are named", async () => {
  const recap = fixtureRecap();
  const point = recap.presentation?.points[1];
  assert.ok(point);
  point.scene = {
    visual: { template: "flow", data: { nodes: [{ id: "board", label: "Idea board" }, { id: "api", label: "Votes API", inside: { nodes: [{ id: "limit", label: "Rate limit" }] } }], edges: [{ from: "board", to: "api" }] }, steps: [{}] },
    stepMs: [800],
  };
  const { home, repo, options } = await fixture(recap);
  const speaker = { name: NARRATION.provider, model: NARRATION.model, voiceId: NARRATION.voiceId };
  const recorded = [insideLine("Votes API"), pickedLine("Idea board")];
  for (const text of recorded) {
    const hash = speechHash(speaker, text, "en");
    await writeFile(join(home, "voice", `${hash}.mp3`), `audio ${text}`);
    await writeFile(join(home, "voice", `${hash}.json`), JSON.stringify({ format: "mp3", durationMs: 1000, characters: text.length }));
  }
  const built = await buildSite(options);
  assert.equal(built.own, recorded.length);
  assert.deepEqual(built.unspoken, [pickedLine("Rate limit"), pickedLine("Idea board to Votes API")]);
  const data = join(repo, "landing", "demo", "data", "abcd1234");
  const lines = JSON.parse(await readFile(join(data, "lines.json"), "utf8")) as { guide: { text: string; file: string }[] };
  assert.deepEqual(Object.keys(lines), ["guide"]);
  assert.deepEqual(
    lines.guide.map((line) => line.text),
    [pickedLine("Idea board"), insideLine("Votes API")],
  );
  for (const line of lines.guide) assert.equal(await readFile(join(data, "voice", line.file), "utf8"), `audio ${line.text}`);
});

test("the product's own folder is served under /product with the driver in every page, its rewrites and a player that knows it", async () => {
  const { root, repo, webEnv, options } = await fixture();
  const folder = join(root, "product");
  await mkdir(join(folder, "assets"), { recursive: true });
  await writeFile(join(folder, "index.html"), '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Inbox</title>\n</head><body><script type="module" src="/product/app.js"></script></body></html>');
  await writeFile(join(folder, "ticket.html"), "<!doctype html><title>Ticket</title>");
  await writeFile(join(folder, "app.js"), "export {};");
  await writeFile(join(folder, "assets", "icon.svg"), "<svg/>");
  await mkdir(join(repo, "landing", "product"), { recursive: true });
  await writeFile(join(repo, "landing", "product", "stale.html"), "old");

  const built = await buildSite({ ...options, product: { folder, storage: "hollow-oak:", rewrites: [{ source: "/tickets/:id", destination: "/ticket.html" }] } });
  assert.equal(built.pages, 2);
  const product = join(repo, "landing", "product");
  assert.deepEqual(Object.keys(await tree(product)).sort(), ["__recapp/driver.js", "app.js", "assets/icon.svg", "index.html", "ticket.html"]);
  const page = await readFile(join(product, "index.html"), "utf8");
  assert.ok(page.startsWith('<!doctype html>\n<html lang="en">\n<head><script src="/product/__recapp/driver.js"></script>\n<meta charset="utf-8">'));
  assert.match(await readFile(join(product, "ticket.html"), "utf8"), /^<!doctype html><script src="\/product\/__recapp\/driver\.js"><\/script><title>Ticket<\/title>/);
  const driver = await readFile(join(product, "__recapp", "driver.js"), "utf8");
  assert.match(driver, /"stageOrigin":null/);
  assert.match(driver, /"freshPrefixes":\["hollow-oak:"\]/);
  const config = JSON.parse(await readFile(join(repo, "landing", "vercel.json"), "utf8")) as typeof VERCEL_CONFIG;
  assert.deepEqual(config.rewrites, [
    { source: "/r/:id", destination: "/demo/index.html" },
    { source: "/product/tickets/:id", destination: "/product/ticket.html" },
  ]);
  assert.deepEqual(config.functions, VERCEL_CONFIG.functions);
  assert.deepEqual(webEnv.at(-1), { VITE_RECAPP_PRODUCT: "/product" });

  const plain = await buildSite({ ...options, product: { folder } });
  assert.equal(plain.pages, 2);
  assert.match(await readFile(join(product, "__recapp", "driver.js"), "utf8"), /"freshPrefixes":\[\]/);

  await buildSite(options);
  await assert.rejects(stat(product));
  assert.deepEqual(webEnv.at(-1), { VITE_RECAPP_PRODUCT: "" });
  assert.deepEqual(JSON.parse(await readFile(join(repo, "landing", "vercel.json"), "utf8")), VERCEL_CONFIG);

  await assert.rejects(buildSite({ ...options, product: { folder: join(root, "nowhere") } }), (error: unknown) => error instanceof SiteError && /index\.html/.test(error.message));
});

test("building twice gives the same files", async () => {
  const { repo, options } = await fixture();
  await buildSite(options);
  const first = await tree(join(repo, "landing"));
  await buildSite({ ...options, recapId: "abcd1234" });
  assert.deepEqual(await tree(join(repo, "landing")), first);
});

test("without functions the build leaves landing/api alone", async () => {
  const { repo, calls, options } = await fixture();
  const built = await buildSite({ ...options, functions: null });
  assert.deepEqual(built.functions, []);
  assert.deepEqual(calls, []);
  assert.equal(await readFile(join(repo, "landing", "api", "stale.mjs"), "utf8"), "old");
});

test("a recording the show refers to that is missing stops the build before anything is replaced", async () => {
  const { home, repo, options } = await fixture();
  await rm(join(home, "voice", clipName(2)));
  await assert.rejects(buildSite(options), (error: unknown) => error instanceof SiteError && error.message.includes(clipName(2)));
  assert.equal(await readFile(join(repo, "landing", "demo", "stale.txt"), "utf8"), "old");
});

test("a missing bridge line, a recap that is not ready or an unknown recap stop the build", async () => {
  const missingLine = await fixture();
  await rm(join(missingLine.home, "voice", `${missingLine.bridge[2]?.hash}.json`));
  await assert.rejects(buildSite(missingLine.options), (error: unknown) => error instanceof SiteError && error.message.includes(BRIDGE_LINES[2]));

  const preparing = fixtureRecap();
  preparing.stages = [{ name: "narration", status: "running", note: null, error: null, startedAt: null, finishedAt: null }];
  await assert.rejects(buildSite((await fixture(preparing)).options), (error: unknown) => error instanceof SiteError && /not ready/.test(error.message));

  const unknown = await fixture();
  await assert.rejects(buildSite({ ...unknown.options, recapId: "ffff0000" }), (error: unknown) => error instanceof SiteError && /ffff0000/.test(error.message));
});
