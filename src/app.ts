import { execFileSync, spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { appendFile, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { withoutSessionVars } from "./env.js";

const READY_TIMEOUT_MS = 90_000;
const POLL_MS = 500;
const STOP_GRACE_MS = 3000;
const GONE_POLL_MS = 500;
const RESET_TIMEOUT_MS = 60_000;
const RESET_OUTPUT_LIMIT = 8000;
const CLOSE_WAIT_MS = 300;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);
const VARIABLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const LEADING_ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=('[^']*'|"[^"$`\\]*"|[^\s'"$`\\;&|()<>{}]*)(\s+|$)/;

export interface RunningApp {
  url: string;
  pid: number;
  ownerChecked: boolean;
  exited: Promise<void>;
  stop(): Promise<void>;
}

export interface LaunchPlan {
  command: string;
  url: string;
  portEnv: string;
  port: number | null;
  env: Record<string, string>;
}

export interface RunSpec {
  start: string;
  url: string;
  portEnv: string;
}

export interface LeftProduct {
  pid: number;
  command: string;
}

export interface Leftovers {
  stopped: LeftProduct[];
  skipped: string | null;
}

export type ProcessSource = "proc" | "ps";

interface Tracked {
  leaderExited: boolean;
  startTime: string | null;
}

const groups = new Map<number, Tracked>();

export function withPort(url: string, port: number): string {
  const address = new URL(url);
  address.port = String(port);
  const text = address.toString();
  return address.pathname === "/" && !url.endsWith("/") ? text.replace(/\/$/, "") : text;
}

export function setPortVariable(command: string, name: string, value: string): string {
  let rest = command.trimStart();
  let prefix = "";
  for (let match = LEADING_ASSIGNMENT.exec(rest); match; match = LEADING_ASSIGNMENT.exec(rest)) {
    const [whole, key, , space] = match;
    prefix += key === name ? `${name}=${value}${space ?? ""}` : whole;
    rest = rest.slice(whole.length);
  }
  if (new RegExp(`(^|[^A-Za-z0-9_])${name}=`).test(rest)) {
    throw new Error(
      `The start command sets ${name} itself in a way RECAPP cannot replace: ${command}. RECAPP sets ${name} in the environment, so the command should not set it.`,
    );
  }
  return prefix + rest;
}

export function planLaunch(run: RunSpec, freePort: number | null): LaunchPlan {
  const command = run.start.trim();
  if (command === "") throw new Error("The recap has no command to start the product");
  if (!URL.canParse(run.url)) throw new Error(`The recap gives "${run.url}" as the product's address, which is not an address`);
  const address = new URL(run.url);
  if (address.protocol === "https:") throw new Error(`RECAPP cannot record a product served over https yet: ${run.url}`);
  if (address.protocol !== "http:") throw new Error(`The product's address ${run.url} is not a web address`);
  if (!LOOPBACK_HOSTS.has(address.hostname)) throw new Error(`The product's address ${run.url} is not on this machine`);
  const portEnv = run.portEnv.trim();
  if (portEnv === "") return { command, url: run.url, portEnv, port: null, env: {} };
  if (!VARIABLE_NAME.test(portEnv)) throw new Error(`"${portEnv}" is not a valid name for the variable that sets the port`);
  if (freePort === null) throw new Error("RECAPP could not find a free port for the product");
  return {
    command: setPortVariable(command, portEnv, String(freePort)),
    url: withPort(run.url, freePort),
    portEnv,
    port: freePort,
    env: { [portEnv]: String(freePort) },
  };
}

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "0.0.0.0", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => (port > 0 ? resolve(port) : reject(new Error("No free port was given"))));
    });
  });
}

function portOf(url: string): number {
  const address = new URL(url);
  return address.port ? Number(address.port) : address.protocol === "https:" ? 443 : 80;
}

function listeningInodes(port: number): Set<string> | null {
  const inodes = new Set<string>();
  let readable = false;
  for (const table of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    let text: string;
    try {
      text = readFileSync(table, "utf8");
      readable = true;
    } catch {
      continue;
    }
    for (const line of text.split("\n").slice(1)) {
      const fields = line.trim().split(/\s+/);
      const local = fields[1];
      if (!local || fields[3] !== "0A") continue;
      if (parseInt(local.slice(local.lastIndexOf(":") + 1), 16) === port && fields[9]) inodes.add(fields[9]);
    }
  }
  return readable ? inodes : null;
}

function statFields(pid: number): string[] | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  } catch {
    return null;
  }
}

