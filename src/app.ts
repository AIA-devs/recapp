import { spawn } from "node:child_process";
import { closeSync, openSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { appendFile, readFile } from "node:fs/promises";
import { createServer } from "node:net";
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

export const PRODUCT_OWNER = "RECAPP_PRODUCT_OWNER";

export interface OwnerMark {
  pid: number;
  startTime: string;
}

export interface LeftProduct {
  pid: number;
  command: string;
}

const groups = new Map<number, { leaderExited: boolean }>();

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

function groupOf(pid: number): number | null {
  const group = Number(statFields(pid)?.[2]);
  return Number.isInteger(group) ? group : null;
}

function startTimeOf(pid: number): string | null {
  const fields = statFields(pid);
  if (!fields || fields[0] === "Z" || fields[0] === "X") return null;
  return fields[19] ?? null;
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

function markOf(pid: number): string | null {
  try {
    const entry = readFileSync(`/proc/${pid}/environ`, "utf8")
      .split("\0")
      .find((line) => line.startsWith(`${PRODUCT_OWNER}=`));
    return entry === undefined ? null : entry.slice(PRODUCT_OWNER.length + 1);
  } catch {
    return null;
  }
}

function commandOf(pid: number): string {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim();
  } catch {
    return "";
  }
}

let ownMark: string | null = null;

export function ownerMark(): string {
  ownMark ??= `${process.pid}:${startTimeOf(process.pid) ?? "0"}`;
  return ownMark;
}

export function parseOwnerMark(value: string): OwnerMark | null {
  const match = /^([1-9]\d{0,9}):(\d{1,20})$/.exec(value);
  if (!match) return null;
  return { pid: Number(match[1]), startTime: match[2] ?? "" };
}

function ownerAlive(mark: OwnerMark): boolean {
  return startTimeOf(mark.pid) === mark.startTime;
}

export function groupListensOn(group: number, port: number): boolean | null {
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

function groupCarriesMark(group: number): boolean | null {
  const pids = processIds();
  if (pids === null) return null;
  const mark = ownerMark();
  return pids.some((pid) => groupOf(pid) === group && markOf(pid) === mark);
}

function stillOurs(group: number): boolean {
  const state = groups.get(group);
  if (!state) return false;
  if (!groupAlive(group) || (state.leaderExited && groupCarriesMark(group) === false)) {
    groups.delete(group);
    return false;
  }
  return true;
}

function forgetWhenGone(group: number): void {
  if (!groups.has(group) || !stillOurs(group)) return;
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
  if (!groupAlive(group)) groups.delete(group);
}

export async function stopAllApps(graceMs = STOP_GRACE_MS): Promise<void> {
  await Promise.all([...groups.keys()].map((group) => stopGroup(group, graceMs)));
}

export function killAllAppsNow(): void {
  for (const group of [...groups.keys()]) {
    if (stillOurs(group)) signalGroup(group, "SIGKILL");
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return startTimeOf(pid) !== null;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function signalProcess(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(pid, signal);
  } catch {}
}

function ancestors(): Set<number> {
  const found = new Set<number>([process.pid]);
  for (let pid = process.ppid; pid > 1 && !found.has(pid); pid = Number(statFields(pid)?.[1])) {
    if (!Number.isInteger(pid)) break;
    found.add(pid);
  }
  return found;
}

export async function stopLeftProducts(graceMs = STOP_GRACE_MS): Promise<LeftProduct[]> {
  const pids = processIds();
  if (pids === null) return [];
  const spared = ancestors();
  const left: (LeftProduct & { mark: string })[] = [];
  for (const pid of pids) {
    if (spared.has(pid)) continue;
    const mark = markOf(pid);
    const owner = mark === null ? null : parseOwnerMark(mark);
    if (mark === null || owner === null || ownerAlive(owner)) continue;
    left.push({ pid, command: commandOf(pid), mark });
  }
  for (const { pid } of left) signalProcess(pid, "SIGTERM");
  const deadline = Date.now() + graceMs;
  while (left.some(({ pid }) => alive(pid)) && Date.now() < deadline) await sleep(100);
  for (const { pid, mark } of left) {
    if (alive(pid) && markOf(pid) === mark) signalProcess(pid, "SIGKILL");
  }
  return left.map(({ pid, command }) => ({ pid, command }));
}

function tailOf(text: string): string {
  return text.trim().split("\n").slice(-12).join("\n");
}

export async function runReset(command: string, cwd: string, logPath: string, timeoutMs = RESET_TIMEOUT_MS): Promise<void> {
  const child = spawn("bash", ["-lc", command], {
    cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...withoutSessionVars(process.env), [PRODUCT_OWNER]: ownerMark() },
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
      const group = child.pid ?? 0;
      groups.set(group, { leaderExited: false });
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
  if (ended instanceof Error) throw new Error(`Could not run the reset command "${command}": ${ended.message}`);
  if (timedOut) throw new Error(`The reset command "${command}" did not finish within ${timeoutMs / 1000} s, so it was stopped\n${tailOf(output)}`.trim());
  if (ended.code !== 0) {
    const how = ended.code === null ? `was stopped by ${ended.signal}` : `ended with code ${ended.code}`;
    throw new Error(`The reset command "${command}" ${how}\n${tailOf(output)}`.trim());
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
    env: { ...withoutSessionVars(process.env), ...plan.env, [PRODUCT_OWNER]: ownerMark() },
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
  const spawned = await new Promise<number>((resolve, reject) => {
    child.once("spawn", () => resolve(child.pid ?? 0));
    child.once("error", (error) => reject(new Error(`Could not start the product: ${error.message}`)));
  });
  const group = spawned;
  groups.set(group, { leaderExited: exited });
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
