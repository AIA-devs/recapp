import type { AgentAdapter } from "../agents/types.js";
import type { RunningApp } from "../app.js";
import type { FigureKeys } from "../figures/collect.js";
import type { Recap } from "../recap.js";
import type { SessionStore } from "../signin-store.js";
import type { VoiceProvider } from "../voice/types.js";
import type { ReaderFor } from "../forge/types.js";
import { withCopyAccess } from "../forge/copy.js";
import type { checkoutPullRequest } from "../worktree.js";
import { app } from "./app.js";
import { brief } from "./brief.js";
import { choice } from "./choice.js";
import { links } from "./links.js";
import { narration } from "./narration.js";
import { Progress } from "./progress.js";
import { script } from "./script.js";
import { snapshots } from "./snapshots.js";
import { visuals } from "./visuals.js";

export interface Runtime {
  dir: string;
  app: RunningApp | null;
  progress: Progress;
  figures?: FigureKeys;
}

export type ReadCopy = <T>(recapId: string, read: (copyId: string | null) => Promise<T>) => Promise<T>;

export interface StageContext {
  recap: Recap;
  adapter: AgentAdapter;
  runtime: Runtime;
  signal?: AbortSignal;
  readCopy?: ReadCopy;
  checkout?: typeof checkoutPullRequest;
  readerFor?: ReaderFor;
  sessions?: SessionStore;
  narrator?: { provider: VoiceProvider | null; home?: string };
  note(text: string): Promise<void>;
}

export interface Stage {
  name: string;
  optional?: boolean;
  after?: string[];
  run(context: StageContext): Promise<void>;
}

export const stages: Stage[] = [links, brief, choice, script, visuals, app, snapshots, narration];

export function runtimeFor(recap: Recap, dir: string, save: () => Promise<void> = async () => {}, run: readonly string[] = recap.stages.map((state) => state.name)): Runtime {
  return { dir, app: null, progress: new Progress(recap, save, run) };
}

export function stoppedBy(stage: string): string {
  return `Stopped, because the ${stage} step failed`;
}

export async function runPipeline(
  recap: Recap,
  adapter: AgentAdapter,
  dir: string,
  save: (recap: Recap) => Promise<void>,
  signal?: AbortSignal,
  only: readonly string[] | null = null,
  list: readonly Stage[] = stages,
  readCopy?: ReadCopy,
): Promise<void> {
  const copyAdapter = withCopyAccess(adapter, recap);
  let saving: Promise<void> = Promise.resolve();
  const saveInOrder = () => {
    const saved = saving.then(() => save(recap));
    saving = saved.catch(() => {});
    return saved;
  };
  const stateOf = (name: string) => recap.stages.find((candidate) => candidate.name === name);
  const wanted = list.filter((stage) => stateOf(stage.name) && (only === null || only.includes(stage.name)));
  const runtime = runtimeFor(
    recap,
    dir,
    saveInOrder,
    wanted.map((stage) => stage.name),
  );
  const stop = new AbortController();
  const onAbort = () => stop.abort();
  if (signal?.aborted) stop.abort();
  else signal?.addEventListener("abort", onAbort, { once: true });
  const settled = new Set(list.filter((stage) => !wanted.includes(stage)).map((stage) => stage.name));
  const started = new Set<string>();
  const running = new Map<string, Promise<void>>();
  let broken: string | null = null;

  const run = async (stage: Stage): Promise<void> => {
    const state = stateOf(stage.name);
    if (!state) return;
    state.status = "running";
    state.startedAt = new Date().toISOString();
    await saveInOrder();
    try {
      await stage.run({
        recap,
        adapter: copyAdapter,
        runtime,
        signal: stop.signal,
        readCopy,
        async note(text) {
          state.note = text;
          await saveInOrder();
        },
      });
      state.status = "done";
    } catch (error) {
      state.status = "failed";
      state.error = broken !== null ? stoppedBy(broken) : error instanceof Error ? error.message : String(error);
    }
    state.finishedAt = new Date().toISOString();
    if (state.status === "failed" && !stage.optional) {
      broken ??= stage.name;
      stop.abort();
    } else {
      settled.add(stage.name);
    }
    runtime.progress.stageSettled(stage.name);
    await saveInOrder();
    if (broken === null) await runtime.progress.publish();
  };

  try {
    for (;;) {
      if (!stop.signal.aborted) {
        for (const stage of wanted) {
          if (started.has(stage.name) || settled.has(stage.name) || !(stage.after ?? []).every((name) => settled.has(name))) continue;
          started.add(stage.name);
          running.set(
            stage.name,
            run(stage).finally(() => running.delete(stage.name)),
          );
        }
      }
      if (running.size === 0) break;
      await Promise.race(running.values());
    }
  } finally {
    signal?.removeEventListener("abort", onAbort);
    await runtime.app?.stop();
    await runtime.progress.close(broken !== null || stop.signal.aborted);
  }
}

export const RECORDING_STAGES: readonly string[] = ["app", "snapshots", "narration"];

export function startOver(recap: Recap, names: readonly string[]): void {
  for (const state of recap.stages) {
    if (names.includes(state.name)) Object.assign(state, { status: "pending", note: null, error: null, startedAt: null, finishedAt: null });
  }
}
