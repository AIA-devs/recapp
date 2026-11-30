import type { AgentAdapter } from "../agents/types.js";
import type { RunningApp } from "../app.js";
import type { Recap } from "../recap.js";
import type { SessionStore } from "../signin-store.js";
import type { checkoutPullRequest } from "../worktree.js";
import { app } from "./app.js";
import { brief } from "./brief.js";
import { choice } from "./choice.js";
import { narration } from "./narration.js";
import { script } from "./script.js";
import { snapshots } from "./snapshots.js";
import { visuals } from "./visuals.js";

export interface Runtime {
  dir: string;
  app: RunningApp | null;
}

export interface StageContext {
  recap: Recap;
  adapter: AgentAdapter;
  runtime: Runtime;
  signal?: AbortSignal;
  checkout?: typeof checkoutPullRequest;
  sessions?: SessionStore;
  note(text: string): Promise<void>;
}

export interface Stage {
  name: string;
  optional?: boolean;
  run(context: StageContext): Promise<void>;
}

export const stages: Stage[] = [brief, choice, script, visuals, app, snapshots, narration];

export async function runPipeline(
  recap: Recap,
  adapter: AgentAdapter,
  dir: string,
  save: (recap: Recap) => Promise<void>,
  signal?: AbortSignal,
  only: readonly string[] | null = null,
): Promise<void> {
  const runtime: Runtime = { dir, app: null };
  try {
    for (const stage of only === null ? stages : stages.filter((one) => only.includes(one.name))) {
      if (signal?.aborted) return;
      const state = recap.stages.find((candidate) => candidate.name === stage.name);
      if (!state) continue;
      state.status = "running";
      state.startedAt = new Date().toISOString();
      await save(recap);
      try {
        await stage.run({
          recap,
          adapter,
          runtime,
          signal,
          async note(text) {
            state.note = text;
            await save(recap);
          },
        });
        state.status = "done";
      } catch (error) {
        state.status = "failed";
        state.error = error instanceof Error ? error.message : String(error);
      }
      state.finishedAt = new Date().toISOString();
      await save(recap);
      if (state.status === "failed" && !stage.optional) return;
    }
  } finally {
    await runtime.app?.stop();
  }
}

export const RECORDING_STAGES: readonly string[] = ["app", "snapshots", "narration"];

export function startOver(recap: Recap, names: readonly string[]): void {
  for (const state of recap.stages) {
    if (names.includes(state.name)) Object.assign(state, { status: "pending", note: null, error: null, startedAt: null, finishedAt: null });
  }
}