function ask(tool: string, args: string[]): string | null {
  try {
    return execFileSync(tool, args, { encoding: "utf8", timeout: 3000, stdio: ["ignore", "pipe", "ignore"] });
  } catch (error) {
    const failed = error as NodeJS.ErrnoException & { status?: number | null };
    return failed.code === undefined && typeof failed.status === "number" ? "" : null;
  }
}

let source: ProcessSource | null | undefined;

export function processSource(): ProcessSource | null {
  if (source !== undefined) return source;
  if (statFields(process.pid) !== null) source = "proc";
  else source = ask("ps", ["-o", "pid=", "-p", String(process.pid)])?.trim() === String(process.pid) ? "ps" : null;
  return source;
}

export function startTimeOf(pid: number, how: ProcessSource | null = processSource()): string | null {
  if (how === "proc") {
    const fields = statFields(pid);
    if (!fields || fields[0] === "Z" || fields[0] === "X") return null;
    return fields[19] ?? null;
  }
  if (how === "ps") {
    const [state, ...started] = (ask("ps", ["-o", "stat=,lstart=", "-p", String(pid)]) ?? "").trim().split(/\s+/);
    if (!state || state.startsWith("Z") || started.length === 0) return null;
    return started.join(" ");
  }
  return null;
}

export function groupOf(pid: number, how: ProcessSource | null = processSource()): number | null {
  const text = how === "proc" ? statFields(pid)?.[2] : how === "ps" ? ask("ps", ["-o", "pgid=", "-p", String(pid)])?.trim() : undefined;
  const group = text === undefined || text === "" ? NaN : Number(text);
  return Number.isInteger(group) ? group : null;
}

function processIds(): number[] | null {
  try {
    return readdirSync("/proc")
      .map(Number)
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  } catch {
    return null;
  }
}

function commandOf(pid: number): string {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim();
  } catch {
    return (ask("ps", ["-o", "command=", "-p", String(pid)]) ?? "").trim();
  }
}

function listenersWithoutProc(group: number, port: number): boolean | null {
  const found = ask("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fp"]);
  if (found === null) return null;
  const pids = found
    .split("\n")
    .filter((line) => line.startsWith("p"))
    .map((line) => Number(line.slice(1)));
  return pids.some((pid) => groupOf(pid, "ps") === group);
}

export function groupListensOn(group: number, port: number, how: ProcessSource | null = processSource()): boolean | null {
  if (how === "ps") return listenersWithoutProc(group, port);
  const inodes = listeningInodes(port);
  if (inodes === null) return null;
  const pids = processIds();
  if (pids === null) return null;
  for (const pid of pids) {
    if (groupOf(pid) !== group) continue;
    let fds: string[];
    try {
      fds = readdirSync(`/proc/${pid}/fd`);
    } catch {
      continue;
    }
    for (const fd of fds) {
      try {
        const target = readlinkSync(`/proc/${pid}/fd/${fd}`);
        if (target.startsWith("socket:[") && inodes.has(target.slice(8, -1))) return true;
      } catch {}
    }
  }
  return false;
}

