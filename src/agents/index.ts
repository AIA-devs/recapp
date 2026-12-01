import { claudeCode, configDirOf } from "./claude-code.js";
import type { AgentAdapter, SessionRef } from "./types.js";

const adapters: AgentAdapter[] = [claudeCode];

export function agentNames(): string[] {
  return adapters.map((adapter) => adapter.name);
}

export function adapterFor(name: string): AgentAdapter | null {
  return adapters.find((adapter) => adapter.name === name) ?? null;
}

export function detectSession(env: NodeJS.ProcessEnv, cwd: string): SessionRef | null {
  for (const adapter of adapters) {
    const session = adapter.detect(env, cwd);
    if (session) return session;
  }
  return null;
}

export function namedSession(sessionId: string, asked: string | undefined, detected: SessionRef | null, cwd: string, env: NodeJS.ProcessEnv = process.env): SessionRef {
  const agent = asked ?? detected?.agent ?? "claude-code";
  const configDir = detected?.configDir ?? (agent === "claude-code" ? configDirOf(env) : undefined);
  return { agent, sessionId, cwd, agentBin: detected?.agentBin, configDir };
}
