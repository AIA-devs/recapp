#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, openSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { adapterFor, agentNames, detectSession, namedSession } from "./agents/index.js";
import type { SessionRef } from "./agents/types.js";
import { daemonPort, figureRequestsDir, recappHome, VERSION } from "./config.js";
import { focusScope, scopeLabel } from "./pr.js";
import { resetAllowed, withoutSessionVars } from "./env.js";
import { RECAP_LENGTHS, recapLength, scopeLinks, type RecapView } from "./recap.js";
import { buildId, DIST_DIR, forgetSkillDir, type Health, isOlderBuild, knownSkillDirs, type Refresh, refreshSkills, rememberSkillDir, ROOT_DIR, UPDATE_STEPS } from "./update.js";

const USAGE = `RECAPP ${VERSION}

Usage:
  recapp start [--focus <text>] [--length short|full] [--session <id>] [--agent <name>] [--cwd <dir>] [--model <model>] [--language <language>] [--reset]
      Prepare a recap of an agent thread. Run it from inside the thread, or pass --session.
      The show is as long as the work needs: a one-line change takes well under a minute. --length short keeps any recap to
      about a minute, --length full goes through every request, decision and check.
      --focus is the person's instruction for the recap, word for word: what to cover and how to tell it. It may hold GitHub pull
      request or GitLab merge request links (up to 5): the recap covers what they change, and the copy reads them with RECAPP's
      read-only tools (GH_TOKEN, GITHUB_TOKEN or gh auth login for GitHub; GITLAB_TOKEN or ~/.gitlab-token for GitLab, sent only to
      the hosts of the project's remotes, of ~/.recapp/gitlab-hosts and of RECAPP_GITLAB_HOSTS). Every link
      is checked first, and a link RECAPP cannot read fails the recap. "run <link>" merges that one into a fresh copy of its
      target branch (or takes its merge commit once merged): the copy reads that code and the product starts from it.
      --reset lets RECAPP run the project's own data reset command before it shows the product.
  recapp install [--agent claude-code|codex] [--project] [--cwd <dir>]
      Install the skill for Claude Code (default) or Codex. --project installs it for the current project only.
  recapp uninstall [--agent claude-code|codex] [--project] [--cwd <dir>]
      Remove the skill that recapp install put there.
  recapp update
      Update this RECAPP: git pull, npm install and npm run build in its folder, then update every RECAPP skill it
      installed and restart the RECAPP process, unless it is busy preparing a recap.
  recapp status
      List recaps and where they stand.
  recapp narrate <recap id>
      Add or redo the spoken narration of a recap that is ready, and rebuild its timeline.
  recapp figures [--export <dir>]
      List the figures the model asked the library for, most requested first. With --export, copy them (md, json and index.json) into <dir>.
  recapp serve
      Run the RECAPP process in the foreground.
  recapp stop
      Stop the RECAPP process.

Environment:
  RECAPP_PORT (default 4821), RECAPP_HOST (default 127.0.0.1), RECAPP_HOME (default ~/.recapp),
  RECAPP_FIGURE_REQUESTS_DIR (default $RECAPP_HOME/figure-requests), RECAPP_GITLAB_HOSTS (GitLab hosts trusted with the token), RECAPP_ALLOW_RESET=1 (the same as --reset), RECAPP_VOICE (off or fake), ELEVENLABS_API_KEY`;

