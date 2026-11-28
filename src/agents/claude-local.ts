import { isAbsolute, relative, resolve, sep } from "node:path";
import { HELPER_NAME, NEW_AGENT, ORIGIN_FALLBACK_NAME } from "./agent-names.js";
import { isMarked } from "./mark.js";
import type { AgentScope, AgentStatus, LocalAgent } from "./types.js";

export const HEADLESS_ENTRYPOINT = "sdk-cli";
export const HOLDING_MODE = "bypassPermissions";
const MAX_REQUEST_CHARS = 200;
const DIGEST_REQUESTS = 2;

export interface RunningSession {
  pid: number;
  sessionId: string;
  name: string;
  cwd: string;
  status: "idle" | "busy" | null;
}

export interface TranscriptFacts {
  first: string | null;
  last: string | null;
  mode: string | null;
  entrypoint: string | null;
  title: string | null;
}

export interface Discovery {
  running(): Promise<RunningSession[]>;
  facts(sessionId: string): Promise<TranscriptFacts | null>;
  requests(sessionId: string): Promise<string[]>;
  gitDir(cwd: string): Promise<string | null>;
  branch(cwd: string): Promise<string | null>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sessionOf(value: unknown): RunningSession | null {
  if (!isObject(value)) return null;
  const { pid, sessionId, name, cwd, status } = value;
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return null;
  if (typeof sessionId !== "string" || sessionId === "" || typeof cwd !== "string" || cwd === "") return null;
  return {
    pid,
    sessionId,
    name: typeof name === "string" ? addressName(name) : "",
    cwd,
    status: status === "idle" || status === "busy" ? status : null,
  };
}

export function parseAgentList(raw: string): RunningSession[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  return parsed.map(sessionOf).filter((session): session is RunningSession => session !== null);
}

export function parseSessionFile(raw: string): (RunningSession & { procStart: string | null }) | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const session = sessionOf(parsed);
  if (!session || !isObject(parsed)) return null;
  return { ...session, procStart: typeof parsed.procStart === "string" ? parsed.procStart : null };
}

export function addressName(name: string): string {
  return name
    .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, (character) => (/\s/.test(character) ? character : ""))
    .replace(/\s+/g, " ")
    .trim();
}

function clipped(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > MAX_REQUEST_CHARS ? `${line.slice(0, MAX_REQUEST_CHARS - 1)}…` : line;
}

export function isInside(cwd: string, project: string): boolean {
  const path = relative(resolve(project), resolve(cwd));
  return path === "" || (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}

export function isRecappSession(session: Pick<RunningSession, "sessionId" | "name">, facts: TranscriptFacts | null, exclude: ReadonlySet<string>): boolean {
  if (exclude.has(session.sessionId) || session.name === HELPER_NAME) return true;
  if (!facts) return false;
  if (facts.first !== null && isMarked(facts.first)) return true;
  return facts.entrypoint === HEADLESS_ENTRYPOINT && facts.last !== null && isMarked(facts.last);
}

function problemOf(session: RunningSession, names: Map<string, number>): string | null {
  if (session.name === "") return "This session has no name that RECAPP can send a message to.";
  if ((names.get(session.name) ?? 0) > 1) return `Another running session is also called "${session.name}", so RECAPP cannot tell them apart. Rename one of them, or choose another agent.`;
  return null;
}

async function whereOf(cwd: string, project: string, discovery: Discovery): Promise<string | null> {
  if (resolve(cwd) === resolve(project)) return null;
  if (isInside(cwd, project)) return relative(resolve(project), resolve(cwd));
  const branch = await discovery.branch(cwd);
  return branch ? `branch ${branch}, ${cwd}` : cwd;
}

async function digest(sessionId: string, discovery: Discovery): Promise<string[]> {
  const requests = await discovery.requests(sessionId).catch(() => []);
  return requests.slice(0, DIGEST_REQUESTS).map(clipped);
}

function statusOf(session: RunningSession): AgentStatus {
  return session.status ?? "idle";
}


export async function localAgents(scope: AgentScope, discovery: Discovery): Promise<LocalAgent[]> {
  const project = resolve(scope.session.cwd);
  const originId = scope.session.sessionId;
  const exclude = new Set(scope.exclude);
  const sessions = await discovery.running().catch(() => []);
  const names = new Map<string, number>();
  for (const session of sessions) if (session.name !== "") names.set(session.name, (names.get(session.name) ?? 0) + 1);
  const running = sessions.find((session) => session.sessionId === originId) ?? null;
  const originFacts = await discovery.facts(originId).catch(() => null);
  const agents: LocalAgent[] = [
    {
      id: originId,
      kind: running ? "running" : "thread",
      name: running?.name || originFacts?.title || ORIGIN_FALLBACK_NAME,
      origin: true,
      status: running ? statusOf(running) : "stopped",
      cwd: running?.cwd ?? project,
      where: running ? await whereOf(running.cwd, project, discovery) : null,
      requests: await digest(originId, discovery),
      holds: running !== null && originFacts?.mode === HOLDING_MODE,
      problem: running ? problemOf(running, names) : null,
    },
  ];
  let projectGit: string | null | undefined;
  const seen = new Set([originId]);
  for (const session of sessions) {
    if (seen.has(session.sessionId)) continue;
    seen.add(session.sessionId);
    if (exclude.has(session.sessionId) || session.name === HELPER_NAME) continue;
    if (!isInside(session.cwd, project)) {
      if (projectGit === undefined) projectGit = await discovery.gitDir(project).catch(() => null);
      if (projectGit === null) continue;
      const theirs = await discovery.gitDir(session.cwd).catch(() => null);
      if (theirs !== projectGit) continue;
    }
    const facts = await discovery.facts(session.sessionId).catch(() => null);
    if (isRecappSession(session, facts, exclude)) continue;
    agents.push({
      id: session.sessionId,
      kind: "running",
      name: session.name,
      origin: false,
      status: statusOf(session),
      cwd: session.cwd,
      where: await whereOf(session.cwd, project, discovery),
      requests: await digest(session.sessionId, discovery),
      holds: facts?.mode === HOLDING_MODE,
      problem: problemOf(session, names),
    });
  }
  agents.push({ ...NEW_AGENT });
  return agents;
}
