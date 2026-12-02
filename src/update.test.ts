import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { withoutSessionVars } from "./env.js";
import { skillText } from "./install.js";
import { buildId, DIST_DIR, forgetSkillDir, type Health, isOlderBuild, knownSkillDirs, refreshSkill, refreshSkills, rememberSkillDir, ROOT_DIR } from "./update.js";

const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));
const OLD_SKILL = "---\nname: recapp\ndescription: old\n---\n\nRun `recapp start` in the project directory.\n";
const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function temporary(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-update-"));
  roots.push(root);
  return root;
}

async function writeSkill(dir: string, text: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "SKILL.md"), text);
}

test("the build id stays the same for the same build and changes when a built file changes, leaving tests out", async () => {
  const dist = await temporary();
  await mkdir(join(dist, "pipeline"), { recursive: true });
  await mkdir(join(dist, "e2e"), { recursive: true });
  await writeFile(join(dist, "cli.js"), "one");
  await writeFile(join(dist, "pipeline", "brief.js"), "two");
  const first = buildId(dist);
  assert.match(first ?? "", /^[0-9a-f]{16}$/);
  assert.equal(buildId(dist), first);

  await writeFile(join(dist, "cli.test.js"), "a test");
  await writeFile(join(dist, "e2e", "run.js"), "an end-to-end script");
  assert.equal(buildId(dist), first, "tests and end-to-end scripts do not count");

  await writeFile(join(dist, "pipeline", "brief.js"), "two, changed");
  assert.notEqual(buildId(dist), first);
});

test("there is no build id without a build", async () => {
  const empty = await temporary();
  assert.equal(buildId(empty), null);
  assert.equal(buildId(join(empty, "missing")), null);
});

test("only an older build of the same RECAPP folder is replaced", () => {
  const ours: Health = { name: "recapp", root: "/r", build: "aaa" };
  assert.equal(isOlderBuild(ours, "/r", "aaa"), false, "the same build");
  assert.equal(isOlderBuild(ours, "/r", "bbb"), true, "an older build");
  assert.equal(isOlderBuild({ ...ours, root: "/other" }, "/r", "bbb"), false, "another RECAPP folder");
  assert.equal(isOlderBuild({ name: "recapp", version: "0.0.1", pid: 1 }, "/r", "bbb"), true, "a process too old to say its build");
  assert.equal(isOlderBuild(ours, "/r", null), false, "this RECAPP is not built");
});

test("remembers and forgets the folders the skill was installed in", async () => {
  const home = await temporary();
  assert.deepEqual(await knownSkillDirs(home), []);
  await rememberSkillDir(home, "/b/skills/recapp");
  await rememberSkillDir(home, "/a/skills/recapp");
  await rememberSkillDir(home, "/a/skills/recapp");
  assert.deepEqual(await knownSkillDirs(home), ["/a/skills/recapp", "/b/skills/recapp"]);
  await forgetSkillDir(home, "/a/skills/recapp");
  assert.deepEqual(await knownSkillDirs(home), ["/b/skills/recapp"]);

  await writeFile(join(home, "skills.json"), "not json");
  assert.deepEqual(await knownSkillDirs(home), [], "a broken list is ignored");
  await writeFile(join(home, "skills.json"), '["/c", 3, ""]');
  assert.deepEqual(await knownSkillDirs(home), ["/c"]);
});

test("refreshing brings an old skill up to date and leaves other folders alone", async () => {
  const root = await temporary();
  const text = await skillText();
  const old = join(root, "old");
  const current = join(root, "current");
  const other = join(root, "other");
  const linked = join(root, "linked");
  await writeSkill(old, OLD_SKILL);
  await writeSkill(current, text);
  await writeSkill(other, "---\nname: something-else\n---\n");
  await symlink(old, linked);

  const results = await refreshSkills([old, current, other, linked, join(root, "missing"), old], text, join(root, "template"));
  assert.deepEqual(
    results.map(({ dir, result }) => [dir, result]),
    [
      [old, "updated"],
      [current, "unchanged"],
      [other, "skipped"],
      [linked, "skipped"],
      [join(root, "missing"), "missing"],
    ],
  );
  assert.equal(await readFile(join(old, "SKILL.md"), "utf8"), text);
  assert.equal(await readFile(join(other, "SKILL.md"), "utf8"), "---\nname: something-else\n---\n");
  assert.equal((await refreshSkill(old, text, join(root, "template"))).result, "unchanged");
});

interface FakeRecapp {
  server: Server;
  port: number;
  shutdowns: () => number;
}