function localUrl(path: string): string {
  return `http://127.0.0.1:${daemonPort()}${path}`;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const STOP_WAIT_MS = 20_000;

async function health(): Promise<Health | null> {
  try {
    const response = await fetch(localUrl("/api/health"), { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    const body = (await response.json()) as Health;
    return body.name === "recapp" ? body : null;
  } catch {
    return null;
  }
}

async function healthy(): Promise<boolean> {
  return (await health()) !== null;
}

/** Whether the RECAPP process is preparing a recap or applying changes. An older process that does not say is asked for its recaps. */
async function busy(found: Health): Promise<boolean> {
  if (typeof found.busy === "boolean") return found.busy;
  try {
    const response = await fetch(localUrl("/api/recaps"), { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return true;
    const recaps = (await response.json()) as { status?: string }[];
    return !Array.isArray(recaps) || recaps.some((recap) => recap.status === "preparing");
  } catch {
    return true;
  }
}

type Stopping = "stopped" | "busy" | "stuck";

/** Asks the RECAPP process to stop unless it is busy, which it checks itself, and waits until it is gone. */
async function stopIfIdle(): Promise<Stopping> {
  const asked = await fetch(localUrl("/api/shutdown"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ifIdle: true }) }).catch(() => null);
  if (asked?.status === 409) return "busy";
  return (await waitUntilStopped()) ? "stopped" : "stuck";
}

async function waitUntilStopped(): Promise<boolean> {
  const deadline = Date.now() + STOP_WAIT_MS;
  while (Date.now() < deadline) {
    if (!(await healthy())) return true;
    await new Promise((done) => setTimeout(done, 200));
  }
  return false;
}

type Replacement = "current" | "busy" | "stuck" | "stopped";

/** Stops a RECAPP process that runs an older build of this folder, unless it is busy: stopping it would lose that work. */
async function replaceOlder(found: Health): Promise<Replacement> {
  if (!isOlderBuild(found, ROOT_DIR, buildId())) return "current";
  if (await busy(found)) return "busy";
  return stopIfIdle();
}

async function ensureProcess(): Promise<void> {
  const found = await health();
  if (found) {
    const replaced = await replaceOlder(found);
    if (replaced === "busy") console.error("RECAPP runs an older build, and it is busy preparing a recap or applying changes, so it keeps running until that is done.");
    if (replaced === "stuck") console.error(`The RECAPP process that runs an older build (process ${found.pid ?? "unknown"}) did not stop, so it keeps running. recapp stop stops it.`);
    if (replaced === "stopped") console.log("RECAPP was updated since its process started, so the process was restarted with the new build.");
    if (replaced !== "stopped") return;
  }
  const home = recappHome();
  mkdirSync(home, { recursive: true });
  const logPath = join(home, "daemon.log");
  const log = openSync(logPath, "a");
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve"], {
    cwd: home,
    detached: true,
    stdio: ["ignore", log, log],
    env: withoutSessionVars(process.env),
  });
  child.unref();
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (await healthy()) return;
    await new Promise((done) => setTimeout(done, 200));
  }
  fail(`RECAPP did not start. See ${logPath}`);
}

async function start(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      focus: { type: "string" },
      session: { type: "string" },
      agent: { type: "string" },
      cwd: { type: "string" },
      model: { type: "string" },
      language: { type: "string" },
      length: { type: "string" },
      reset: { type: "boolean", default: false },
    },
  });
  const length = values.length === undefined ? null : recapLength(values.length);
  if (values.length !== undefined && !length) fail(`--length takes ${RECAP_LENGTHS.join(" or ")}, not "${values.length}"`);
  const cwd = resolve(values.cwd ?? process.cwd());
  if (values.agent !== undefined && !adapterFor(values.agent)) fail(`Unknown agent. Supported: ${agentNames().join(", ")}`);
  const detected = detectSession(process.env, cwd, values.agent);
  const session: SessionRef | null = values.session ? namedSession(values.session, values.agent, detected, cwd) : detected;
  if (!session) {
    fail(
      `RECAPP could not tell which thread to recap. Run it from inside an agent thread, or pass --session <id>.\nSupported agents: ${agentNames().join(", ")}`,
    );
  }
  let scope: ReturnType<typeof focusScope> = null;
  try {
    scope = focusScope(values.focus ?? "");
  } catch (error) {
    fail(errorText(error));
  }
  await refreshThreadSkill(session, cwd);
  await ensureProcess();
  const response = await fetch(localUrl("/api/recaps"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session, scope, model: values.model ?? process.env.RECAPP_MODEL ?? null, language: values.language ?? null, length, reset: resetAllowed(values.reset, process.env) }),
  });
  const body = (await response.json()) as { id?: string; url?: string; error?: string };
  if (!response.ok || !body.url) fail(`RECAPP could not start the recap: ${body.error ?? response.statusText}`);
  const checked = scopeLinks(scope).length > 0 && body.id ? await linksChecked(body.id) : null;
  if (checked?.status === "failed") fail(`${checked.error ?? "RECAPP could not read the links."}\nNothing was built. The recap's page says the same: ${body.url}`);
  const label = scopeLabel(checked?.scope ?? scope);
  const language = values.language?.trim() ? ` in ${values.language.trim()}` : "";
  const kind = `${length ? `a ${length} recap` : "a recap"}${language}`;
  console.log(`RECAPP is preparing ${kind} of ${label ? `this thread, narrowed to ${label}` : "this thread"}.\nOpen: ${body.url}\nIt starts once this thread finishes its current turn.`);
}

const LINKS_WAIT_MS = 3 * 60 * 1000;

