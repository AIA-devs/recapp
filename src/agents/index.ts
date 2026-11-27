import { claudeCode } from "./claude-code.js";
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
