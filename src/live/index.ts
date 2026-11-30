import type { Server } from "node:http";
import type { EmbedStarter } from "../embed/index.js";
import type { Beat } from "../presentation.js";
import { signInSessions } from "../signin-store.js";
import type { RecapStore } from "../store.js";
import type { Gate } from "./access.js";
import { attachLive } from "./routes.js";
import { IDLE_MS, LiveSession } from "./session.js";
import type { LiveStatus } from "./status.js";

export type { LiveStatus } from "./status.js";

export interface LivePage {
  status(): LiveStatus;
  restore(snapshotId: number): Promise<void>;
  act(beat: Beat): Promise<{ url: string; status: number | null }>;
  look(): Promise<{ url: string; title: string; aria: string; note?: string }>;
  screenshot(): Promise<Buffer>;
}

function idleMs(): number {
  const given = Number(process.env.RECAPP_LIVE_IDLE_MS);
  return Number.isFinite(given) && given > 0 ? given : IDLE_MS;
}

class LiveSessions {
  private readonly sessions = new Map<string, LiveSession>();
  private closed = false;

  constructor(
    private readonly store: RecapStore,
    private readonly embed?: EmbedStarter,
  ) {}

  hasPage(recapId: string): boolean {
    const recap = this.store.get(recapId);
    return recap !== null && (recap.snapshots.length > 0 || Boolean(recap.signIn)) && (recap.brief?.run.url ?? "") !== "";
  }

  find(recapId: string): LiveSession | null {
    const known = this.sessions.get(recapId);
    if (known) return known;
    if (this.closed || !this.store.get(recapId)) return null;
    const session = new LiveSession(this.store.dirFor(recapId), () => this.store.get(recapId), { idleMs: idleMs(), embed: this.embed, sessions: signInSessions() });
    this.sessions.set(recapId, session);
    return session;
  }

  async close(): Promise<void> {
    this.closed = true;
    await Promise.allSettled([...this.sessions.values()].map((session) => session.close()));
  }
}

let sessions: LiveSessions | null = null;
let detach: (() => void) | null = null;

export function registerLiveRoutes(server: Server, store: RecapStore, gate: Gate, embed?: EmbedStarter): void {
  sessions = new LiveSessions(store, embed);
  detach = attachLive(server, sessions, gate);
}

export async function sleepLive(recapId: string): Promise<void> {
  await sessions?.find(recapId)?.sleep();
}

export async function closeAllLive(): Promise<void> {
  detach?.();
  await sessions?.close();
}

export class NoLivePage extends Error {}

export function findLivePage(recapId: string): LivePage | null {
  if (!sessions?.hasPage(recapId)) return null;
  const session = sessions.find(recapId);
  if (!session) return null;
  return {
    status: () => session.status(),
    restore: (snapshotId) => session.copyRestore(snapshotId),
    act: (beat) => session.copyAct(beat),
    look: () => session.copyLook(),
    screenshot: () => session.copyPicture(),
  };
}

export function livePage(recapId: string): LivePage {
  if (!sessions) throw new NoLivePage("The live pages are not available: the RECAPP process has not registered them");
  const page = findLivePage(recapId);
  if (!page) throw new NoLivePage(`Recap ${recapId} has no live page: it is unknown, or its show has no browser steps or no address to open`);
  return page;
}