function groupAlive(group: number): boolean {
  try {
    process.kill(-group, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function signalGroup(group: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-group, signal);
  } catch {}
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let registry: string | null = null;

export function keepProductRegistry(dir: string): void {
  mkdirSync(dir, { recursive: true });
  registry = dir;
}

function record(): void {
  if (registry === null) return;
  const file = join(registry, `${process.pid}.json`);
  const kept = [...groups].flatMap(([group, state]) => (state.startTime === null ? [] : [{ group, startTime: state.startTime }]));
  try {
    if (kept.length === 0) {
      rmSync(file, { force: true });
      return;
    }
    writeFileSync(`${file}.tmp`, JSON.stringify({ owner: { pid: process.pid, startTime: startTimeOf(process.pid) }, groups: kept }));
    renameSync(`${file}.tmp`, file);
  } catch {}
}

function track(group: number, leaderExited: boolean): void {
  groups.set(group, { leaderExited, startTime: leaderExited ? null : startTimeOf(group) });
  record();
}

function forget(group: number): void {
  if (groups.delete(group)) record();
}

function stillOurs(group: number): boolean {
  if (!groups.has(group)) return false;
  if (groupAlive(group)) return true;
  forget(group);
  return false;
}

function forgetWhenGone(group: number): void {
  if (!stillOurs(group)) return;
  setTimeout(() => forgetWhenGone(group), GONE_POLL_MS).unref();
}

function leaderExited(group: number): void {
  const state = groups.get(group);
  if (!state) return;
  state.leaderExited = true;
  forgetWhenGone(group);
}

export function trackedGroups(): number {
  return groups.size;
}

async function stopGroup(group: number, graceMs: number): Promise<void> {
  if (!stillOurs(group)) return;
  signalGroup(group, "SIGTERM");
  const deadline = Date.now() + graceMs;
  while (groupAlive(group) && Date.now() < deadline) await sleep(100);
  if (stillOurs(group)) {
    signalGroup(group, "SIGKILL");
    const killed = Date.now() + 1000;
    while (groupAlive(group) && Date.now() < killed) await sleep(50);
  }
  if (!groupAlive(group)) forget(group);
}

export async function stopAllApps(graceMs = STOP_GRACE_MS): Promise<void> {
  await Promise.all([...groups.keys()].map((group) => stopGroup(group, graceMs)));
}

export function killAllAppsNow(): void {
  for (const group of [...groups.keys()]) {
    if (stillOurs(group)) signalGroup(group, "SIGKILL");
  }
}

interface Listed {
  group: number;
  startTime: string;
}

function listed(file: string): { ownerAlive: boolean; groups: Listed[] } | null {
  try {
    const data = JSON.parse(readFileSync(file, "utf8")) as { owner?: { pid?: unknown; startTime?: unknown }; groups?: unknown };
    const owner = data.owner;
    if (!owner || typeof owner.pid !== "number" || !Array.isArray(data.groups)) return null;
    const ownerAlive = typeof owner.startTime === "string" && startTimeOf(owner.pid) === owner.startTime;
    const groups = data.groups.filter(
      (entry): entry is Listed => typeof entry === "object" && entry !== null && Number.isInteger((entry as Listed).group) && (entry as Listed).group > 1 && typeof (entry as Listed).startTime === "string",
    );
    return { ownerAlive, groups };
  } catch {
    return null;
  }
}

export async function stopLeftProducts(graceMs = STOP_GRACE_MS, dir: string | null = registry): Promise<Leftovers> {
  if (dir === null) return { stopped: [], skipped: null };
  if (processSource() === null) {
    return { stopped: [], skipped: "RECAPP cannot look at other processes on this system (there is no /proc and no ps), so it did not look for products an earlier RECAPP process may have left running" };
  }
  let files: string[];
  try {
    files = readdirSync(dir).filter((name) => /^\d+\.json$/.test(name));
  } catch {
    return { stopped: [], skipped: null };
  }
  const sameLeader = (entry: Listed) => entry.group !== process.pid && startTimeOf(entry.group) === entry.startTime;
  const stopped: LeftProduct[] = [];
  const pending: Listed[] = [];
  const done: string[] = [];
  for (const name of files) {
    const file = join(dir, name);
    const found = listed(file);
    if (found === null || found.ownerAlive) continue;
    done.push(file);
    for (const entry of found.groups) {
      if (!sameLeader(entry)) continue;
      const command = commandOf(entry.group);
      if (!sameLeader(entry)) continue;
      signalGroup(entry.group, "SIGTERM");
      stopped.push({ pid: entry.group, command });
      pending.push(entry);
    }
  }
  const deadline = Date.now() + graceMs;
  while (pending.some(sameLeader) && Date.now() < deadline) await sleep(100);
  for (const entry of pending) {
    if (sameLeader(entry)) signalGroup(entry.group, "SIGKILL");
  }
  for (const file of done) rmSync(file, { force: true });
  return { stopped, skipped: null };
}

export async function runReset(command: string, cwd: string, logPath: string, timeoutMs = RESET_TIMEOUT_MS): Promise<void> {
  const child = spawn("bash", ["-lc", command], {
    cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: withoutSessionVars(process.env),
  });
  let output = "";
  const collect = (chunk: string) => {
    output = (output + chunk).slice(-RESET_OUTPUT_LIMIT);
  };
  child.stdout?.setEncoding("utf8").on("data", collect);
  child.stderr?.setEncoding("utf8").on("data", collect);
  let timedOut = false;
  let timer: NodeJS.Timeout | null = null;
  const ended = await new Promise<{ code: number | null; signal: NodeJS.Signals | null } | Error>((resolve) => {
    child.once("error", (error) => resolve(error));
  child.once("spawn", () => {
    const group = child.pid;
    if (group === undefined) {
      resolve(new Error("the system gave no process id"));
      return;
    }
    track(group, false);
    timer = setTimeout(() => {
      timedOut = true;
      if (stillOurs(group)) signalGroup(group, "SIGKILL");
    }, timeoutMs);
  });
    child.once("exit", (code, signal) => {
      if (child.pid !== undefined) leaderExited(child.pid);
      const done = () => resolve({ code, signal });
      const waiting = setTimeout(done, CLOSE_WAIT_MS);
      child.once("close", () => {
        clearTimeout(waiting);
        done();
      });
    });
  });
  if (timer) clearTimeout(timer);
  child.stdout?.destroy();
  child.stderr?.destroy();
  await appendFile(logPath, `$ ${command}\n${output}${output === "" || output.endsWith("\n") ? "" : "\n"}`).catch(() => {});
  const kept = `What it printed is in ${logPath}`;
  if (ended instanceof Error) throw new Error(`The reset command "${command}" could not be run: ${ended.message}`);
  if (timedOut) throw new Error(`The reset command "${command}" did not finish within ${timeoutMs / 1000} s, so it was stopped. ${kept}`);
  if (ended.code !== 0) {
    const how = ended.code === null ? `was stopped by ${ended.signal}` : `ended with code ${ended.code}`;
    throw new Error(`The reset command "${command}" ${how}. ${kept}`);
  }
}

async function reachable(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000), redirect: "manual" });
    return true;
  } catch {
    return false;
  }
}

