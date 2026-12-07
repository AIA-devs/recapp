import { createContext, useContext, useMemo, type ReactNode } from "react";
import { countBelow, familyOf, type Family } from "../../../src/player/family.js";
import { diveOf, type RecapSummary, type RecapView } from "../../../src/recap.js";
import { usePolled } from "../api";
import { useConversation } from "../ask/ConversationProvider";
import type { StartedRecap } from "./started";

const POLL_MS = 3000;
const NOTHING_STARTED: readonly StartedRecap[] = [];

export interface ParentLink {
  id: string;
  time: number;
  title: string | null;
}

export interface RecapsValue {
  state: "loading" | "ready" | "missing";
  family: Family | null;
  below: number;
  parent: ParentLink | null;
  find(id: string): RecapSummary | null;
}

const RecapsContext = createContext<RecapsValue | null>(null);

export function useRecaps(): RecapsValue | null {
  return useContext(RecapsContext);
}

function preparing(started: StartedRecap): RecapSummary {
  return {
    id: started.id,
    createdAt: new Date().toISOString(),
    agent: "",
    cwd: "",
    title: null,
    focus: null,
    status: "preparing",
    durationMs: null,
    stage: null,
    parent: started.parent,
    anchor: started.anchor,
    asked: started.asked,
  };
}

export function RecapsProvider({ recap, children }: { recap: RecapView; children: ReactNode }) {
  const loaded = usePolled<RecapSummary[]>("/api/recaps", POLL_MS);
  const started = useConversation()?.started ?? NOTHING_STARTED;
  const listed = loaded.state === "ready" ? loaded.data : null;
  const recaps = useMemo(() => {
    if (!listed) return null;
    const known = new Set(listed.map((one) => one.id));
    const coming = started.filter((one) => !known.has(one.id)).map(preparing);
    return coming.length === 0 ? listed : [...listed, ...coming];
  }, [listed, started]);
  const family = useMemo(() => (recaps ? familyOf(recaps, recap.id) : null), [recaps, recap.id]);
  const dive = diveOf(recap.scope);
  const parentId = dive?.parent ?? null;
  const parentTime = dive?.anchor.time ?? 0;
  const parentTitle = (parentId !== null ? recaps?.find((one) => one.id === parentId)?.title : null) ?? dive?.parentTitle ?? null;

  const value = useMemo<RecapsValue>(
    () => ({
      state: loaded.state,
      family,
      below: family ? countBelow(family.current) : 0,
      parent: parentId !== null ? { id: parentId, time: parentTime, title: parentTitle } : null,
      find: (id) => recaps?.find((one) => one.id === id) ?? null,
    }),
    [loaded.state, family, parentId, parentTime, parentTitle, recaps],
  );

  return <RecapsContext.Provider value={value}>{children}</RecapsContext.Provider>;
}
