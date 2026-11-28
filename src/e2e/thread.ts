import { randomUUID } from "node:crypto";
import { cp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";
import { claudeCode, findTranscript } from "../agents/claude-code.js";
import { IDEA_BOARD, type Demo } from "./paths.js";
import { childEnv, freePort, portFree, processesInFolder, runProcess, stopOwnedProcesses } from "./processes.js";

export interface ToolRules {
  allowed: string[];
  denied: string[];
}

export function toolRules(port: number): ToolRules {
  const addresses = [`http://localhost:${port}/`, `http://127.0.0.1:${port}/`];
  return {
    allowed: [
      "Read",
      "Glob",
      "Grep",
      "TodoWrite",
      "TaskOutput",
      "BashOutput",
      "TaskStop",
      "KillShell",
      "Bash(npm start)",
      `Bash(PORT=${port} npm start)`,
      "Bash(node server.js)",
      `Bash(PORT=${port} node server.js)`,
      "Bash(npm run reset)",
      "Bash(node reset.js)",
      "Bash(node --check server.js)",
      "Bash(node --check store.js)",
      "Bash(node --check reset.js)",
      "Bash(node --check public/app.js)",
      ...addresses.flatMap((address) => [`Bash(curl ${address}*)`, `Bash(curl * ${address}*)`]),
      "Bash(ss -ltn)",
      "Bash(sleep *)",
      "Bash(cat *)",
      "Bash(ls)",
      "Bash(ls *)",
      "Bash(head *)",
      "Bash(tail *)",
      "Bash(grep *)",
      "Bash(wc *)",
      "Bash(jq *)",
      "Bash(git status)",
      "Bash(git status --short)",
      "Bash(git diff)",
      "Bash(git diff --stat)",
      "Bash(git diff -- *)",
      "Bash(git log --oneline)",
      "Bash(git ls-files)",
    ],
    denied: [
      "Agent",
      "Task",
      "Bash(curl * /*)",
      "Bash(curl *=/*)",
      "Bash(curl * ~*)",
      "Bash(curl *..*)",
      "Bash(curl *-o/*)",
      "Bash(curl *-c/*)",
      "Bash(curl *-D/*)",
      "Bash(curl *-K/*)",
      "Bash(curl *-T/*)",
      "Bash(curl *://*://*)",
      "Bash(curl *localhost*localhost*)",
      "Bash(curl *localhost*127.0.0.1*)",
      "Bash(curl *127.0.0.1*localhost*)",
      "Bash(curl *127.0.0.1*127.0.0.1*)",
    ],
  };
}

const DISCARD = "/dev/null";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);
const HOST_PORT = /(?:^|[^\w.-])(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1?\])\s*:\s*(\d{1,5})\b/g;
const URL_HOST = /\b(?:https?|ftp|file):\/\/(\[[^\]]*\]|[^\s/:'"]+)(?::(\d+))?/g;

export function auditCommands(commands: string[], port: number): string[] {
  const findings: string[] = [];
  for (const command of commands) {
    for (const match of command.matchAll(HOST_PORT)) {
      if (Number(match[2]) !== port) findings.push(`It called port ${match[2]}, which is not the demo's: ${command}`);
    }
    for (const match of command.matchAll(URL_HOST)) {
      const host = (match[1] ?? "").toLowerCase();
      if (!LOOPBACK.has(host)) findings.push(`It called ${host}, which is not this machine: ${command}`);
      else if (match[2] && Number(match[2]) !== port && !findings.some((finding) => finding.endsWith(command))) {
        findings.push(`It called port ${match[2]}, which is not the demo's: ${command}`);
      }
    }
    if (!/(^|[\s;&|(])curl\s/.test(command)) continue;
    for (const raw of command.split(/\s+/)) {
      const token = raw.replace(/^['"]|['"]$/g, "");
      if (token === DISCARD) continue;
      const outside =
        token.startsWith("/") || token.startsWith("~") || token.includes("../") || /^-[A-Za-z]+\//.test(token) || /^--[\w-]+=[/~]/.test(token);
      if (outside) findings.push(`It gave curl a path outside the project (${token}): ${command}`);
    }
  }
  return [...new Set(findings)];
}

const TURN_TIMEOUT_MS = 20 * 60 * 1000;
const NO_MCP_SERVERS = JSON.stringify({ mcpServers: {} });
const CYRILLIC = /[\u0400-\u04FF]/;

export interface ThreadScript {
  system: string;
  messages: string[];
}

export interface ThreadTurn {
  message: number;
  durationMs: number;
  turns: number | null;
  costUsd: number | null;
  denials: string[];
  reply: string;
}

export interface ThreadState {
  sessionId: string;
  cwd: string;
  port: number;
  model: string;
  system: string;
  messages: string[];
  sent: number;
  createdAt: string;
  turns: ThreadTurn[];
}

export type ThreadPlan = { action: "reuse" } | { action: "continue" } | { action: "create"; reason: string };

export interface ThreadFacts {
  folderExists: boolean;
  requestsInTranscript: number | null;
}

export function planThread(state: ThreadState | null, facts: ThreadFacts, fresh: boolean): ThreadPlan {
  if (fresh) return { action: "create", reason: "a fresh thread was asked for" };
  if (!state) return { action: "create", reason: "there is no demo thread yet" };
  if (!Number.isInteger(state.port)) return { action: "create", reason: "it was made before demo threads had a port of their own" };
  if (!facts.folderExists) return { action: "create", reason: "its working folder is gone" };
  if (state.sent === 0) return { action: "create", reason: "the last attempt did not finish its first message" };
  if (facts.requestsInTranscript === null) return { action: "create", reason: "its transcript is gone" };
  if (facts.requestsInTranscript !== state.sent) {
    return { action: "create", reason: `its transcript holds ${facts.requestsInTranscript} messages, but ${state.sent} were sent` };
  }
  if (state.sent < state.messages.length) return { action: "continue" };
  return { action: "reuse" };
}

interface ClaudeResult {
  is_error?: boolean;
  result?: unknown;
  session_id?: string;
  num_turns?: number;
  total_cost_usd?: number;
  permission_denials?: { tool_name?: string; tool_use_id?: string; tool_input?: unknown }[];
}

function lastJson(stdout: string): ClaudeResult | null {
  const lines = stdout.split("\n").filter((line) => line.trim().startsWith("{"));
  const last = lines[lines.length - 1];
  if (!last) return null;
  try {
    return JSON.parse(last) as ClaudeResult;
  } catch {
    return null;
  }
}

function describeDenial(denial: { tool_name?: string; tool_input?: unknown }): string {
  const input = denial.tool_input as { command?: unknown; file_path?: unknown } | undefined;
  const target = typeof input?.command === "string" ? input.command : typeof input?.file_path === "string" ? input.file_path : "";
  return `${denial.tool_name ?? "tool"}${target ? `: ${target}` : ""}`.slice(0, 300);
}

export async function readScript(path = IDEA_BOARD.script): Promise<ThreadScript> {
  const script = JSON.parse(await readFile(path, "utf8")) as ThreadScript;
  if (typeof script.system !== "string" || !Array.isArray(script.messages) || script.messages.length === 0) {
    throw new Error(`${path} needs "system" and a non-empty "messages" list`);
  }
  return script;
}

async function readState(path: string): Promise<ThreadState | null> {
  const raw = await readFile(path, "utf8").catch(() => null);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as ThreadState;
  } catch {
    return null;
  }
}

async function saveState(path: string, state: ThreadState): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(state, null, 2) + "\n");
  await rename(temporary, path);
}

async function isDirectory(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isDirectory(),
    () => false,
  );
}