async function logTail(logPath: string): Promise<string> {
  const log = await readFile(logPath, "utf8").catch(() => "");
  return log.trim().split("\n").slice(-12).join("\n");
}

export async function startApp(plan: LaunchPlan, cwd: string, logPath: string): Promise<RunningApp> {
  if (await reachable(plan.url)) {
    const hint = plan.portEnv === "" ? " The product's port cannot be set from outside, so RECAPP cannot move it elsewhere." : "";
    throw new Error(`Something is already answering at ${plan.url}. RECAPP only shows a product it started itself, so it stopped here.${hint}`);
  }

  const log = openSync(logPath, "a");
  const child = spawn("bash", ["-lc", plan.command], {
    cwd,
    detached: true,
    stdio: ["ignore", log, log],
    env: { ...withoutSessionVars(process.env), ...plan.env },
  });
  closeSync(log);
  let exited = false;
  const gone = new Promise<void>((resolve) => {
    child.once("exit", () => {
      exited = true;
      if (child.pid !== undefined) leaderExited(child.pid);
      resolve();
    });
  });
  
  /* "?? 0" was replaced by a check here and in runReset.
  In "child.pid ?? 0" pid "undefined" turned into group "0",
  which meant that process.kill(-0, sig) sent kill(0, sig),
  which is a signal to the whole process group. You see, as a
  common rule in POSIX:
  if pid > 0: signal goes to a single process: the process
  specified
  if pid == 0: signal goes to all processes in the group of the
  caller process
  if pid == -1: signal goes to ALL processes (except pid 1, which
  is the init process). By ALL i mean all that the caller process
  can send signals to)
  if pid < -1: signal goes to the group specified (with pid == -pid)
  
  -0 equals 0. there is no way to show "group 0" with a negative
  number as it will always turn into "my group".
  Another part of this change is in "runReset" function.
  
  For this change i had to read TS documentation and it's so ass
  i think it was written by a 12-year-old. Thank God this didn't
  require me to read a lot of it. */

  const spawned = await new Promise<number>((resolve, reject) => {
    child.once("spawn", () => {
      if (child.pid === undefined) reject(new Error("Could not start the product: the system gave no process id"));
      else resolve(child.pid);
    });
    child.once("error", (error) => reject(new Error(`Could not start the product: ${error.message}`)));
  });
  const group = spawned;
  track(group, exited);
  if (exited) forgetWhenGone(group);
  const stop = () => stopGroup(group, STOP_GRACE_MS);
  const fail = async (message: string): Promise<never> => {
    await stop();
    throw new Error(`${message}\n${await logTail(logPath)}`.trim());
  };

  const port = portOf(plan.url);
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (exited) {
      return fail(`The product's start command ended before the product answered at ${plan.url}. It has to stay in the foreground while the product runs.`);
    }
    if (await reachable(plan.url)) {
      if (exited) continue;
      const owner = groupListensOn(group, port);
      if (owner === false) return fail(`Something else started answering at ${plan.url} while the product was starting, so RECAPP stopped.`);
      return { url: plan.url, pid: group, ownerChecked: owner === true, exited: gone, stop };
    }
    await sleep(POLL_MS);
  }
  return fail(`The product did not answer at ${plan.url} within ${READY_TIMEOUT_MS / 1000} s.`);
}
