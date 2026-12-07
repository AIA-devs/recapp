import { execFile, spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";
import { withoutSessionVars } from "../env.js";
import { startTimeOf } from "../changes/processes.js";
import { isAutomatic } from "./automatic.js";
import { localAgents, parseAgentList, parseSessionFile, type Discovery, type RunningSession, type TranscriptFacts } from "./claude-local.js";
import { PEER_MODEL, peerArgs, peerPrompt, peerTurnOf, readDelivery, type TurnEntry } from "./claude-peer.js";
import { DeliveryError } from "./delivery.js";
import { ClaudeStreamParser } from "./claude-stream.js";
import { settingsPaths, WORK_TOOLS, workPermissions } from "./claude-work.js";
import { isMarked, markPrompt } from "./mark.js";
import { ENVELOPE_SCHEMA, enveloped, schemaProblems, shapeRepairPrompt, withShape } from "./schema.js";
import type { AgentAdapter, AskOptions, AskResult, PeerTurn, SessionRef, StreamOptions, StreamResult, ToolServer, UserRequest } from "./types.js";

const CONVERSATION_LINE = /"type"\s*:\s*"(user|assistant)"/;
const TITLE_LINE = /"type"\s*:\s*"(custom-title|agent-name)"/;
const BOUNDARY_LINE = /"subtype"\s*:\s*"compact_boundary"/;
const WRAPPER_BLOCKS =
  /<(system-reminder|local-command-caveat|local-command-stdout|local-command-stderr|command-name|command-message|command-args|task-notification)>[\s\S]*?<\/\1>/g;
const INTERRUPTED = /^\[Request interrupted by user/;
const FINISHED_STOP_REASONS = new Set(["end_turn", "stop_sequence", "max_tokens", "refusal"]);
const READ_ONLY_TOOLS = ["Read", "Grep", "Glob"];
const NO_MCP_SERVERS = JSON.stringify({ mcpServers: {} });
export const CONFINED = ["--permission-mode", "dontAsk", "--permission-prompts", "none"];
export const workFlags = (mode: string) => ["--permission-mode", mode, "--permission-prompts", "none"];
const QUIET_MS = 2000;
const POLL_MS = 1000;
const DEFAULT_ASK_TIMEOUT_MS = 45 * 60 * 1000;
const DEFAULT_STREAM_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_SHAPE_REPAIRS = 2;
const STOP_GRACE_MS = 3000;
const RESULT_GRACE_MS = 1500;
const CLOSE_GRACE_MS = 2000;
const LIST_TIMEOUT_MS = 15_000;
const GIT_TIMEOUT_MS = 10_000;
const DELIVER_TIMEOUT_MS = 2 * 60 * 1000;

interface Entry extends TurnEntry {
  subtype?: string;
  timestamp?: string;
  permissionMode?: unknown;
  entrypoint?: unknown;
}

interface ResultMessage {
  is_error?: boolean;
  result?: unknown;
  structured_output?: unknown;
  session_id?: string;
}

export function configDirOf(env: NodeJS.ProcessEnv): string | undefined {
  const dir = env.CLAUDE_CONFIG_DIR;
  return dir && isAbsolute(dir) ? dir : undefined;
}

export function configDir(session?: Pick<SessionRef, "configDir">): string {
  return session?.configDir ?? process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
}

export function sessionEnv(session: Pick<SessionRef, "configDir">): NodeJS.ProcessEnv {
  const env = withoutSessionVars(process.env);
  return session.configDir ? { ...env, CLAUDE_CONFIG_DIR: session.configDir } : env;
}

function blockType(block: unknown): string | null {
  if (typeof block !== "object" || block === null) return null;
  const type = (block as { type?: unknown }).type;
  return typeof type === "string" ? type : null;
}

function plainText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((block) => blockType(block) === "text")
    .map((block) => String((block as { text?: unknown }).text ?? ""))
    .join("\n");
}

function isToolResult(entry: Entry): boolean {
  if (entry.toolUseResult !== undefined) return true;
  const content = entry.message?.content;
  return Array.isArray(content) && content.some((block) => blockType(block) === "tool_result");
}

function promptText(entry: Entry): string | null {
  if (entry.type !== "user" || entry.isMeta || entry.isCompactSummary || isToolResult(entry)) return null;
  const text = plainText(entry.message?.content).replace(WRAPPER_BLOCKS, "").trim();
  if (text === "" || INTERRUPTED.test(text)) return null;
  return text;
}

function requestText(entry: Entry): string | null {
  const text = promptText(entry);
  if (text === null || isMarked(text) || isAutomatic(text)) return null;
  return text;
}

async function* conversationEntries(path: string, boundaries = false): AsyncGenerator<Entry> {
  const lines = createInterface({ input: createReadStream(path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of lines) {
    const boundary = boundaries && BOUNDARY_LINE.test(line);
    if (!boundary && !CONVERSATION_LINE.test(line)) continue;
    let entry: Entry;
    try {
      entry = JSON.parse(line) as Entry;
    } catch {
      continue;
    }
    if (boundary && entry.type === "system" && entry.subtype === "compact_boundary") {
      yield entry;
      continue;
    }
    if (entry.type !== "user" && entry.type !== "assistant") continue;
    if (entry.isSidechain) continue;
    yield entry;
  }
}

export async function findTranscript(sessionId: string, dir: string = configDir()): Promise<string> {
  const root = join(dir, "projects");
  const projects = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const project of projects) {
    if (!project.isDirectory()) continue;
    const candidate = join(root, project.name, `${sessionId}.jsonl`);
    const found = await stat(candidate).then(
      (info) => info.isFile(),
      () => false,
    );
    if (found) return candidate;
  }
  throw new Error(`Claude Code session ${sessionId} was not found under ${root}`);
}

export async function transcriptFacts(path: string): Promise<TranscriptFacts> {
  const facts: TranscriptFacts = { first: null, last: null, mode: null, entrypoint: null, title: null };
  const lines = createInterface({ input: createReadStream(path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of lines) {
    const titled = TITLE_LINE.test(line);
    if (!titled && !CONVERSATION_LINE.test(line)) continue;
    let entry: Entry & { customTitle?: unknown; agentName?: unknown };
    try {
      entry = JSON.parse(line) as typeof entry;
    } catch {
      continue;
    }
    if (entry.type === "custom-title" && typeof entry.customTitle === "string" && entry.customTitle.trim() !== "") facts.title = entry.customTitle.trim();
    if (entry.type === "agent-name" && typeof entry.agentName === "string" && entry.agentName.trim() !== "") facts.title = entry.agentName.trim();
    if (entry.type !== "user" || entry.isSidechain) continue;
    if (typeof entry.permissionMode === "string") facts.mode = entry.permissionMode;
    if (typeof entry.entrypoint === "string") facts.entrypoint = entry.entrypoint;
    const text = promptText(entry);
    if (text === null) continue;
    facts.first ??= text;
    facts.last = text;
  }
  return facts;
}

async function readEntries(path: string): Promise<Entry[]> {
  const entries: Entry[] = [];
  for await (const entry of conversationEntries(path)) entries.push(entry);
  return entries;
}

export async function peerTurn(sessionId: string, msgId: string, quietMs = QUIET_MS, dir: string = configDir()): Promise<PeerTurn> {
  const path = await findTranscript(sessionId, dir);
  const { mtimeMs } = await stat(path);
  const turn = peerTurnOf(await readEntries(path), msgId);
  return turn.finished && Date.now() - mtimeMs < quietMs ? { ...turn, finished: false } : turn;
}

async function turnFinished(path: string): Promise<boolean> {
  let finished = false;
  for await (const entry of conversationEntries(path)) {
    if (entry.type === "assistant") {
      finished = FINISHED_STOP_REASONS.has(entry.message?.stop_reason ?? "");
    } else if (!entry.isMeta) {
      finished = INTERRUPTED.test(plainText(entry.message?.content).trim());
    }
  }
  return finished;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ProcessOutput {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut: boolean;
}

function run(bin: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, input: string, timeoutMs: number, signal?: AbortSignal): Promise<ProcessOutput> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Claude Code was stopped before it started"));
      return;
    }
    const child = spawn(bin, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);
    const onAbort = () => child.kill("SIGTERM");
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new Error(`Could not run ${bin}: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (signal?.aborted) reject(new Error("Claude Code was stopped"));
      else resolve({ stdout, stderr, code, timedOut });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function parseResult(stdout: string): ResultMessage | null {
  const lines = stdout.split("\n").filter((line) => line.trim().startsWith("{"));
  const last = lines[lines.length - 1];
  if (!last) return null;
  try {
    return JSON.parse(last) as ResultMessage;
  } catch {
    return null;
  }
}

function structuredData(result: ResultMessage): unknown {
  if (result.structured_output !== undefined && result.structured_output !== null) return result.structured_output;
  if (typeof result.result !== "string") return undefined;
  try {
    return JSON.parse(result.result);
  } catch {
    return undefined;
  }
}

function claudeBin(session: Pick<SessionRef, "agentBin">): string {
  return process.env.RECAPP_CLAUDE_BIN ?? session.agentBin ?? "claude";
}

function gitLine(cwd: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, timeout: GIT_TIMEOUT_MS, env: withoutSessionVars(process.env) }, (error, stdout) => {
      const line = error ? "" : stdout.trim();
      resolve(line === "" ? null : line);
    });
  });
}

async function sessionFiles(config: string): Promise<RunningSession[]> {
  const dir = join(config, "sessions");
  const names = await readdir(dir).catch(() => [] as string[]);
  const found: RunningSession[] = [];
  for (const name of names) {
    if (!/^\d+\.json$/.test(name)) continue;
    const session = parseSessionFile(await readFile(join(dir, name), "utf8").catch(() => ""));
    if (!session || !alive(session.pid)) continue;
    const started = startTimeOf(session.pid);
    if (session.procStart !== null && started !== null && started !== session.procStart) continue;
    const { procStart: _procStart, ...running } = session;
    found.push(running);
  }
  return found;
}

export async function runningSessions(bin: string, cwd: string, session: Pick<SessionRef, "configDir"> = {}): Promise<RunningSession[]> {
  const output = await run(bin, ["agents", "--json"], cwd, sessionEnv(session), "", LIST_TIMEOUT_MS).catch(() => null);
  const listed = output && output.code === 0 && !output.timedOut ? parseAgentList(output.stdout) : null;
  return listed ?? sessionFiles(configDir(session));
}

export function discovery(session: Pick<SessionRef, "agentBin" | "cwd" | "configDir">): Discovery {
  return {
    running: () => runningSessions(claudeBin(session), session.cwd, session),
    facts: async (sessionId) => {
      const path = await findTranscript(sessionId, configDir(session)).catch(() => null);
      return path ? transcriptFacts(path) : null;
    },
    requests: async (sessionId) =>
      (await claudeCode.userRequests({ agent: "claude-code", sessionId, cwd: session.cwd, configDir: session.configDir })).map((request) => request.text),
    gitDir: (cwd) => gitLine(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]),
    branch: (cwd) => gitLine(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]),
  };
}

export function toolServerConfig(servers: Record<string, ToolServer>): string {
  const mcpServers: Record<string, object> = {};
  for (const [name, server] of Object.entries(servers)) {
    mcpServers[name] = { type: "stdio", command: server.command, args: server.args, ...(server.env ? { env: server.env } : {}) };
  }
  return JSON.stringify({ mcpServers });
}

/** Folders outside the copy's own that it may read, each given as its own flag so the list cannot swallow the next one. */
export function addDirArgs(dirs: readonly string[] | undefined): string[] {
  return (dirs ?? []).flatMap((dir) => [`--add-dir=${dir}`]);
}

export function streamArgs(options: Omit<StreamOptions, "onText">): string[] {
  const args = [
    "-p",
    ...(options.start ? ["--session-id", options.copyId, "-n", options.start.name] : ["--resume", options.copyId]),
    "--output-format",
    "stream-json",
    "--include-partial-messages",
    "--verbose",
    ...addDirArgs(options.addDirs),
    "--tools",
    (options.tools ?? (options.work ? WORK_TOOLS : READ_ONLY_TOOLS)).join(","),
    "--strict-mcp-config",
    "--mcp-config",
    toolServerConfig(options.toolServers ?? {}),
    ...(options.work ? workFlags(options.work.mode) : CONFINED),
  ];
  if (options.allowedTools && options.allowedTools.length > 0) args.push("--allowedTools", options.allowedTools.join(","));
  if (options.model) args.push("--model", options.model);
  return args;
}

function signalRun(child: ReturnType<typeof spawn>, group: boolean, signal: NodeJS.Signals): void {
  try {
    if (group && child.pid !== undefined) process.kill(-child.pid, signal);
    else child.kill(signal);
  } catch {}
}

function streamRun(session: SessionRef, prompt: string, options: StreamOptions): Promise<StreamResult> {
  const what = options.work ? "work" : "answer";
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new Error(`The ${what} was stopped`));
      return;
    }
    const bin = claudeBin(session);
    const started = Date.now();
    const group = options.work !== undefined;
    const child = spawn(bin, streamArgs(options), {
      cwd: session.cwd,
      env: { ...sessionEnv(session), ...options.env },
      stdio: ["pipe", "pipe", "pipe"],
      detached: group,
    });
    if (child.pid !== undefined) options.onSpawn?.(child.pid);
    const parser = new ClaudeStreamParser();
    let streamed = "";
    let result: { text: string; isError: boolean; sessionId: string | null } | null = null;
    let stderr = "";
    let stopped: string | null = null;
    let killTimer: NodeJS.Timeout | null = null;
    let endTimer: NodeJS.Timeout | null = null;
    const end = () => {
      if (killTimer) return;
      signalRun(child, group, "SIGTERM");
      killTimer = setTimeout(() => signalRun(child, group, "SIGKILL"), STOP_GRACE_MS);
    };
    const stop = (reason: string) => {
      if (stopped) return;
      stopped = reason;
      end();
    };
    const timeoutMs = options.timeoutMs ?? DEFAULT_STREAM_TIMEOUT_MS;
    const timer = setTimeout(() => stop(`Claude Code did not finish the ${what} within ${Math.round(timeoutMs / 1000)} s`), timeoutMs);
    const onAbort = () => stop(`The ${what} was stopped`);
    options.signal?.addEventListener("abort", onAbort, { once: true });
    const cleanup = () => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      if (endTimer) clearTimeout(endTimer);
      options.signal?.removeEventListener("abort", onAbort);
      if (group) signalRun(child, true, "SIGTERM");
    };
    const lines = createInterface({ input: child.stdout.setEncoding("utf8"), crlfDelay: Infinity });
    lines.on("line", (line) => {
      for (const event of parser.line(line)) {
        if (event.type === "text") {
          streamed += event.delta;
          options.onText(event.delta);
        } else if (event.type === "tool") {
          options.onTool?.(event.name);
        } else if (event.type === "result") {
          result = event;
          if (group && !endTimer) endTimer = setTimeout(end, RESULT_GRACE_MS);
        }
      }
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr = (stderr + chunk).slice(-4000)));
    child.on("exit", () => {
      if (!group) return;
      setTimeout(() => {
        child.stdout?.destroy();
        child.stderr?.destroy();
      }, CLOSE_GRACE_MS).unref();
    });
    child.on("error", (error) => {
      cleanup();
      reject(new Error(`Could not run ${bin}: ${error.message}`));
    });
    child.on("close", (code) => {
      cleanup();
      lines.close();
      const durationMs = Date.now() - started;
      if (stopped) return reject(new Error(stopped));
      const final = result as { text: string; isError: boolean; sessionId: string | null } | null;
      if (!final) return reject(new Error(`Claude Code exited with code ${code} and no result. ${stderr.trim().slice(-600)}`));
      if (final.isError) return reject(new Error(`Claude Code reported an error: ${final.text.slice(0, 600)}`));
      if (streamed === "" && final.text !== "") {
        streamed = final.text;
        options.onText(final.text);
      }
      resolve({ text: streamed, copyId: final.sessionId ?? options.copyId, durationMs });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(markPrompt(prompt));
  });
}

export function resumeArgs(sessionId: string, options: Pick<AskOptions, "copyId" | "fork">): string[] {
  if (!options.copyId) return [sessionId, "--fork-session"];
  return options.fork ? [options.copyId, "--fork-session"] : [options.copyId];
}

export function askArgs(sessionId: string, schema: object, options: AskOptions): string[] {
  const args = [
    "-p",
    "--resume",
    ...resumeArgs(sessionId, options),
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(schema),
    ...addDirArgs(options.addDirs),
    "--tools",
    (options.tools ?? READ_ONLY_TOOLS).join(","),
    "--strict-mcp-config",
    "--mcp-config",
    toolServerConfig(options.toolServers ?? {}),
    ...CONFINED,
  ];
  if (options.allowedTools && options.allowedTools.length > 0) args.push("--allowedTools", options.allowedTools.join(","));
  if (options.model) args.push("--model", options.model);
  return args;
}

async function askOnce(session: SessionRef, prompt: string, schema: object, options: AskOptions): Promise<AskResult<unknown>> {
  const bin = claudeBin(session);
  const args = askArgs(session.sessionId, schema, options);
  const started = Date.now();
  const output = await run(bin, args, session.cwd, sessionEnv(session), markPrompt(prompt), options.timeoutMs ?? DEFAULT_ASK_TIMEOUT_MS, options.signal);
  const durationMs = Date.now() - started;
  if (output.timedOut) throw new Error(`Claude Code did not answer within ${Math.round(durationMs / 1000)} s`);
  const result = parseResult(output.stdout);
  if (!result) {
    const detail = (output.stderr || output.stdout).trim().slice(-600);
    throw new Error(`Claude Code exited with code ${output.code} and no result. ${detail}`);
  }
  if (result.is_error) throw new Error(`Claude Code reported an error: ${String(result.result ?? "").slice(0, 600)}`);
  const data = structuredData(result);
  if (data === undefined) throw new Error("Claude Code answered without the structured recap");
  const copyId = result.session_id ?? (options.fork ? undefined : options.copyId);
  if (!copyId) throw new Error("Claude Code did not say which session the copy is");
  return { data, copyId, durationMs };
}

export const claudeCode: AgentAdapter = {
  name: "claude-code",

  detect(env, cwd) {
    const sessionId = env.CLAUDE_CODE_SESSION_ID;
    if (!sessionId) return null;
    const pid = Number(env.CLAUDE_PID);
    return {
      agent: "claude-code",
      sessionId,
      cwd,
      agentBin: env.CLAUDE_CODE_EXECPATH,
      agentPid: Number.isInteger(pid) && pid > 0 ? pid : undefined,
      configDir: configDirOf(env),
    };
  },

  async userRequests(session) {
    const path = await findTranscript(session.sessionId, configDir(session));
    const requests: UserRequest[] = [];
    let compacted = 0;
    for await (const entry of conversationEntries(path, true)) {
      if (entry.type === "system") {
        compacted = requests.length;
        continue;
      }
      const text = requestText(entry);
      if (text === null) continue;
      requests.push({ index: requests.length + 1, text, timestamp: entry.timestamp ?? null });
    }
    return requests.map((request, position) => (position < compacted ? { ...request, summarized: true } : request));
  },

  async toolTurns(session) {
    const path = await findTranscript(session.sessionId, configDir(session));
    let count = 0;
    for await (const entry of conversationEntries(path)) {
      const text = promptText(entry);
      if (text !== null && requestText(entry) === null) count += 1;
    }
    return count;
  },

  async waitUntilIdle(session, timeoutMs) {
    const path = await findTranscript(session.sessionId, configDir(session));
    const deadline = Date.now() + timeoutMs;
    let scanned = -1;
    let finished = false;
    while (Date.now() < deadline) {
      const { mtimeMs } = await stat(path);
      if (Date.now() - mtimeMs >= QUIET_MS) {
        if (mtimeMs !== scanned) {
          finished = await turnFinished(path);
          scanned = mtimeMs;
        }
        if (finished) return true;
        if (session.agentPid !== undefined && !alive(session.agentPid)) return true;
      }
      await sleep(POLL_MS);
    }
    return false;
  },

  async ask<T>(session: SessionRef, prompt: string, schema: object, options: AskOptions = {}): Promise<AskResult<T>> {
    if (!enveloped(schema)) return (await askOnce(session, prompt, schema, options)) as AskResult<T>;
    const started = Date.now();
    const deadline = started + (options.timeoutMs ?? DEFAULT_ASK_TIMEOUT_MS);
    let copyId = options.copyId;
    let text = withShape(prompt, schema);
    for (let attempt = 0; ; attempt++) {
      const left = deadline - Date.now();
      if (left <= 0) throw new Error(`Claude Code did not give an answer that fits within ${Math.round((deadline - started) / 1000)} s`);
      const reply = await askOnce(session, text, ENVELOPE_SCHEMA, { ...options, copyId, fork: attempt === 0 && options.fork === true, timeoutMs: left });
      copyId = reply.copyId;
      const answer = (reply.data as { answer?: unknown } | null)?.answer;
      const problems = schemaProblems(answer, schema);
      if (problems.length === 0) return { data: answer as T, copyId, durationMs: Date.now() - started };
      if (attempt >= MAX_SHAPE_REPAIRS) {
        throw new Error(`The copy's answer did not fit its schema after ${attempt + 1} tries: ${problems.slice(0, 5).join("; ")}`);
      }
      text = shapeRepairPrompt(problems);
    }
  },

  stream(session, prompt, options) {
    return streamRun(session, prompt, options);
  },

  workPermissions(session) {
    return workPermissions(session.cwd, settingsPaths(session.cwd, configDir(session)));
  },

  localAgents(scope) {
    return localAgents(scope, discovery(scope.session));
  },

  async deliver(session, agent, text, options = {}) {
    const output = await run(claudeBin(session), peerArgs(options.model ?? PEER_MODEL, NO_MCP_SERVERS, CONFINED), session.cwd, sessionEnv(session), markPrompt(peerPrompt(agent.name, text)), options.timeoutMs ?? DELIVER_TIMEOUT_MS, options.signal);
    if (output.timedOut) throw new DeliveryError("The helper that delivers the message did not finish in time.", false);
    return readDelivery(output.stdout, agent.name, text);
  },

  peerTurn(session, sessionId, msgId) {
    return peerTurn(sessionId, msgId, QUIET_MS, configDir(session));
  },
};
