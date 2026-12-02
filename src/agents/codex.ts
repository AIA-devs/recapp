import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { isAutomatic } from "./automatic.js";
import { isCodexId, runCodex } from "./codex-exec.js";
import { isMarked } from "./mark.js";
import { schemaProblems, shapeRepairPrompt, withShape } from "./schema.js";
import type { AgentAdapter, AskOptions, AskResult, SessionRef, UserRequest } from "./types.js";

const QUIET_MS = 2000;
const POLL_MS = 1000;
const ASK_TIMEOUT_MS = 45 * 60 * 1000;
const STREAM_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_SHAPE_REPAIRS = 2;
const JSON_ONLY = "Return a single JSON object without surrounding Markdown or explanation.";

interface RolloutEntry {
  type?: string;
  timestamp?: string;
  payload?: {
    type?: string;
    turn_id?: string;
    message?: string;
    item?: { type?: string; content?: { type?: string; text?: string }[] };
  };
}

export function codexHome(env: NodeJS.ProcessEnv, cwd = process.cwd()): string {
  return env.CODEX_HOME ? resolve(cwd, env.CODEX_HOME) : join(homedir(), ".codex");
}

async function findRollout(session: SessionRef): Promise<string> {
  if (!isCodexId(session.sessionId)) throw new Error("A Codex session id must be a UUID");
  const home = session.configDir ?? codexHome(process.env);
  for (const dir of ["sessions", "archived_sessions"]) {
    const root = join(home, dir);
    const paths = await readdir(root, { recursive: true }).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    const suffix = `-${session.sessionId.toLowerCase()}.jsonl`;
    const path = paths.find((candidate) => candidate.toLowerCase().endsWith(suffix));
    if (path) return join(root, path);
  }
  throw new Error(`Codex session ${session.sessionId} was not found under ${home}`);
}

async function* entries(path: string): AsyncGenerator<RolloutEntry> {
  const lines = createInterface({ input: createReadStream(path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.includes('"event_msg"') && !line.includes('"compacted"')) continue;
    let entry: RolloutEntry;
    try {
      entry = JSON.parse(line) as RolloutEntry;
    } catch {
      continue;
    }
    if (entry?.type === "event_msg" || entry?.type === "compacted") yield entry;
  }
}

async function finished(path: string): Promise<boolean> {
  let turn: string | null = null;
  let done = false;
  for await (const { payload } of entries(path)) {
    if (payload?.type === "task_started") {
      turn = payload.turn_id ?? null;
      done = false;
    }
    if (payload?.type === "task_complete" || payload?.type === "turn_aborted") {
      if (!turn || !payload.turn_id || turn === payload.turn_id) done = true;
    }
  }
  return done;
}

function answerFrom(text: string): unknown {
  const json = text.trim().replace(/^```(?:json)?\s*\n([\s\S]*)\n```$/i, "$1");
  try {
    return (JSON.parse(json) as { answer?: unknown } | null)?.answer;
  } catch {
    return undefined;
  }
}

export const codex: AgentAdapter = {
  name: "codex",

  detect(env, cwd) {
    const sessionId = [env.CODEX_THREAD_ID, env.CODEX_SESSION_ID].find((id) => id && isCodexId(id));
    if (!sessionId) return null;
    return { agent: "codex", sessionId, cwd, configDir: codexHome(env) };
  },

  async userRequests(session) {
    const path = await findRollout(session);
    const requests: UserRequest[] = [];
    let compacted = 0;
    let previousText = "";
    let previousType: string | undefined;
    for await (const entry of entries(path)) {
      const { payload } = entry;
      if (entry.type === "compacted" || (payload?.type === "item_completed" && payload.item?.type === "ContextCompaction")) {
        compacted = requests.length;
        continue;
      }
      if (payload?.type === "task_started") previousText = "";
      let raw: string | undefined;
      if (payload?.type === "user_message") raw = payload.message;
      if (payload?.type === "item_completed" && payload.item?.type === "UserMessage" && Array.isArray(payload.item.content)) {
        raw = payload.item.content.filter((part) => part?.type === "text").map((part) => part.text ?? "").join("\n");
      }
      const text = typeof raw === "string" ? raw.trim() : "";
      if (!text || !payload || isMarked(text) || isAutomatic(text) || /^\$recapp(?:\s|$)/.test(text)) continue;
      if (previousText === text && previousType !== payload.type) {
        previousText = "";
        continue;
      }
      previousText = text;
      previousType = payload.type;
      requests.push({ index: requests.length + 1, text, timestamp: entry.timestamp ?? null });
    }
    return requests.map((request, position) => position < compacted ? { ...request, summarized: true } : request);
  },

  async waitUntilIdle(session, timeoutMs) {
    const path = await findRollout(session);
    const deadline = Date.now() + timeoutMs;
    let checked = -1;
    while (Date.now() < deadline) {
      const { mtimeMs } = await stat(path);
      if (mtimeMs !== checked && Date.now() - mtimeMs >= QUIET_MS) {
        checked = mtimeMs;
        if (await finished(path) && (await stat(path)).mtimeMs === checked) return true;
      }
      await sleep(Math.min(POLL_MS, Math.max(0, deadline - Date.now())));
    }
    return false;
  },

  async ask<T>(session: SessionRef, prompt: string, schema: object, options: AskOptions = {}): Promise<AskResult<T>> {
    const started = Date.now();
    const deadline = started + (options.timeoutMs ?? ASK_TIMEOUT_MS);
    let copyId = options.copyId;
    let text = withShape(prompt, schema);
    for (let attempt = 0; ; attempt++) {
      const left = deadline - Date.now();
      if (left <= 0) throw new Error("Codex did not give an answer that fits within the time limit");
      const reply = await runCodex(session, `${text}\n\n${JSON_ONLY}`, {
        id: copyId ?? session.sessionId,
        fork: copyId === undefined || (attempt === 0 && options.fork === true),
        model: options.model,
        toolServers: options.toolServers,
        allowedTools: options.allowedTools,
        signal: options.signal,
        timeoutMs: left,
      });
      copyId = reply.copyId;
      const answer = answerFrom(reply.text);
      const problems = answer === undefined ? ['The reply must be a JSON object with an "answer" value'] : schemaProblems(answer, schema);
      if (problems.length === 0) return { data: answer as T, copyId, durationMs: Date.now() - started };
      if (attempt >= MAX_SHAPE_REPAIRS) {
        throw new Error(`The Codex copy's answer did not fit its schema after ${attempt + 1} tries: ${problems.slice(0, 5).join("; ")}`);
      }
      text = shapeRepairPrompt(problems);
    }
  },

  async stream(session, prompt, options) {
    if (options.start || options.work) throw new Error("RECAPP cannot carry out changes with Codex");
    return runCodex(session, prompt, { ...options, id: options.copyId, fork: false, timeoutMs: options.timeoutMs ?? STREAM_TIMEOUT_MS });
  },
};
