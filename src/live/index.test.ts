import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Access } from "../access.js";
import type { Brief } from "../recap.js";
import { RecapStore } from "../store.js";
import { closeAllLive, findLivePage, livePage, NoLivePage, registerLiveRoutes } from "./index.js";

const run: Brief["run"] = { kind: "web_app", install: "", start: "npm start", url: "http://localhost:4870", portEnv: "PORT", reset: "", notes: "" };
const dirs: string[] = [];

after(async () => {
  await closeAllLive();
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

test("only a recap whose show has browser steps and an address to open has a live page", async () => {
  const dir = await mkdtemp(join(tmpdir(), "recapp-live-index-"));
  dirs.push(dir);
  const store = new RecapStore(dir);
  const session = { agent: "claude-code", sessionId: "11111111-2222-3333-4444-555555555555", cwd: dir };
  const options = { model: null, language: null, reset: false };
  const brief = { run } as unknown as Brief;
  const snapshot = { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4870/", status: 200, box: null, before: null };
  const withPage = store.create(session, options, []);
  withPage.brief = brief;
  withPage.snapshots = [snapshot];
  const noSteps = store.create(session, options, []);
  noSteps.brief = brief;
  const noAddress = store.create(session, options, []);
  noAddress.brief = { run: { ...run, url: "" } } as unknown as Brief;
  noAddress.snapshots = [snapshot];
  registerLiveRoutes(createServer(), store, new Access({ key: "d".repeat(64), listenHost: "127.0.0.1", port: 4821 }));

  assert.ok(findLivePage(withPage.id));
  for (const id of [noSteps.id, noAddress.id, "ffffffff"]) {
    assert.equal(findLivePage(id), null, id);
    assert.throws(() => livePage(id), NoLivePage);
  }
});
