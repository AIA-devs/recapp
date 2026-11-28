import type { IncomingMessage, ServerResponse } from "node:http";
import type { Access } from "../access.js";
import type { Recap, StageState } from "../recap.js";
import type { RecapStore } from "../store.js";
import type { VoiceProvider } from "../voice/types.js";
import { addNarration } from "./narration.js";

export const NARRATION_PATH = /^\/api\/recaps\/([a-f0-9]{8})\/narration$/;

export interface NarrationRouteOptions {
  store: RecapStore;
  access: Pick<Access, "localOnly">;
  preparing(id: string): boolean;
  provider?: () => Promise<VoiceProvider | null>;
  home?: string;
}

export interface Renarrated {
  id: string;
  note: string;
  clips: number;
  characters: number;
  duration: number;
}

function reply(res: ServerResponse, status: number, body: unknown): true {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
  return true;
}

function stageOf(recap: Recap): StageState {
  const found = recap.stages.find((stage) => stage.name === "narration");
  if (found) return found;
  const added: StageState = { name: "narration", status: "pending", note: null, error: null, startedAt: null, finishedAt: null };
  recap.stages.push(added);
  return added;
}

export async function renarrate(recap: Recap, save: (recap: Recap) => Promise<void>, options: { provider?: VoiceProvider | null; home?: string } = {}): Promise<Renarrated> {
  const startedAt = new Date().toISOString();
  const note = await addNarration(recap, { provider: options.provider, home: options.home });
  const state = stageOf(recap);
  Object.assign(state, { status: "done", note, error: null, startedAt, finishedAt: new Date().toISOString() });
  await save(recap);
  return { id: recap.id, note, clips: recap.narration?.clips.length ?? 0, characters: recap.narration?.characters ?? 0, duration: recap.timeline?.duration ?? 0 };
}

export function narrationRoutes(options: NarrationRouteOptions): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const running = new Set<string>();
  return async (req, res) => {
    const match = NARRATION_PATH.exec(new URL(req.url ?? "/", "http://recapp.local").pathname);
    if (!match || req.method !== "POST") return false;
    const verdict = options.access.localOnly(req);
    if (!verdict.allowed) return reply(res, verdict.status, { error: verdict.message });
    const id = match[1] ?? "";
    const recap = options.store.get(id);
    if (!recap) return reply(res, 404, { error: "No such recap" });
    if (options.preparing(id)) return reply(res, 409, { error: "The recap is still being prepared" });
    if (running.has(id)) return reply(res, 409, { error: "The narration of this recap is already being made" });
    if (!recap.presentation || !recap.timeline) return reply(res, 409, { error: "The recap has no show to narrate" });
    running.add(id);
    try {
      const provider = options.provider ? await options.provider() : undefined;
      const done = await renarrate(recap, (updated) => options.store.save(updated), { provider, home: options.home });
      return reply(res, 200, done);
    } catch (error) {
      return reply(res, 500, { error: error instanceof Error ? error.message : String(error) });
    } finally {
      running.delete(id);
    }
  };
}
