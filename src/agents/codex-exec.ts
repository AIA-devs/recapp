import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { withoutSessionVars } from "../env.js";
import { PR_TOOL_SERVER } from "../forge/names.js";
import { markPrompt } from "./mark.js";
import type { SessionRef, StreamResult, ToolServer } from "./types.js";

interface RunOptions {
  id: string;
  fork: boolean;
  model?: string;
  timeoutMs: number;
  signal?: AbortSignal;
  env?: Record<string, string>;
  toolServers?: Record<string, ToolServer>;
  allowedTools?: string[];
  onSpawn?(pid: number): void;
  onTool?(name: string): void;
  onText?(delta: string): void;
}

const STOP_GRACE_MS = 3000;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const FORGE_TOKENS = ["GH_TOKEN", "GITHUB_TOKEN", "GITLAB_TOKEN"];

export function isCodexId(id: string): boolean {
  return UUID.test(id);
}

function argsFor(cwd: string, options: RunOptions): string[] {
  const args = [
    "exec", options.fork ? "fork" : "resume",
    "--json", "--skip-git-repo-check", "--ignore-user-config",
    "-c", 'sandbox_mode="read-only"',
    "-c", 'approval_policy="never"',
    "-c", `shell_environment_policy.exclude=${JSON.stringify(["RECAPP_ASK_*", ...FORGE_TOKENS])}`,
    "-c", `projects={${JSON.stringify(cwd)}={trust_level="untrusted"}}`,
    "--disable", "hooks",
    "--disable", "plugins",
    "--disable", "apps",
    "--disable", "multi_agent",
    "--disable", "multi_agent_v2",
  ];
  const servers = Object.entries(options.toolServers ?? {}).map(([name, server]) => {
    const envVars = name === PR_TOOL_SERVER ? FORGE_TOKENS : Object.keys(options.env ?? {});
    const config = [
      `command=${JSON.stringify(server.command)}`,
      `args=${JSON.stringify(server.args)}`,
      `env_vars=${JSON.stringify(envVars)}`,
      'default_tools_approval_mode="approve"',
      "required=true",
      "startup_timeout_sec=30",
      "tool_timeout_sec=240",
    ];
    if (server.env) {
      const entries = Object.entries(server.env).map(([key, value]) => `${JSON.stringify(key)}=${JSON.stringify(value)}`);
      config.push(`env={${entries.join(", ")}}`);
    }
    if (options.allowedTools) {
      const prefix = `mcp__${name}__`;
      const allowed = options.allowedTools.filter((tool) => tool.startsWith(prefix)).map((tool) => tool.slice(prefix.length));
      config.push(`enabled_tools=${JSON.stringify(allowed)}`);
    }
    return `${JSON.stringify(name)}={${config.join(", ")}}`;
  });
  if (servers.length > 0) args.push("-c", `mcp_servers={${servers.join(", ")}}`);
  if (options.model) args.push("--model", options.model);
  return [...args, options.id, "-"];
}

interface ExecEvent {
  type?: string;
  thread_id?: string;
  message?: string;
  error?: { message?: string };
  item?: { type?: string; text?: string; server?: string; tool?: string };
}

export async function runCodex(session: SessionRef, prompt: string, options: RunOptions): Promise<StreamResult> {
  if (!isCodexId(options.id)) throw new Error("A Codex session id must be a UUID");
  if (!options.fork && options.id.toLowerCase() === session.sessionId.toLowerCase()) {
    throw new Error("RECAPP needs a copy before it can continue a Codex session");
  }
  if (options.signal?.aborted) throw new Error("Codex was stopped before it started");
  const started = Date.now();
  const bin = session.agentBin ?? "codex";
  const env = { ...withoutSessionVars(process.env), ...options.env };
  if (session.configDir) env.CODEX_HOME = session.configDir;

  return new Promise((resolve, reject) => {
    const group = process.platform !== "win32";
    const child = spawn(bin, argsFor(session.cwd, options), {
      cwd: session.cwd,
      env,
      detached: group,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const kill = (signal: NodeJS.Signals) => {
      try {
        if (group && child.pid !== undefined) process.kill(-child.pid, signal);
        else child.kill(signal);
      } catch {}
    };
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    let copyId = "";
    let text = "";
    let last = "";
    let completed = false;
    let stderr = "";
    let failure = "";
    let stopped: string | null = null;
    let killTimer: NodeJS.Timeout | undefined;
    const stop = (reason: string) => {
      if (stopped) return;
      stopped = reason;
      kill("SIGTERM");
      killTimer = setTimeout(() => kill("SIGKILL"), STOP_GRACE_MS);
    };
    const timer = setTimeout(() => stop(`Codex did not answer within ${Math.round(options.timeoutMs / 1000)} s`), options.timeoutMs);
    const abort = () => stop("Codex was stopped");
    options.signal?.addEventListener("abort", abort, { once: true });

    lines.on("line", (line) => {
      let event: ExecEvent;
      try {
        event = JSON.parse(line) as ExecEvent;
      } catch {
        return;
      }
      if (!event || stopped) return;
      const item = event.item;
      if (event.type === "thread.started" && typeof event.thread_id === "string") copyId = event.thread_id;
      if (event.type === "item.started" && item?.type === "mcp_tool_call" && item.server && item.tool) {
        options.onTool?.(`mcp__${item.server}__${item.tool}`);
      }
      if (event.type === "item.completed" && item?.type === "agent_message" && typeof item.text === "string") {
        last = item.text;
        if (options.onText && last !== "") {
          const delta = text === "" ? last : `\n\n${last}`;
          text += delta;
          options.onText(delta);
        }
      }
      if (event.type === "turn.completed") completed = true;
      if (event.type === "error" || event.type === "turn.failed") {
        failure = event.error?.message ?? event.message ?? failure;
      }
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-2000);
    });
    child.on("spawn", () => {
      if (child.pid !== undefined) options.onSpawn?.(child.pid);
    });
    child.on("error", (error) => {
      failure = `Could not run ${bin}: ${error.message}`;
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      options.signal?.removeEventListener("abort", abort);
      lines.close();
      const resumed = copyId.toLowerCase() === options.id.toLowerCase();
      if (stopped) {
        kill("SIGKILL");
        reject(new Error(stopped));
      } else if (code !== 0 || !completed) {
        const detail = (failure || stderr).trim().slice(-1000);
        reject(new Error(`Codex exited without a completed turn (code ${code}). ${detail}`.trim()));
      } else if (!isCodexId(copyId) || (options.fork ? resumed : !resumed)) {
        reject(new Error("Codex did not return the expected copy session id"));
      } else {
        resolve({ text: options.onText ? text : last, copyId, durationMs: Date.now() - started });
      }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(markPrompt(prompt));
  });
}