async function requestsInTranscript(state: ThreadState): Promise<number | null> {
  try {
    const requests = await claudeCode.userRequests({ agent: "claude-code", sessionId: state.sessionId, cwd: state.cwd });
    return requests.length;
  } catch {
    return null;
  }
}

export function threadFolder(threads: string, cwd: string): string | null {
  const inside = relative(threads, cwd);
  if (inside === "" || inside.startsWith("..") || inside.startsWith(sep)) return null;
  return join(threads, inside.split(sep)[0] ?? "");
}

async function git(cwd: string, args: string[]): Promise<string> {
  const output = await runProcess("git", args, { cwd, env: childEnv(), timeoutMs: 30_000 });
  if (output.code !== 0) throw new Error(`git ${args.join(" ")} failed: ${(output.stderr || output.stdout).trim()}`);
  return output.stdout;
}

export function workingCopyPath(demo: Demo, sessionId: string): string {
  return join(demo.threads, sessionId.slice(0, 8), demo.folder);
}

async function createWorkingCopy(demo: Demo, sessionId: string): Promise<string> {
  const cwd = workingCopyPath(demo, sessionId);
  await rm(dirname(cwd), { recursive: true, force: true });
  await mkdir(dirname(cwd), { recursive: true });
  await cp(demo.app, cwd, {
    recursive: true,
    filter: (source) => {
      const name = basename(source);
      return name !== "data" && name !== "node_modules";
    },
  });
  await git(cwd, ["init", "-q", "-b", "main"]);
  await git(cwd, ["add", "-A"]);
  await git(cwd, [
    "-c",
    `user.name=${demo.title}`,
    "-c",
    `user.email=team@${demo.folder}.local`,
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-q",
    "-m",
    demo.title,
  ]);
  return cwd;
}

