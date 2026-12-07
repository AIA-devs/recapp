import type { UserRequest } from "../agents/types.js";
import type { BriefItem, Choice, EarlierRecap, Recap } from "../recap.js";
import type { Stage } from "./index.js";

export const CHOICE_WAIT_MS = 60_000;
export const AWAY_MS = 10_000;
const CHECK_MS = 250;

export interface ChoiceTiming {
  waitMs: number;
  awayMs: number;
  checkMs: number;
}

const seen = new Map<string, number>();

export function viewed(recapId: string, at = Date.now()): void {
  seen.set(recapId, at);
}

export function watched(recapId: string, now = Date.now(), awayMs = AWAY_MS): boolean {
  const last = seen.get(recapId);
  return last !== undefined && now - last <= awayMs;
}

export function earlierRecap(recaps: readonly Recap[], recap: Pick<Recap, "id" | "createdAt" | "session">): EarlierRecap | null {
  const found = recaps
    .filter((other) => other.id !== recap.id && other.createdAt < recap.createdAt && other.presentation !== null && other.scope?.kind !== "focus" && other.scope?.kind !== "dive")
    .filter((other) => other.session.agent === recap.session.agent && other.session.sessionId === recap.session.sessionId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return found ? { id: found.id, createdAt: found.createdAt } : null;
}

export function firstAfter(requests: readonly UserRequest[], at: string): number | null {
  const since = Date.parse(at);
  if (!Number.isFinite(since)) return null;
  const found = requests.find((request) => request.timestamp !== null && Date.parse(request.timestamp) > since);
  return found ? found.index : null;
}

export function earlierItems(items: readonly BriefItem[], from: number | null): number[] {
  if (from === null) return [];
  return items.flatMap((item, index) => (item.sourceMessages.length > 0 && item.sourceMessages.every((message) => message < from) ? [index] : []));
}

export function defaultTicks(count: number, earlier: readonly number[]): number[] {
  const all = [...Array(count).keys()];
  if (earlier.length === 0 || earlier.length >= count) return all;
  return all.filter((index) => !earlier.includes(index));
}

export function narrow(recap: Recap, ticked: readonly number[], earlier: readonly number[]): void {
  const brief = recap.brief;
  if (!brief) return;
  const keep = new Set(ticked);
  if (keep.size === 0 || brief.items.every((_, index) => keep.has(index))) return;
  const left = brief.items.flatMap((_, index) => (keep.has(index) ? [] : [index]));
  const kept = brief.items.filter((_, index) => keep.has(index));
  const since = earlier.length > 0 && left.length === earlier.length && left.every((index) => earlier.includes(index));
  recap.scope = { kind: "items", kept: kept.map((item) => item.request), left: left.map((index) => brief.items[index]?.request ?? ""), since };
  recap.brief = { ...brief, items: kept };
}

function covered(recap: Recap): string {
  const scope = recap.scope;
  if (scope?.kind !== "items") return "everything";
  const count = `${scope.kept.length} of ${scope.kept.length + scope.left.length} items`;
  return scope.since ? `what happened since the last recap, ${count}` : count;
}

export class ChoiceRefused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function choose(recap: Recap, body: unknown): Choice {
  const choice = recap.choice;
  if (!choice || choice.done) throw new ChoiceRefused(409, "The recap is not waiting for a choice now");
  const count = recap.brief?.items.length ?? 0;
  const asked = (typeof body === "object" && body !== null ? body : {}) as { ticked?: unknown; done?: unknown };
  const ticked = asked.ticked;
  if (!Array.isArray(ticked) || !ticked.every((index) => Number.isInteger(index) && index >= 0 && index < count)) {
    throw new ChoiceRefused(400, `"ticked" must list the items to cover, by their numbers from 0 to ${count - 1}`);
  }
  if (asked.done !== undefined && typeof asked.done !== "boolean") throw new ChoiceRefused(400, '"done" must be true or false');
  const unique = [...new Set(ticked as number[])].sort((a, b) => a - b);
  if (asked.done === true && unique.length === 0) throw new ChoiceRefused(400, "Tick at least one item");
  choice.ticked = unique;
  choice.done = asked.done === true;
  return choice;
}

type Ending = "chosen" | "time" | "away";

async function settled(recap: Recap, deadline: number, timing: ChoiceTiming, signal?: AbortSignal): Promise<Ending> {
  while (true) {
    if (signal?.aborted) throw new Error("The choice was stopped");
    if (recap.choice?.done) return "chosen";
    if (Date.now() >= deadline) return "time";
    if (!watched(recap.id, Date.now(), timing.awayMs)) return "away";
    await new Promise((done) => setTimeout(done, timing.checkMs));
  }
}

const ENDINGS: Record<Ending, string> = {
  chosen: "As you chose, it covers",
  time: "Nobody chose in time, so it covers what was ticked:",
  away: "The page was closed, so it covers what was ticked:",
};

export function choiceStage(timing: ChoiceTiming = { waitMs: CHOICE_WAIT_MS, awayMs: AWAY_MS, checkMs: CHECK_MS }): Stage {
  return {
    name: "choice",
    after: ["brief"],

    async run(context) {
      const { recap } = context;
      const items = recap.brief?.items ?? [];
      if (recap.scope) return context.note("It covers what was asked for when the recap was started");
      if (items.length < 2) return context.note("The brief has one item, so there is nothing to choose");
      const from = recap.earlier ? firstAfter(recap.requests, recap.earlier.createdAt) : null;
      const earlier = earlierItems(items, from);
      const ticked = defaultTicks(items.length, earlier);
      if (!watched(recap.id, Date.now(), timing.awayMs)) {
        narrow(recap, ticked, earlier);
        return context.note(`Nobody had this page open, so it covers ${covered(recap)}`);
      }
      const deadline = Date.now() + timing.waitMs;
      recap.choice = { ticked, earlier, until: new Date(deadline).toISOString(), done: false };
      await context.note("Waiting for you to choose what the recap covers");
      const ending = await settled(recap, deadline, timing, context.signal);
      const chosen = recap.choice?.ticked ?? [];
      narrow(recap, chosen.length > 0 ? chosen : ticked, earlier);
      recap.choice = null;
      await context.note(`${ENDINGS[ending]} ${covered(recap)}`);
    },
  };
}

export const choice = choiceStage();
