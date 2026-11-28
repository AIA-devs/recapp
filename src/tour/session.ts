import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { claudeCode, findTranscript } from "../agents/claude-code.js";
import { markPrompt } from "../agents/mark.js";
import type { SessionRef } from "../agents/types.js";
import { withoutSessionVars } from "../env.js";
import { FORK_PROMPT, knowledgePrompt, type KnowledgeFile } from "./knowledge.js";

export { FORK_PROMPT, knowledgePrompt, knowledgeText, plainText, type KnowledgeFile } from "./knowledge.js";

export const SESSION_STATE = "tour-session.json";
const SESSION_TIMEOUT_MS = 10 * 60 * 1000;
const FORK_TIMEOUT_MS = 10 * 60 * 1000;

export interface KnowledgeState {
  sessionId: string;
  cwd: string;
  model: string | null;
  digest: string;
  createdAt: string;
}

export function knowledgeDigest(prompt: string, cwd: string, model: string | null): string {
  return createHash("sha256").update(JSON.stringify([prompt, cwd, sessionArgs(model)])).digest("hex");
}

function claudeBin(): string {
  return process.env.RECAPP_CLAUDE_BIN ?? "claude";
}

export function sessionArgs(model: string | null): string[] {
  const args = ["-p", "--output-format", "json", "--tools", "", "--setting-sources", "project,local", "--strict-mcp-config", "--mcp-config", JSON.stringify({ mcpServers: {} }), "--permission-mode", "dontAsk", "--permission-prompts", "none"];
  if (model) args.push("--model", model);
  return args;
}

function startSession(cwd: string, prompt: string, model: string | null): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(claudeBin(), sessionArgs(model), { cwd, env: withoutSessionVars(process.env), stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), SESSION_TIMEOUT_MS);
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr = (stderr + chunk).slice(-4000)));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`Could not run ${claudeBin()}: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const last = stdout.split("\n").filter((line) => line.trim().startsWith("{")).pop();
      let result: { is_error?: boolean; result?: unknown; session_id?: unknown } | null = null;
      try {
        result = last ? JSON.parse(last) : null;
      } catch {}
      if (!result || typeof result.session_id !== "string") return reject(new Error(`Claude Code exited with code ${code} and no session. ${(stderr || stdout).trim().slice(-600)}`));
      if (result.is_error) return reject(new Error(`Claude Code reported an error: ${String(result.result ?? "").slice(0, 600)}`));
      resolve(result.session_id);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(markPrompt(prompt));
  });
}

async function readState(home: string): Promise<KnowledgeState | null> {
  const raw = await readFile(join(home, SESSION_STATE), "utf8").catch(() => null);
  if (raw === null) return null;
  try {
    const state = JSON.parse(raw) as Partial<KnowledgeState>;
    return typeof state.sessionId === "string" && typeof state.digest === "string" && typeof state.cwd === "string" ? (state as KnowledgeState) : null;
  } catch {
    return null;
  }
}

async function exists(sessionId: string): Promise<boolean> {
  return findTranscript(sessionId).then(
    () => true,
    () => false,
  );
}

export interface KnowledgeOptions {
  home: string;
  cwd: string;
  files: KnowledgeFile[];
  model: string | null;
  fresh?: boolean;
}

export async function knowledgeSession(options: KnowledgeOptions): Promise<{ session: SessionRef; reused: boolean }> {
  const prompt = knowledgePrompt(options.files);
  const digest = knowledgeDigest(prompt, options.cwd, options.model);
  const known = options.fresh ? null : await readState(options.home);
  if (known && known.digest === digest && (await exists(known.sessionId))) {
    return { session: { agent: "claude-code", sessionId: known.sessionId, cwd: known.cwd }, reused: true };
  }
  const sessionId = await startSession(options.cwd, prompt, options.model);
  const state: KnowledgeState = { sessionId, cwd: options.cwd, model: options.model, digest, createdAt: new Date().toISOString() };
  await mkdir(options.home, { recursive: true });
  const target = join(options.home, SESSION_STATE);
  await writeFile(`${target}.tmp`, JSON.stringify(state, null, 2));
  await rename(`${target}.tmp`, target);
  return { session: { agent: "claude-code", sessionId, cwd: options.cwd }, reused: false };
}

export const READY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ready"],
  properties: { ready: { type: "boolean" } },
} as const;

export async function forkCopy(session: SessionRef, model: string | null): Promise<string> {
  const answer = await claudeCode.ask<{ ready: boolean }>(session, FORK_PROMPT, READY_SCHEMA, { model: model ?? undefined, timeoutMs: FORK_TIMEOUT_MS });
  if (answer.data.ready !== true) throw new Error("The copy of the tour's session did not say it is ready to answer");
  return answer.copyId;
}