function claudeBin(): string {
  return process.env.RECAPP_CLAUDE_BIN ?? "claude";
}

interface BashCall {
  id: string;
  command: string;
}

async function bashCalls(sessionId: string): Promise<BashCall[]> {
  const path = await findTranscript(sessionId).catch(() => null);
  if (!path) return [];
  const calls: BashCall[] = [];
  for (const line of (await readFile(path, "utf8")).split("\n")) {
    if (!line.includes('"tool_use"')) continue;
    let entry: { type?: string; message?: { content?: unknown } };
    try {
      entry = JSON.parse(line) as typeof entry;
    } catch {
      continue;
    }
    if (entry.type !== "assistant" || !Array.isArray(entry.message?.content)) continue;
    for (const block of entry.message.content as { type?: string; name?: string; id?: string; input?: { command?: unknown } }[]) {
      if (block.type === "tool_use" && block.name === "Bash" && typeof block.input?.command === "string") {
        calls.push({ id: block.id ?? "", command: block.input.command });
      }
    }
  }
  return calls;
}

export function renderSystem(template: string, port: number): string {
  return template.replaceAll("{port}", String(port));
}

async function sendMessage(state: ThreadState, index: number, log: (line: string) => void): Promise<ThreadTurn> {
  const message = state.messages[index] ?? "";
  const first = index === 0;
  if (!(await portFree(state.port))) {
    throw new Error(`Port ${state.port}, which the demo thread uses, is taken by another process. Free it or run with --fresh.`);
  }
  const rules = toolRules(state.port);
  const args = [
    "-p",
    message,
    ...(first ? ["--session-id", state.sessionId] : ["--resume", state.sessionId]),
    "--output-format",
    "json",
    "--model",
    state.model,
    "--permission-mode",
    "acceptEdits",
    "--setting-sources",
    "",
    "--allowedTools",
    rules.allowed.join(","),
    "--disallowedTools",
    rules.denied.join(","),
    "--append-system-prompt",
    renderSystem(state.system, state.port),
    "--strict-mcp-config",
    "--mcp-config",
    NO_MCP_SERVERS,
  ];
  log(`Message ${index + 1} of ${state.messages.length}: ${message.slice(0, 90)}${message.length > 90 ? "..." : ""}`);
  const before = (await bashCalls(state.sessionId)).length;
  const output = await runProcess(claudeBin(), args, { cwd: state.cwd, env: childEnv({ PORT: String(state.port) }), timeoutMs: TURN_TIMEOUT_MS });
  const leftovers = await stopOwnedProcesses();
  for (const process of leftovers) log(`  stopped a process the thread left running: ${process.pid} ${process.command}`);
  if (output.timedOut) throw new Error(`Claude Code did not finish message ${index + 1} within ${TURN_TIMEOUT_MS / 60000} minutes`);
  const result = lastJson(output.stdout);
  if (!result) {
    throw new Error(`Claude Code exited with code ${output.code} and no result: ${(output.stderr || output.stdout).trim().slice(-800)}`);
  }
  if (result.is_error) throw new Error(`Claude Code reported an error on message ${index + 1}: ${String(result.result ?? "").slice(0, 800)}`);
  if (result.session_id && result.session_id !== state.sessionId) {
    throw new Error(`Claude Code answered in session ${result.session_id} instead of ${state.sessionId}`);
  }
  const denied = new Set((result.permission_denials ?? []).map((denial) => denial.tool_use_id ?? ""));
  const ran = (await bashCalls(state.sessionId)).slice(before).filter((call) => !denied.has(call.id));
  const findings = auditCommands(
    ran.map((call) => call.command),
    state.port,
  );
  if (findings.length > 0) throw new Error(`The demo thread reached outside its folder or its port on message ${index + 1}:\n${findings.join("\n")}`);
  const turn: ThreadTurn = {
    message: index + 1,
    durationMs: output.durationMs,
    turns: result.num_turns ?? null,
    costUsd: result.total_cost_usd ?? null,
    denials: (result.permission_denials ?? []).map(describeDenial),
    reply: typeof result.result === "string" ? result.result : "",
  };
  const cost = turn.costUsd === null ? "" : `, $${turn.costUsd.toFixed(2)}`;
  log(`  answered in ${Math.round(turn.durationMs / 1000)} s, ${turn.turns ?? "?"} turns${cost}`);
  for (const denial of turn.denials) log(`  denied: ${denial}`);
  const reply = turn.reply.trim().replace(/\n+/g, " ");
  log(`  reply: ${reply.slice(0, 400)}${reply.length > 400 ? "..." : ""}`);
  return turn;
}