async function fakeRecapp(health: Health, refuseStop = false): Promise<FakeRecapp> {
  let shutdowns = 0;
  const server = createServer((req, res) => {
    if (req.url === "/api/shutdown" && refuseStop) {
      res.writeHead(409, { "content-type": "application/json" });
      res.end('{"error":"busy"}');
      return;
    }
    if (req.url === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(health));
      return;
    }
    if (req.url === "/api/shutdown" && req.method === "POST") {
      shutdowns += 1;
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{}");
      server.close();
      server.closeAllConnections();
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { server, port: (server.address() as AddressInfo).port, shutdowns: () => shutdowns };
}

function afterBuild(env: Record<string, string>): Promise<{ code: number | null; out: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, [CLI, "update", "--after-build"], { env: { ...process.env, ...env } });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.on("close", (code) => done({ code, out }));
  });
}

async function setting(port: number): Promise<{ env: Record<string, string>; config: string; home: string }> {
  const root = await temporary();
  const home = join(root, "recapp-home");
  const config = join(root, "claude");
  const env = { RECAPP_HOME: home, CLAUDE_CONFIG_DIR: config, HOME: join(root, "home"), RECAPP_PORT: String(port) };
  return { env, config, home };
}

test("recapp update brings every installed skill up to date and stops the RECAPP process of the old build", async () => {
  const fake = await fakeRecapp({ name: "recapp", version: "0.0.1", pid: 4242, root: ROOT_DIR, build: "old-build", busy: false });
  const { env, config, home } = await setting(fake.port);
  const remembered = join(home, "..", "other-account", "skills", "recapp");
  const codex = join(home, "..", "project", ".agents", "skills", "recapp");
  await writeSkill(join(config, "skills", "recapp"), OLD_SKILL);
  await writeSkill(remembered, OLD_SKILL);
  await writeSkill(codex, OLD_SKILL);
  await rememberSkillDir(home, remembered);
  await rememberSkillDir(home, codex);
  await rememberSkillDir(home, join(home, "..", "gone", "skills", "recapp"));

  const { code, out } = await afterBuild(env);
  assert.equal(code, 0, out);
  const text = await skillText();
  assert.equal(await readFile(join(config, "skills", "recapp", "SKILL.md"), "utf8"), text);
  assert.equal(await readFile(join(remembered, "SKILL.md"), "utf8"), text);
  assert.equal(await readFile(join(codex, "SKILL.md"), "utf8"), await skillText("codex"));
  assert.match(out, /Updated the \/recapp skill in .*claude\/skills\/recapp/);
  assert.match(out, /Updated the \/recapp skill in .*other-account\/skills\/recapp/);
  assert.match(out, /Stopped the RECAPP process that ran the old version/);
  assert.equal(fake.shutdowns(), 1);
  assert.deepEqual((await knownSkillDirs(home)).sort(), [join(config, "skills", "recapp"), remembered, codex].sort(), "a folder without the skill is forgotten");
});

test("recapp update leaves a busy RECAPP process running", async () => {
  const fake = await fakeRecapp({ name: "recapp", pid: 4243, root: ROOT_DIR, build: "old-build", busy: true });
  const { env } = await setting(fake.port);
  const { code, out } = await afterBuild(env);
  fake.server.close();
  assert.equal(code, 0, out);
  assert.equal(fake.shutdowns(), 0);
  assert.match(out, /keeps running the old version/);
  assert.match(out, /not installed in any folder RECAPP knows of/);
});

test("recapp update leaves the RECAPP process of another folder alone", async () => {
  const fake = await fakeRecapp({ name: "recapp", pid: 4244, root: "/somewhere/else", build: "old-build", busy: false });
  const { env } = await setting(fake.port);
  const { code, out } = await afterBuild(env);
  fake.server.close();
  assert.equal(code, 0, out);
  assert.equal(fake.shutdowns(), 0);
  assert.match(out, /another RECAPP folder, \/somewhere\/else, so it was left alone/);
});

function runStart(env: Record<string, string>, project: string): Promise<{ code: number | null; out: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, [CLI, "start", "--session", "thread-1", "--cwd", project], { env: { ...withoutSessionVars(process.env), ...env }, cwd: project });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.on("close", (code) => done({ code, out }));
  });
}

function answerStart(req: IncomingMessage, res: ServerResponse, health: Health): void {
  res.writeHead(req.url === "/api/recaps" ? 201 : 200, { "content-type": "application/json" });
  res.end(JSON.stringify(req.url === "/api/recaps" ? { id: "abcd1234", url: "http://127.0.0.1/r/abcd1234" } : health));
}

