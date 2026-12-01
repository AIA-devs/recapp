import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import type { PullRequest } from "../recap.js";
import { app, NOTHING_TO_OPEN, resetNote } from "./app.js";
import { runtimeFor } from "./index.js";

const PR: PullRequest = { url: "https://github.com/acme/shop/pull/12", owner: "acme", repo: "shop", number: 12, title: "Popover", body: "", base: "main", head: "popover", headSha: "abc1234", files: [], diff: "", diffCut: false };
const adapter = {} as never;

function unwritten(kind: "web_app" | "api" | "cli") {
  const recap = sampleRecap();
  recap.presentation = null;
  recap.scope = { kind: "focus", text: "PR", prs: [PR], run: PR.url };
  if (recap.brief) recap.brief.run.kind = kind;
  return recap;
}

test("the product of a web app starts while the show is still being written", async () => {
  const recap = unwritten("web_app");
  let reached = false;
  await app
    .run({
      recap,
      adapter,
      runtime: runtimeFor(recap, "/tmp/recapp-app-test"),
      checkout: async () => {
        reached = true;
        throw new Error("far enough");
      },
      note: async () => {},
    })
    .catch(() => undefined);
  assert.equal(reached, true);
});

test("the product of an API waits for the show, and does not start for a show with nothing to open", async () => {
  const recap = unwritten("api");
  const runtime = runtimeFor(recap, "/tmp/recapp-app-test");
  const notes: string[] = [];
  let reached = false;
  const done = app.run({
    recap,
    adapter,
    runtime,
    checkout: async () => {
      reached = true;
      throw new Error("not used");
    },
    note: async (text) => void notes.push(text),
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(notes, ["Waiting for the show, to see whether it opens the product"]);
  const written = sampleRecap().presentation;
  assert.ok(written);
  for (const point of written.points) point.beats = point.beats.filter((beat) => beat.kind === "say");
  recap.presentation = written;
  runtime.progress.showWritten();
  await done;
  assert.equal(reached, false);
  assert.equal(notes[notes.length - 1], NOTHING_TO_OPEN);
});

test("a product that is not opened in a browser is not started", async () => {
  const recap = unwritten("cli");
  const notes: string[] = [];
  await app.run({ recap, adapter, runtime: runtimeFor(recap, "/tmp/recapp-app-test"), note: async (text) => void notes.push(text) });
  assert.deepEqual(notes, [NOTHING_TO_OPEN]);
});


test("a product without a reset command gets no word about resetting", () => {
  assert.equal(resetNote("", true), "");
  assert.equal(resetNote("", false), "");
});

test("an allowed reset is named in the note", () => {
  assert.equal(resetNote("npm run reset", true), ', after resetting its data with "npm run reset"');
});

test("a reset command that was not allowed is said, with the way to allow it", () => {
  assert.match(resetNote("npm run reset", false), /was not reset: "npm run reset" runs only when RECAPP is started with --reset/);
});