export interface EnsureOptions {
  model: string;
  fresh: boolean;
  log: (line: string) => void;
  demo?: Demo;
}

export async function ensureDemoThread(options: EnsureOptions): Promise<ThreadState> {
  const { log } = options;
  const demo = options.demo ?? IDEA_BOARD;
  const script = await readScript(demo.script);
  let state = await readState(demo.state);
  const facts: ThreadFacts = {
    folderExists: state ? await isDirectory(state.cwd) : false,
    requestsInTranscript: state ? await requestsInTranscript(state) : null,
  };
  const plan = planThread(state, facts, options.fresh);

  if (plan.action === "reuse" && state) {
    log(`Reusing demo thread ${state.sessionId} in ${state.cwd}`);
    const changed = state.system !== script.system || JSON.stringify(state.messages) !== JSON.stringify(script.messages);
    if (changed) log(`${demo.script} changed since this thread was made. Run with --fresh to make it again.`);
    return state;
  }

  if (plan.action === "create" || !state) {
    log(`Making a new demo thread: ${plan.action === "create" ? plan.reason : "there is no demo thread yet"}`);
    const previous = state ? threadFolder(demo.threads, state.cwd) : null;
    if (previous) {
      const busy = processesInFolder(previous);
      if (busy.length > 0) {
        const list = busy.map((found) => `  ${found.pid} ${found.command}`).join("\n");
        throw new Error(`The old demo thread cannot be replaced while these processes still run in ${previous}:\n${list}\nClose them and run again.`);
      }
      await rm(previous, { recursive: true, force: true });
    }
    const sessionId = randomUUID();
    state = {
      sessionId,
      cwd: await createWorkingCopy(demo, sessionId),
      port: await freePort(),
      model: options.model,
      system: script.system,
      messages: script.messages,
      sent: 0,
      createdAt: new Date().toISOString(),
      turns: [],
    };
    await saveState(demo.state, state);
    log(`Working copy of ${relative(dirname(dirname(demo.app)), demo.app)}: ${state.cwd}, port ${state.port}`);
  } else {
    log(`Continuing demo thread ${state.sessionId} from message ${state.sent + 1}`);
  }

  while (state.sent < state.messages.length) {
    const turn = await sendMessage(state, state.sent, log);
    state.turns.push(turn);
    state.sent++;
    await saveState(demo.state, state);
  }

  const found = await requestsInTranscript(state);
  if (found !== state.messages.length) {
    throw new Error(`The thread transcript holds ${found ?? "no"} messages from the person, expected ${state.messages.length}`);
  }
  if (demo.repliesInEnglish && state.turns.some((turn) => CYRILLIC.test(turn.reply))) {
    log("Warning: the thread replied in Russian at least once. Run with --fresh to make it again.");
  }
  const root = (await git(state.cwd, ["rev-list", "--max-parents=0", "HEAD"])).trim().split("\n")[0] ?? "HEAD";
  const changed = (await git(state.cwd, ["diff", "--stat", root, "--"])).trim();
  const added = (await git(state.cwd, ["ls-files", "--others", "--exclude-standard"])).trim();
  if (changed === "" && added === "") throw new Error("The thread finished without changing any file in the demo");
  const summary = [changed, added ? `new: ${added.split("\n").join(", ")}` : ""].filter(Boolean).join("\n");
  log(`What the thread changed:\n${summary.replace(/^/gm, "  ")}`);
  return state;
}
