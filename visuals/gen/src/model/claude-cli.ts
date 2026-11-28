import { spawn, type ChildProcess } from "node:child_process";
import type { Model, ModelAnswer, ModelRequest, ModelUsage } from "./types.js";

export const DEFAULT_MODEL = "claude-opus-5-5";
const DEFAULT_TOOLS = ["Read", "Grep", "Glob"];
const DEFAULT_TIMEOUT_MS = 20 * 60 * 1000;
const NO_MCP_SERVERS = JSON.stringify({ mcpServers: {} });

const SESSION_VARS = new Set([
  "CLAUDECODE",
  "CLAUDE_CODE_SESSION_ID",
  "CLAUDE_CODE_ENTRYPOINT",
  "CLAUDE_CODE_CHILD_SESSION",
  "CLAUDE_CODE_CHILD_NOTES_DIR",
  "CLAUDE_CODE_MESSAGING_SOCKET",
  "CLAUDE_CODE_MESSAGING_TOKEN",
  "CLAUDE_CODE_SESSION_ATTENDED",
  "CLAUDE_CODE_EXECPATH",
  "CLAUDE_PID",
  "CLAUDE_EFFORT",
  "CLAUDE_AGENT_SDK_VERSION",
]);

export interface ClaudeCliOptions {
  bin?: string;
  model?: string;
  effort?: string;
  tools?: string[];
  timeoutMs?: number;
  safeMode?: boolean;
  retries?: number;
  extraArgs?: string[];
  conversation?: boolean;
  sessionId?: string;
}

interface CliResult {
  is_error?: boolean;
  result?: unknown;
  structured_output?: unknown;
  total_cost_usd?: number;
  duration_ms?: number;
  subtype?: string;
  session_id?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
}

interface RunOutput {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut: boolean;
}

const running = new Set<ChildProcess>();

export function stopRunningCalls(): number {
  const count = running.size;
  for (const child of running) child.kill("SIGTERM");
  running.clear();
  return count;
}

export function cleanEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(env)) {
    if (!SESSION_VARS.has(key)) clean[key] = value;
  }
  return clean;
}

export function buildArgs(request: ModelRequest, options: ClaudeCliOptions): string[] {
  const args: string[] = [];
  if (options.conversation && options.sessionId) args.push("--resume", options.sessionId);
  args.push(
    "-p",
    "--model",
    options.model ?? DEFAULT_MODEL,
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(request.schema),
    "--tools",
    (options.tools ?? DEFAULT_TOOLS).join(","),
    "--strict-mcp-config",
    "--mcp-config",
    NO_MCP_SERVERS,
    "--permission-prompts",
    "none",
  );
  if (!options.conversation) args.push("--no-session-persistence");
  if (request.system) args.push("--append-system-prompt", request.system);
  if (options.effort) args.push("--effort", options.effort);
  if (options.safeMode ?? true) args.push("--safe-mode");
  if (options.extraArgs) args.push(...options.extraArgs);
  return args;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resultLine(stdout: string): CliResult | null {
  const lines = stdout.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("{"));
  for (let index = lines.length - 1; index >= 0; index--) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(lines[index] as string);
    } catch {
      continue;
    }
    if (isObject(parsed) && parsed.type === "result") return parsed as CliResult;
  }
  return null;
}