/** Waits for the RECAPP process to read the links and merge the one after run, so a link it cannot read is said here too. */
async function linksChecked(id: string): Promise<{ status: string; error: string | null; scope: RecapView["scope"] } | null> {
  const deadline = Date.now() + LINKS_WAIT_MS;
  while (Date.now() < deadline) {
    const response = await fetch(localUrl(`/api/recaps/${id}`), { signal: AbortSignal.timeout(3000) }).catch(() => null);
    const recap = response?.ok ? ((await response.json().catch(() => null)) as RecapView | null) : null;
    const stage = recap?.stages.find((state) => state.name === "links");
    if (!recap || !stage) return null;
    if (stage.status === "done" || stage.status === "failed") return { status: stage.status, error: stage.error, scope: recap.scope };
    await new Promise((done) => setTimeout(done, 300));
  }
  console.error("RECAPP is still reading the links. The page says how it goes.");
  return null;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Remembers the folders that hold RECAPP's skill, so recapp update finds them, and forgets the ones that no longer do. */
async function noteSkillDirs(results: readonly Refresh[], known: readonly string[]): Promise<void> {
  const home = recappHome();
  for (const { dir, result } of results) {
    if (result === "updated" || result === "unchanged") await rememberSkillDir(home, dir);
    if (result === "missing" && known.includes(dir)) await forgetSkillDir(home, dir);
  }
}

/** Refreshes installed skills for the agent running this recap. The next thread loads the new version. */
async function refreshThreadSkill(session: SessionRef, cwd: string): Promise<void> {
  const agent = session.agent === "codex" ? "codex" : "claude-code";
  const invocation = agent === "codex" ? "$recapp" : "/recapp";
  try {
    const { skillDir, skillText } = await import("./install.js");
    const { configDir } = await import("./agents/claude-code.js");
    const project = session.cwd ?? cwd;
    const userConfig = agent === "claude-code" ? configDir(session) : "";
    const dirs = [skillDir("user", userConfig, project, agent), skillDir("project", "", project, agent)];
    const results = await refreshSkills(dirs, await skillText(agent));
    await noteSkillDirs(results, []);
    const updated = results.filter((refresh) => refresh.result === "updated").map((refresh) => refresh.dir);
    if (updated.length > 0) {
      console.log(`The ${invocation} skill in ${updated.join(" and ")} was older than this RECAPP and is updated now. Open a new thread to load it.`);
    }
  } catch (error) {
    console.error(`Could not check whether the ${invocation} skill is up to date: ${errorText(error)}`);
  }
}

async function skill(args: string[], remove: boolean): Promise<void> {
  const { values } = parseArgs({
    args,
    options: { agent: { type: "string", default: "claude-code" }, project: { type: "boolean", default: false }, cwd: { type: "string" } },
  });
  const agent = values.agent;
  if (agent !== "claude-code" && agent !== "codex") fail(`Unknown agent. Supported: ${agentNames().join(", ")}`);
  const { installSkill, Refused, skillDir, skillText, uninstallSkill } = await import("./install.js");
  const { configDir } = await import("./agents/claude-code.js");
  const dir = skillDir(values.project ? "project" : "user", configDir(), resolve(values.cwd ?? process.cwd()), agent);
  const invocation = agent === "codex" ? "$recapp" : "/recapp";
  const label = agent === "codex" ? "Codex" : "Claude Code";
  try {
    if (remove) {
      const result = await uninstallSkill(dir);
      await forgetSkillDir(recappHome(), dir);
      if (result === "missing") console.log(`The RECAPP skill is not installed in ${dir}. Nothing to remove.`);
      else if (result === "kept-folder") console.log(`Removed the RECAPP skill from ${dir}. The folder holds other files, so it was kept.`);
      else console.log(`Removed the RECAPP skill from ${dir}.`);
      return;
    }
    const result = await installSkill(dir, await skillText(agent));
    await rememberSkillDir(recappHome(), dir);
    const done = { installed: "Installed", updated: "Updated", unchanged: "Already installed:" }[result];
    console.log(`${done} the RECAPP skill in ${dir}.
Type ${invocation} in a ${label} thread${values.project ? " of this project" : ""} to recap it. A thread that was already open may need a restart to see the skill.`);
    await setupHints();
  } catch (error) {
    if (error instanceof Refused) fail(error.message);
    throw error;
  }
}

function onPath(command: string): boolean {
  return (process.env.PATH ?? "").split(delimiter).some((dir) => {
    if (!dir) return false;
    try {
      accessSync(join(dir, command), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

async function browserProblem(): Promise<string | null> {
  try {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true, timeout: 30_000 });
    await browser.close();
    return null;
  } catch (error) {
    return (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "unknown error";
  }
}

function playwrightCli(): string | null {
  try {
    return join(dirname(createRequire(import.meta.url).resolve("playwright/package.json")), "cli.js");
  } catch {
    return null;
  }
}

function downloadBrowser(cli: string): boolean {
  if (process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD) return false;
  console.log("\nDownloading Chromium for Playwright, the browser RECAPP records the show in. This happens once.");
  return spawnSync(process.execPath, [cli, "install", "chromium"], { stdio: "inherit" }).status === 0;
}

async function setupHints(): Promise<void> {
  const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
  if (!onPath("recapp")) {
    const command = existsSync(join(root, ".git"))
      ? `run npm link in ${root}. If the command is still not found after that, add npm's folder for commands to your PATH:
  echo 'export PATH="$(npm prefix -g)/bin:$PATH"' >> ~/.bashrc
then open a new shell.`
      : "install it with npm install -g recapp.";
    console.log(`
The recapp command is not on your PATH. The RECAPP skill can run this copy directly.
For recapp status, recapp stop and the rest, ${command}`);
  }
  const cli = playwrightCli();
  let problem = await browserProblem();
  if (problem && cli && downloadBrowser(cli)) problem = await browserProblem();
  if (problem) {
    const fix = cli ? `${process.execPath} ${cli} install --with-deps chromium` : "npx playwright install --with-deps chromium";
    console.log(`
Chromium for Playwright does not start, so RECAPP cannot record the show (${problem}).
Run this to install it with the system libraries it needs (on Linux it asks for sudo):
  ${fix}`);
  }
}

function isCodexSkillDir(dir: string): boolean {
  return basename(dirname(dirname(dir))) === ".agents";
}

function skillLine({ dir, result, reason }: Refresh): string | null {
  const invocation = isCodexSkillDir(dir) ? "$recapp" : "/recapp";
  if (result === "updated") return `Updated the ${invocation} skill in ${dir}.`;
  if (result === "unchanged") return `The ${invocation} skill in ${dir} was already up to date.`;
  if (result === "skipped") return `Left ${dir} alone: ${reason ?? "it is not RECAPP's skill"}.`;
  return null;
}

async function updateSkills(): Promise<void> {
  const { SKILL_NAME, skillDir, skillText } = await import("./install.js");
  const { configDir } = await import("./agents/claude-code.js");
  const known = await knownSkillDirs(recappHome());
  const dirs = [...known, skillDir("user", configDir(), ROOT_DIR), join(homedir(), ".claude", "skills", SKILL_NAME), skillDir("user", "", ROOT_DIR, "codex")];
  const codexDirs = dirs.filter(isCodexSkillDir);
  const claudeDirs = dirs.filter((dir) => !isCodexSkillDir(dir));
  const results = [
    ...await refreshSkills(claudeDirs, await skillText()),
    ...await refreshSkills(codexDirs, await skillText("codex")),
  ];
  await noteSkillDirs(results, known);
  for (const line of results.map(skillLine)) if (line) console.log(line);
  if (!results.some((refresh) => refresh.result === "updated" || refresh.result === "unchanged")) {
    console.log("The RECAPP skill is not installed in any folder RECAPP knows of. Use recapp install for Claude Code or recapp install --agent codex for Codex.");
  }
}

async function updateProcess(): Promise<void> {
  const found = await health();
  if (!found) {
    console.log("RECAPP was not running. The next /recapp starts the new version.");
    return;
  }
  if (found.root !== undefined && found.root !== ROOT_DIR) {
    console.log(`The running RECAPP process is of another RECAPP folder, ${found.root}, so it was left alone.`);
    return;
  }
  const replaced = await replaceOlder(found);
  if (replaced === "current") console.log("The running RECAPP process already runs this build.");
  if (replaced === "stopped") console.log("Stopped the RECAPP process that ran the old version. The next /recapp starts the new one.");
  if (replaced === "busy") console.log("RECAPP is preparing a recap or applying changes, so it keeps running the old version. The first /recapp after it is done restarts it with the new one.");
  if (replaced === "stuck") console.log(`The RECAPP process that runs the old version (process ${found.pid ?? "unknown"}) did not stop. recapp stop stops it.`);
}

/** The part of recapp update that runs in the new build, after it was pulled and built. */
async function afterUpdate(): Promise<void> {
  await updateSkills();
  await updateProcess();
  console.log("RECAPP is up to date. Open a new thread to load the updated skill.");
  await setupHints();
}

async function update(args: string[]): Promise<void> {
  const { values } = parseArgs({ args, options: { "after-build": { type: "boolean", default: false } } });
  if (values["after-build"]) return afterUpdate();
  if (!existsSync(join(ROOT_DIR, ".git"))) {
    fail(`${ROOT_DIR} is not a git clone, so recapp update cannot update it. RECAPP from npm updates with:\n  npx recapp@latest install\nor, for the recapp command, npm install -g recapp@latest and then recapp install.`);
  }
  const tracked = spawnSync("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], { cwd: ROOT_DIR, encoding: "utf8" });
  if (tracked.status !== 0) {
    const branch = spawnSync("git", ["branch", "--show-current"], { cwd: ROOT_DIR, encoding: "utf8" }).stdout.trim() || "HEAD";
    fail(
      `The branch ${branch} in ${ROOT_DIR} follows no branch of a remote, so git pull does not know where to update from. Set it once, for example:\n  git -C ${ROOT_DIR} branch --set-upstream-to=origin/main ${branch}\nthen run recapp update again.`,
    );
  }
  for (const [command, commandArgs] of UPDATE_STEPS) {
    const shown = [command, ...commandArgs].join(" ");
    console.log(`\n$ ${shown}`);
    const result = spawnSync(command, commandArgs, { cwd: ROOT_DIR, stdio: "inherit", shell: process.platform === "win32" });
    if (result.error || result.status !== 0) {
      fail(`"${shown}" failed in ${ROOT_DIR}${result.error ? `: ${result.error.message}` : ""}. Fix that, then run recapp update again.`);
    }
  }
  const finish = spawnSync(process.execPath, [join(DIST_DIR, "cli.js"), "update", "--after-build"], { stdio: "inherit" });
  process.exit(finish.status ?? 1);
}

async function status(): Promise<void> {
  if (!(await healthy())) fail("RECAPP is not running.");
  const response = await fetch(localUrl("/api/recaps"));
  const recaps = (await response.json()) as { id: string; status: string; title: string | null; cwd: string }[];
  if (recaps.length === 0) console.log("No recaps yet.");
  for (const recap of recaps) console.log(`${recap.id}  ${recap.status.padEnd(9)}  ${recap.title ?? "(preparing)"}  ${recap.cwd}`);
}

async function narrate(args: string[]): Promise<void> {
  const id = args[0];
  if (!id || !/^[a-f0-9]{8}$/.test(id)) fail("Name the recap to narrate: recapp narrate <recap id>. recapp status lists them.");
  await ensureProcess();
  const response = await fetch(localUrl(`/api/recaps/${id}/narration`), { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  const body = (await response.json()) as { note?: string; duration?: number; error?: string };
  if (!response.ok) fail(`RECAPP could not narrate the recap: ${body.error ?? response.statusText}`);
  console.log(`${body.note ?? "Narrated"}.\nThe show now lasts ${Math.round((body.duration ?? 0) / 1000)} s.`);
}

async function figures(args: string[]): Promise<void> {
  const { values } = parseArgs({ args, options: { export: { type: "string" } } });
  const { figureLines, readIndex } = await import("./figures/figure-index.js");
  const { exportFigures } = await import("./figures/store.js");
  const dir = figureRequestsDir();
  if (values.export !== undefined) {
    const target = resolve(values.export);
    const copied = await exportFigures(dir, target);
    if (copied.length === 0) fail(`There are no figure requests in ${dir} to export.`);
    console.log(`Copied ${copied.length} files from ${dir} to ${target}.`);
    return;
  }
  const lines = figureLines(await readIndex(dir));
  console.log(lines.length === 0 ? `No figure requests yet in ${dir}.` : lines.join("\n"));
}

async function stop(): Promise<void> {
  if (!(await healthy())) {
    console.log("RECAPP is not running.");
    return;
  }
  await fetch(localUrl("/api/shutdown"), { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  console.log("RECAPP stopped.");
}

const [command, ...rest] = process.argv.slice(2);

const commands: Record<string, () => Promise<void>> = {
  start: () => start(rest),
  install: () => skill(rest, false),
  uninstall: () => skill(rest, true),
  update: () => update(rest),
  status,
  narrate: () => narrate(rest),
  figures: () => figures(rest),
  serve: () => import("./daemon.js").then((module) => module.serve()),
  stop,
  mcp: () => import("./ask/mcp.js").then((module) => module.serveMcp()),
  "pr-tools": () => import("./forge/mcp.js").then((module) => module.serveForgeTools()),
};

const action = command === undefined ? undefined : commands[command];
if (!action) {
  console.log(USAGE);
  process.exit(command === undefined || command === "help" || command === "--help" ? 0 : 1);
}
action().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
