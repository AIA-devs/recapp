import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import type { AgentAdapter } from "../agents/types.js";
import type { Beat, Presentation } from "../presentation.js";
import type { Recap, SignInRecipe, SignInStep } from "../recap.js";
import { closeAllRecorders } from "../recorder.js";
import { SessionStore, signInKey } from "../signin-store.js";
import { holdAccount } from "../test-account.js";
import { RECORDING_STAGES, runtimeFor, startOver } from "./index.js";
import { signInNote, snapshots } from "./snapshots.js";

const skip = (await chromium.launch({ headless: true }).then(
  (found) => found.close().then(() => true),
  () => false,
))
  ? false
  : "the Playwright browser is not installed";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const open = (value: string): Beat => ({ kind: "do", text: "I open the lockers", action: "goto", find: "", role: "", query: "", value });
const press = (query: string): Beat => ({ kind: "do", text: `I press ${query}`, action: "click", find: "role", role: "button", query, value: "" });

let product: Server;
let origin = "";
let dir = "";
let asked = 0;

const adapter = {
  name: "test",
  ask: async () => {
    asked++;
    throw new Error("The copy was asked to repair a step");
  },
} as unknown as AgentAdapter;

function show(): Presentation {
  const none = { kind: "none" as const, source: "", caption: "" };
  return {
    points: [
      { title: "Assign", relatesTo: [], visual: none, beats: [say("The lockers."), open("/"), press("Assign"), press("Assign")] },
      { title: "Again", relatesTo: [], visual: none, beats: [press("Assign"), say("Done.")] },
    ],
  };
}

function recapOf(): Recap {
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: dir },
    options: { model: null, language: null, reset: false },
    stages: ["brief", "script", "visuals", "app", "snapshots", "narration"].map((name) => ({ name, status: "done", note: "old", error: null, startedAt: "x", finishedAt: "y" })),
    requests: [],
    brief: { title: "Lockers", summary: "", items: [], decisions: [], run: { kind: "web_app", install: "", start: "node server.js", url: "http://localhost:3001", portEnv: "PORT", reset: "", notes: "" }, demo: [], questions: [], risks: [] },
    copyId: "copy-1",
    presentation: show(),
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  };
}

async function record(recap: Recap, sessions: SessionStore, copy: AgentAdapter = adapter): Promise<string> {
  let note = "";
  await snapshots.run({
    recap,
    adapter: copy,
    sessions,
    runtime: { ...runtimeFor(recap, await mkdtemp(join(dir, "recap-"))), app: { url: `${origin}/`, pid: 0, ownerChecked: true, exited: new Promise(() => {}), stop: async () => {} } },
    note: async (text) => {
      note = text;
    },
  });
  return note;
}

