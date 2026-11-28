import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { claudeCode, findTranscript } from "../agents/claude-code.js";
import { markPrompt } from "../agents/mark.js";
import type { SessionRef } from "../agents/types.js";
import { withoutSessionVars } from "../env.js";

export const SESSION_STATE = "tour-session.json";
const SESSION_TIMEOUT_MS = 10 * 60 * 1000;
const FORK_TIMEOUT_MS = 10 * 60 * 1000;

export interface KnowledgeFile {
  name: string;
  text: string;
}

export interface KnowledgeState {
  sessionId: string;
  cwd: string;
  model: string | null;
  digest: string;
  createdAt: string;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", mdash: "—", ndash: "–", rarr: "→", hellip: "…" };

export function plainText(html: string): string {
  return html
    .replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi, "\n[Picture: $1]\n")
    .replace(/<\/?(p|div|h[1-6]|li|ul|ol|tr|table|section|header|footer|figure|figcaption|pre|blockquote|dt|dd|dl|br|hr|main)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|[a-z]+);/gi, (whole, name: string) => (name.startsWith("#") ? String.fromCodePoint(Number(name.slice(1))) : (ENTITIES[name.toLowerCase()] ?? whole)))
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function knowledgeText(name: string, source: string): string {
  return /\.html?$/i.test(name) ? plainText(source) : source.trim();
}

function fenced(text: string): string {
  return text.replace(/<(\/?)(file)\b/gi, "&lt;$1$2");
}

export function knowledgePrompt(files: KnowledgeFile[]): string {
  const blocks = files.map((file) => `<file name="${file.name}">\n${fenced(file.text)}\n</file>`).join("\n\n");
  return `In this conversation you get ready to answer the visitors of recapp's own page. Instead of a page of text, that page plays a short show in which recapp presents itself, in recapp's own player: the narrator is recapp and speaks to the visitor. A visitor can stop the show at any moment to ask a question, by voice or by typing, and you will answer it.

You are recapp. Speak about yourself in the first person, as the show does: "I make a copy of your thread", "I can't do that yet".

Between the file tags below are the documents that hold all you know about yourself: ${files.map((file) => file.name).join(", ")}. Read them now, and nothing else. The folder you run in is recapp's repository, the code these documents describe: later you may read a file in it to check a detail.

${blocks}

Rules for every answer you give a visitor:
- Say only what is true today. What the product brief marks as in progress is coming, not built. What it marks as not built, you cannot do: say so plainly.
- Never call yourself open source or AI-powered, and say nothing about prices, plans or costs. If they ask about the licence: the code is public on GitHub, and it has no licence yet.
- Do not name the people who made you, and do not repeat what they said among themselves. The parts of the product brief written for the people who make the page, such as its open points and the words to avoid, are not for visitors.
- On this page there are no agents behind the show: what a visitor asks to be changed is noted in their list, but nothing is sent and nothing on the page changes. When they ask what happens to the changes, say how I work on their own machine: once they review the list and send it, I hand each change to the local coding agent that has the context for it, such as the thread that built the work or another agent running in that project, and start a new agent when none fits. Never say that changes go to a team or to people.
- The show they watch opens with the report above, of one night of work on recapp. You get its outline with the first question.

Once you have read them, answer with the one word: ready.`;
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

export const FORK_PROMPT = `RECAPP has made the recap that visitors of recapp's page watch: the show in which recapp presents itself. From now on, each message here is a visitor's question about it, sent by RECAPP with the moment of the show it was asked at. Say whether you are ready to answer them as recapp, by the rules above.`;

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
