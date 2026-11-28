import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { claudeCode } from "../agents/claude-code.js";
import type { Recap } from "../recap.js";
import { WORK } from "./paths.js";
import { childEnv, runProcess } from "./processes.js";
import type { ThreadState } from "./thread.js";

const STATE = join(WORK, "demo-thread-automatic.json");
const TURN_TIMEOUT_MS = 5 * 60 * 1000;

export function automaticTurns(): string[] {
  return [
    `Delegated task node:delegated-task:command%3Amcp%3A${randomUUID()}%3Adelegate-task%3A${randomUUID()} (Idea board · Code review of voting) [completed]:\nThe review of the voting change is done. No findings: votes are kept per visitor, the badge follows the count, and npm run reset clears the votes. Nothing is committed.`,
    "Scheduled check, every 30 minutes. You are the orchestrator of the idea board for tonight. Read README.md and say in one sentence whether it still describes what the board does. Do not change anything and do not start the server.",
  ];
}

interface AutomaticState {
  base: string;
  sessionId: string;
  turns: string[];
}

function lastJson(stdout: string): { is_error?: boolean; result?: unknown; session_id?: string } | null {
  const last = stdout
    .split("\n")
    .filter((line) => line.trim().startsWith("{"))
    .pop();
  if (!last) return null;
  try {
    return JSON.parse(last) as { is_error?: boolean; result?: unknown; session_id?: string };
  } catch {
    return null;
  }
}

async function send(thread: ThreadState, resume: string, fork: boolean, message: string, model: string): Promise<string> {
  const args = [
    "-p",
    message,
    "--resume",
    resume,
    ...(fork ? ["--fork-session"] : []),
    "--output-format",
    "json",
    "--model",
    model,
    "--setting-sources",
    "",
    "--tools",
    "Read,Grep,Glob",
    "--strict-mcp-config",
    "--mcp-config",
    JSON.stringify({ mcpServers: {} }),
    "--permission-mode",
    "dontAsk",
    "--permission-prompts",
    "none",
  ];
  const output = await runProcess(process.env.RECAPP_CLAUDE_BIN ?? "claude", args, { cwd: thread.cwd, env: childEnv(), timeoutMs: TURN_TIMEOUT_MS });
  const result = lastJson(output.stdout);
  if (output.timedOut || !result || result.is_error || !result.session_id) {
    throw new Error(`Claude Code could not take an automatic turn (code ${output.code}): ${(output.stderr || output.stdout).trim().slice(-600)}`);
  }
  return result.session_id;
}

async function usable(state: AutomaticState | null, thread: ThreadState): Promise<boolean> {
  if (!state || state.base !== thread.sessionId) return false;
  const requests = await claudeCode.userRequests({ agent: "claude-code", sessionId: state.sessionId, cwd: thread.cwd }).catch(() => null);
  return requests !== null && requests.length === thread.messages.length + 1;
}

export async function withAutomaticTurns(thread: ThreadState, model: string, log: (line: string) => void): Promise<{ thread: ThreadState; turns: string[] }> {
  const saved = await readFile(STATE, "utf8")
    .then((raw) => JSON.parse(raw) as AutomaticState)
    .catch(() => null);
  if (saved && (await usable(saved, thread))) {
    log(`Reusing the copy of the demo thread with automatic turns: ${saved.sessionId}`);
    return { thread: { ...thread, sessionId: saved.sessionId }, turns: saved.turns };
  }
  const turns = automaticTurns();
  log("Copying the demo thread and adding a delegated task's report and a scheduled prompt to it");
  let sessionId = thread.sessionId;
  for (const [index, turn] of turns.entries()) sessionId = await send(thread, sessionId, index === 0, turn, model);
  const state: AutomaticState = { base: thread.sessionId, sessionId, turns };
  if (!(await usable(state, thread))) throw new Error(`The copy ${sessionId} of the demo thread does not hold the expected user turns`);
  await mkdir(dirname(STATE), { recursive: true });
  await writeFile(`${STATE}.tmp`, JSON.stringify(state, null, 2) + "\n");
  await rename(`${STATE}.tmp`, STATE);
  log(`Copy with automatic turns: ${sessionId}`);
  return { thread: { ...thread, sessionId }, turns };
}

export function automaticProblems(recap: Recap, turns: string[]): string[] {
  const problems: string[] = [];
  for (const request of recap.requests) {
    const match = turns.find((turn) => turn.slice(0, 60) === request.text.slice(0, 60));
    if (match) problems.push(`A user turn that the person did not write is kept as message ${request.index}: "${match.slice(0, 70)}..."`);
  }
  const known = new Set(recap.requests.map((request) => request.index));
  for (const item of recap.brief?.items ?? []) {
    for (const index of item.sourceMessages) {
      if (!known.has(index)) problems.push(`The brief item "${item.request.slice(0, 60)}" still names message ${index}, which the person did not write`);
    }
  }
  return problems;
}