before(async () => {
  if (skip) return;
  dir = await mkdtemp(join(tmpdir(), "recapp-signin-stage-"));
  product = createServer((req, res) => {
    res.setHeader("content-type", "text/html");
    if (/(^|;\s*)sid=good/.test(req.headers.cookie ?? "") && req.url === "/") return void res.end(`<title>Lockers</title><h1>Lockers</h1><p id="n">0</p><button onclick="n.textContent = Number(n.textContent) + 1">Assign</button>`);
    if (req.url === "/login") return void res.end(`<title>Sign in</title><h1>Sign in</h1><button onclick="location.assign('https://idp.invalid/auth?client_id=spa&redirect_uri=x')">Login</button>`);
    res.end(`<title>Lockers</title><script>if (!sessionStorage.getItem("token")) location.replace("/login")</script><h1>Lockers</h1><p id="n">0</p><button onclick="n.textContent = Number(n.textContent) + 1">Assign</button>`);
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(product.address() as AddressInfo).port}`;
});

after(async () => {
  if (skip) return;
  await closeAllRecorders();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

test("a show that lands on the product's login page says so, records nothing behind it and does not ask for a repair", { skip }, async () => {
  const recap = recapOf();
  const note = await record(recap, new SessionStore(join(dir, "none")));
  assert.deepEqual(recap.signIn, { provider: null, page: "/login" });
  assert.equal(recap.snapshots.length, 1, "the page it opened is still recorded");
  assert.deepEqual(
    recap.failures.map((failure) => [failure.pointIndex, failure.beatIndex, failure.message]),
    [
      [0, 2, "The product asked for a sign-in on its page /login, so this step could not be recorded"],
      [0, 3, "The product asked for a sign-in on its page /login earlier in the show, so this step was not recorded"],
      [1, 0, "The product asked for a sign-in on its page /login earlier in the show, so this step was not recorded"],
    ],
  );
  assert.equal(asked, 0);
  assert.equal(note, `1 snapshots, 3 steps could not be shown. ${signInNote({ provider: null, page: "/login" })}`);
  assert.match(note, /Sign in from the recap page, and RECAPP records the show again, signed in$/);
});

test("with a sign-in kept for the project the same show is recorded signed in, and the note says so", { skip }, async () => {
  const recap = recapOf();
  recap.signIn = { provider: null, page: "/login" };
  const sessions = new SessionStore(join(dir, "kept"));
  await sessions.write(signInKey(recap) ?? "", { origin: "http://localhost:3001", savedAt: "2026-11-30T10:00:00.000Z", cookies: {}, local: {}, session: { token: "t-1" } });
  const note = await record(recap, sessions);
  assert.equal(recap.signIn, null);
  assert.deepEqual(recap.failures, []);
  assert.deepEqual(
    recap.snapshots.map((snapshot) => snapshot.url),
    Array.from({ length: 4 }, () => "http://localhost:3001/"),
  );
  assert.equal(note, "4 snapshots, recorded with the sign-in kept on 2026-11-30 10:00 UTC");
});

function withAccount(recap: Recap, steps: SignInStep[], folder: string): SignInRecipe {
  const recipe: SignInRecipe = {
    account: "a test owner",
    where: "the local database",
    prepare: `echo made > "${folder}/made.txt"; echo RECAPP_SID=good`,
    steps,
    check: "/",
    cleanup: `echo "removed $RECAPP_SID" > "${folder}/removed.txt"`,
  };
  if (recap.brief) recap.brief.run.signIn = recipe;
  return recipe;
}

const cookieStep = (name: string): SignInStep => ({ action: "cookie", find: "", role: "", query: name, value: "{{SID}}" });

test("with a test account in the brief, RECAPP prepares it, signs in, records the show signed in and removes the account", { skip }, async () => {
  const recap = recapOf();
  const folder = await mkdtemp(join(dir, "account-"));
  recap.session.cwd = folder;
  withAccount(recap, [cookieStep("sid")], folder);
  const sessions = new SessionStore(join(dir, "account"));
  const note = await record(recap, sessions);
  assert.equal(recap.signIn, null);
  assert.deepEqual(recap.failures, []);
  assert.equal(recap.snapshots.length, 4);
  assert.equal(note, "4 snapshots, recorded signed in as a test owner, in the local database. The test account was removed again");
  assert.equal(await readFile(join(folder, "made.txt"), "utf8"), "made\n");
  assert.equal(await readFile(join(folder, "removed.txt"), "utf8"), "removed good\n");
  assert.equal(await sessions.read(signInKey(recap) ?? ""), null, "the sign-in of the removed account is not kept");
  assert.equal(asked, 0);
});

test("a recording made while the live page holds the test account signs in with it as it is and leaves it to the live page", { skip }, async () => {
  const recap = recapOf();
  const folder = await mkdtemp(join(dir, "shared-"));
  recap.session.cwd = folder;
  const recipe = withAccount(recap, [cookieStep("sid")], folder);
  const live = await holdAccount(recipe, folder);
  await live.prepare(join(folder, "live.log"), `${origin}/`);
  await rm(join(folder, "made.txt"));
  const sessions = new SessionStore(join(dir, "shared"));
  const note = await record(recap, sessions);
  assert.deepEqual(recap.failures, []);
  assert.equal(note, "4 snapshots, recorded signed in as a test owner, in the local database. The test account was kept, because the live page or another recording still uses it");
  assert.equal(existsSync(join(folder, "made.txt")), false, "the account was not prepared again");
  assert.equal(existsSync(join(folder, "removed.txt")), false, "the account the live page uses was not removed");
  assert.deepEqual((await sessions.read(signInKey(recap) ?? ""))?.cookies, { sid: "good" });
  assert.equal(await live.release(join(folder, "live.log")), "removed");
  assert.equal(await readFile(join(folder, "removed.txt"), "utf8"), "removed good\n");
  assert.equal(await sessions.read(signInKey(recap) ?? ""), null);
});

test("sign-in steps that do not work go back to the copy once, and the fixed steps are kept in the brief", { skip }, async () => {
  const recap = recapOf();
  const folder = await mkdtemp(join(dir, "fixed-"));
  recap.session.cwd = folder;
  withAccount(recap, [cookieStep("session_id")], folder);
  const prompts: string[] = [];
  const fixing = {
    name: "test",
    ask: async (_session: unknown, text: string) => {
      prompts.push(text);
      return { data: { steps: [cookieStep("sid")] }, copyId: "copy-2", durationMs: 1 };
    },
  } as unknown as AgentAdapter;
  const note = await record(recap, new SessionStore(join(dir, "fixed")), fixing);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0] ?? "", /^RECAPP tried to sign the product in with the test account from the brief/);
  assert.match(prompts[0] ?? "", /still showed a sign-in page, at \/login/);
  assert.doesNotMatch(prompts[0] ?? "", /=good|"good"/, "the value prepare printed is not shown to the copy");
  assert.deepEqual(recap.brief?.run.signIn?.steps, [cookieStep("sid")]);
  assert.deepEqual(recap.failures, []);
  assert.equal(note, "4 snapshots, recorded signed in as a test owner, in the local database, with sign-in steps the copy fixed. The test account was removed again");
});

test("a sign-in that does not work is said, the show is recorded as far as it goes, and the account is still removed", { skip }, async () => {
  const recap = recapOf();
  const folder = await mkdtemp(join(dir, "broken-"));
  recap.session.cwd = folder;
  withAccount(recap, [cookieStep("session_id")], folder);
  const before = asked;
  const note = await record(recap, new SessionStore(join(dir, "broken")));
  assert.equal(asked, before + 1, "the copy was asked once to fix the steps");
  assert.deepEqual(recap.signIn, { provider: null, page: "/login" });
  assert.match(note, /^1 snapshots, 3 steps could not be shown\. The product asked for a sign-in on its page \/login, so the steps behind it were not recorded\. Sign in from the recap page, and RECAPP records the show again, signed in\. Signing in as a test owner, in the local database did not work, so the show was recorded without it: Opening \/ after signing in still showed a sign-in page, at \/login, so the sign-in did not work\. The test account was removed again$/);
  assert.equal(await readFile(join(folder, "removed.txt"), "utf8"), "removed good\n");
});

test("recording again starts the product, the snapshots and the narration over and leaves the rest as it was", () => {
  const recap = recapOf();
  startOver(recap, RECORDING_STAGES);
  assert.deepEqual(
    recap.stages.map((stage) => [stage.name, stage.status, stage.note]),
    [
      ["brief", "done", "old"],
      ["script", "done", "old"],
      ["visuals", "done", "old"],
      ["app", "pending", null],
      ["snapshots", "pending", null],
      ["narration", "pending", null],
    ],
  );
});
