import { claudeCode, configDirOf } from "./claude-code.js";
import { codex, codexHome } from "./codex.js";
import type { AgentAdapter, SessionRef } from "./types.js";

const adapters: AgentAdapter[] = [claudeCode, codex];

export function agentNames(): string[] {
  return adapters.map((adapter) => adapter.name);
}

export function adapterFor(name: string): AgentAdapter | null {
  return adapters.find((adapter) => adapter.name === name) ?? null;
}

export function detectSession(env: NodeJS.ProcessEnv, cwd: string, agent?: string): SessionRef | null {
  if (agent !== undefined) return adapterFor(agent)?.detect(env, cwd) ?? null;
  for (const adapter of adapters) {
    const session = adapter.detect(env, cwd);
    if (session) return session;
  }
  return null;
}

export function namedSession(sessionId: string, asked: string | undefined, detected: SessionRef | null, cwd: string, env: NodeJS.ProcessEnv = process.env): SessionRef {
  const agent = asked ?? detected?.agent ?? "claude-code";
  const matching = detected?.agent === agent ? detected : null;
  const configured = agent === "codex" ? codexHome(env) : agent === "claude-code" ? configDirOf(env) : undefined;
  return { agent, sessionId, cwd, agentBin: matching?.agentBin, configDir: matching?.configDir ?? configured };
}