/** The new RECAPP process start spawns finds the port taken by the stand-in and exits; waiting for that leaves no process behind. */
async function portRefused(log: string): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if ((await readFile(log, "utf8").catch(() => "")).includes("EADDRINUSE")) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.fail(`The RECAPP process that start spawned did not stop; see ${log}`);
}

test("recapp start updates the thread's old skill and restarts a RECAPP process of an older build", async (t) => {
  const root = await temporary();
  const project = join(root, "project");
  await mkdir(project, { recursive: true });
  let shutdowns = 0;
  let observedStop = false;
  const current: Health = { name: "recapp", pid: 2, root: ROOT_DIR, build: buildId(), busy: false };
  const old = createServer((req, res) => {
    if (req.url === "/api/shutdown") {
      shutdowns += 1;
      res.end("{}");
      return;
    }
    if (shutdowns > 0) {
      if (!observedStop && req.url === "/api/health") {
        observedStop = true;
        res.writeHead(503);
        res.end();
        return;
      }
      answerStart(req, res, current);
      return;
    }
    answerStart(req, res, { name: "recapp", pid: 1, root: ROOT_DIR, build: "old-build", busy: false });
  });
  t.after(() => {
    old.closeAllConnections();
    old.close();
  });
  await new Promise<void>((done) => old.listen(0, "127.0.0.1", done));
  const port = (old.address() as AddressInfo).port;
  const config = join(root, "claude");
  await writeSkill(join(config, "skills", "recapp"), OLD_SKILL);
  const home = join(root, "recapp-home");

  const { code, out } = await runStart({ RECAPP_HOME: home, CLAUDE_CONFIG_DIR: config, HOME: join(root, "home"), RECAPP_PORT: String(port) }, project);
  await portRefused(join(home, "daemon.log"));
  assert.equal(code, 0, out);
  assert.equal(shutdowns, 1);
  assert.match(out, /process was restarted with the new build/);
  assert.match(out, /was older than this RECAPP and is updated now/);
  assert.match(out, /Open: http:\/\/127\.0\.0\.1\/r\/abcd1234/);
  assert.equal(await readFile(join(config, "skills", "recapp", "SKILL.md"), "utf8"), await skillText());
  assert.deepEqual(await knownSkillDirs(home), [join(config, "skills", "recapp")]);
});

test("recapp start keeps a busy RECAPP process of an older build and says so", async () => {
  const root = await temporary();
  const project = join(root, "project");
  await mkdir(project, { recursive: true });
  const fake = await fakeRecapp({ name: "recapp", pid: 3, root: ROOT_DIR, build: "old-build", busy: true });
  fake.server.removeAllListeners("request");
  fake.server.on("request", (req: IncomingMessage, res: ServerResponse) => answerStart(req, res, { name: "recapp", pid: 3, root: ROOT_DIR, build: "old-build", busy: true }));
  const { code, out } = await runStart({ RECAPP_HOME: join(root, "home-r"), CLAUDE_CONFIG_DIR: join(root, "claude"), HOME: join(root, "home"), RECAPP_PORT: String(fake.port) }, project);
  fake.server.close();
  assert.equal(code, 0, out);
  assert.match(out, /older build, and it is busy/);
  assert.doesNotMatch(out, /skill .* is updated now/, "no skill was installed, so none is updated");
});

test("recapp update keeps a RECAPP process that became busy before the stop request reached it", async () => {
  const fake = await fakeRecapp({ name: "recapp", pid: 4245, root: ROOT_DIR, build: "old-build", busy: false }, true);
  const { env } = await setting(fake.port);
  const { code, out } = await afterBuild(env);
  fake.server.close();
  assert.equal(code, 0, out);
  assert.equal(fake.shutdowns(), 0);
  assert.match(out, /keeps running the old version/);
});

test("recapp update says how to fix a branch that follows no remote branch, before it changes anything", async () => {
  const clone = join(await temporary(), "recapp");
  await cp(DIST_DIR, join(clone, "dist"), { recursive: true });
  await cp(join(ROOT_DIR, "package.json"), join(clone, "package.json"));
  await symlink(join(ROOT_DIR, "node_modules"), join(clone, "node_modules"));
  spawnSync("git", ["init", "-q", "-b", "local-only"], { cwd: clone });
  const result = spawnSync(process.execPath, [join(clone, "dist", "cli.js"), "update"], { encoding: "utf8", env: withoutSessionVars(process.env) });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /The branch local-only in .*recapp follows no branch of a remote/);
  assert.match(result.stderr, /branch --set-upstream-to=origin\/main local-only/);
  assert.doesNotMatch(result.stdout, /\$ git pull/, "nothing ran before the check");
});