function closingBrace(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (inString) {
      if (char === "\\") index++;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function firstObject(text: string): Record<string, unknown> | undefined {
  for (let start = text.indexOf("{"); start >= 0; start = text.indexOf("{", start + 1)) {
    const end = closingBrace(text, start);
    if (end < 0) continue;
    try {
      const value: unknown = JSON.parse(text.slice(start, end + 1));
      if (isObject(value)) return value;
    } catch {
      continue;
    }
  }
  return undefined;
}

function parseLoose(text: string): Record<string, unknown> | undefined {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  return (fenced ? firstObject(fenced[1] ?? "") : undefined) ?? firstObject(text);
}

export interface ParsedCliOutput {
  data: Record<string, unknown>;
  costUsd?: number;
  usage?: ModelUsage;
  sessionId?: string;
}

export function parseCliOutput(stdout: string): ParsedCliOutput {
  const result = resultLine(stdout);
  if (!result) throw new Error(`claude printed no result. ${stdout.trim().slice(-400)}`);
  if (result.is_error) throw new Error(`claude reported an error (${result.subtype ?? "error"}): ${String(result.result ?? "").slice(0, 600)}`);
  let data: unknown = result.structured_output;
  if (data === undefined || data === null) data = typeof result.result === "string" ? parseLoose(result.result) : undefined;
  if (data === undefined) throw new Error(`claude answered without structured output: ${String(result.result ?? "").slice(0, 400)}`);
  if (!isObject(data)) throw new Error(`claude answered with ${Array.isArray(data) ? "an array" : typeof data} where a JSON object was asked for`);
  const usage: ModelUsage = {};
  if (result.usage?.input_tokens !== undefined) usage.inputTokens = result.usage.input_tokens;
  if (result.usage?.output_tokens !== undefined) usage.outputTokens = result.usage.output_tokens;
  if (result.usage?.cache_read_input_tokens !== undefined) usage.cacheReadTokens = result.usage.cache_read_input_tokens;
  if (result.usage?.cache_creation_input_tokens !== undefined) usage.cacheWriteTokens = result.usage.cache_creation_input_tokens;
  const parsed: ParsedCliOutput = { data };
  if (Object.keys(usage).length > 0) parsed.usage = usage;
  if (typeof result.total_cost_usd === "number") parsed.costUsd = result.total_cost_usd;
  if (typeof result.session_id === "string") parsed.sessionId = result.session_id;
  return parsed;
}

function run(bin: string, args: string[], cwd: string, input: string, timeoutMs: number): Promise<RunOutput> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, env: cleanEnv(process.env), stdio: ["pipe", "pipe", "pipe"] });
    running.add(child);
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      running.delete(child);
      reject(new Error(`Could not run ${bin}: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      running.delete(child);
      resolve({ stdout, stderr, code, timedOut });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

export class ClaudeCliModel implements Model {
  readonly name: string;
  private readonly options: ClaudeCliOptions;
  private sessionCost = 0;

  constructor(options: ClaudeCliOptions = {}) {
    this.options = { ...options };
    this.name = `claude-cli:${options.model ?? DEFAULT_MODEL}${options.effort ? `@${options.effort}` : ""}${options.conversation ? ":conversation" : ""}`;
  }

  get sessionId(): string | undefined {
    return this.options.sessionId;
  }

  async startConversation(briefing: string, cwd: string, system = ""): Promise<string> {
    this.options.conversation = true;
    delete this.options.sessionId;
    this.sessionCost = 0;
    await this.ask({ key: "briefing", stage: "context", system, prompt: briefing, cwd, schema: { type: "object", additionalProperties: false, required: ["ready"], properties: { ready: { type: "boolean" } } } });
    if (!this.options.sessionId) throw new Error("claude did not report a session id for the briefing");
    return this.options.sessionId;
  }

  async ask(request: ModelRequest): Promise<ModelAnswer> {
    const bin = this.options.bin ?? process.env.RECAPP_CLAUDE_BIN ?? "claude";
    const args = buildArgs(request, this.options);
    const attempts = 1 + (this.options.retries ?? 1);
    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const started = Date.now();
      const output = await run(bin, args, request.cwd ?? process.cwd(), request.prompt, this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      const durationMs = Date.now() - started;
      if (output.timedOut) {
        lastError = new Error(`claude did not answer ${request.key} within ${Math.round(durationMs / 1000)} s`);
        continue;
      }
      try {
        const parsed = parseCliOutput(output.stdout);
        if (this.options.conversation && parsed.sessionId) this.options.sessionId = parsed.sessionId;
        const answer: ModelAnswer = { data: parsed.data, durationMs, model: this.options.model ?? DEFAULT_MODEL };
        if (parsed.costUsd !== undefined) {
          answer.costUsd = this.options.conversation ? Math.max(0, parsed.costUsd - this.sessionCost) : parsed.costUsd;
          if (this.options.conversation) this.sessionCost = Math.max(this.sessionCost, parsed.costUsd);
        }
        if (parsed.usage) answer.usage = parsed.usage;
        return answer;
      } catch (error) {
        const detail = output.stderr.trim().slice(-400);
        lastError = new Error(`${(error as Error).message}${detail ? ` stderr: ${detail}` : ""} (exit ${output.code})`);
      }
    }
    throw lastError ?? new Error(`claude failed on ${request.key}`);
  }
}
