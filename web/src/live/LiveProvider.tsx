import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SignIn } from "../../../src/signin.js";
import type { LiveStatus } from "../../../src/live/status.js";
import { stepsOf } from "../../../src/live-stage/target.js";
import { replaySteps } from "../../../src/live/replay.js";
import type { FrameStep } from "../../../src/live-stage/embed.js";
import type { RecapStatus, RecapView } from "../../../src/recap.js";
import { useReturnPoint } from "../player/ReturnToShow";
import { useShowControls } from "../player/ShowProvider";
import { LiveEngine } from "./engine";
import { hasLivePage } from "./page";

export type LiveView = "show" | "live";

export interface LiveControls {
  status: LiveStatus | null;
  view: LiveView;
  reason: string | null;
  showLive(): void;
  showSnapshots(): void;
}

const EngineContext = createContext<LiveEngine | null>(null);
const LiveContext = createContext<LiveControls | null>(null);
const READY_POLL_MS = 3000;

export function useLive(): LiveControls | null {
  return useContext(LiveContext);
}

export function useLiveEngine(): LiveEngine | null {
  return useContext(EngineContext);
}

function noSubscription(): () => void {
  return () => {};
}

function noStatus(): LiveStatus | null {
  return null;
}

export function useLiveStatus(engine: LiveEngine | null): LiveStatus | null {
  return useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getStatus ?? noStatus);
}

function useRecapStatus(recapId: string | null): RecapStatus | null {
  const [status, setStatus] = useState<{ id: string; status: RecapStatus } | null>(null);
  useEffect(() => {
    if (recapId === null) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const controller = new AbortController();
    const later = () => {
      if (!controller.signal.aborted) timer = setTimeout(check, READY_POLL_MS);
    };
    const check = async (): Promise<void> => {
      timer = null;
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/recaps/${encodeURIComponent(recapId)}`, { cache: "no-store", signal: controller.signal });
        const recap = response.ok ? ((await response.json()) as Pick<RecapView, "status">) : null;
        if (recap) setStatus({ id: recapId, status: recap.status });
        if (recap?.status !== "preparing") return;
      } catch {
        if (controller.signal.aborted) return;
      }
      later();
    };
    const onVisible = () => {
      if (timer === null && document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    void check();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [recapId]);
  return status?.id === recapId ? status.status : null;
}

function useEngine(recapId: string | null, signIn: SignIn | null): LiveEngine | null {
  const [engine, setEngine] = useState<LiveEngine | null>(null);
  const recorded = useRef(signIn);
  recorded.current = signIn;
  useEffect(() => {
    if (recapId === null) {
      setEngine(null);
      return;
    }
    const created = new LiveEngine(recapId, recorded.current);
    setEngine(created);
    created.start();
    return () => created.destroy();
  }, [recapId]);
  return engine?.recapId === recapId ? engine : null;
}

interface LiveProviderProps {
  recap: Pick<RecapView, "id" | "snapshots" | "presentation" | "signIn"> | null;
  children: ReactNode;
}

export const LiveProvider = memo(function LiveProvider({ recap, children }: LiveProviderProps) {
  const withPage = recap !== null && hasLivePage(recap) ? recap.id : null;
  const ready = useRecapStatus(withPage) === "ready";
  const engine = useEngine(ready ? withPage : null, recap?.signIn ?? null);
  const status = useLiveStatus(engine);
  const framed = useSyncExternalStore(engine?.embed.subscribe ?? noSubscription, () => engine?.embed.getState().control ?? false);
  const reason = useSyncExternalStore(engine?.embed.subscribe ?? noSubscription, () => {
    const state = engine?.embed.getState();
    return state && !state.control && !state.waiting ? state.ended : null;
  });
  const controls = useShowControls();
  const player = controls?.player ?? null;
  const show = controls?.show ?? null;
  const point = useReturnPoint();
  const steps = useMemo(() => (recap?.presentation ? stepsOf(recap.snapshots, recap.presentation) : []), [recap]);
  const beats = useMemo<FrameStep[] | null>(() => {
    if (!recap?.presentation) return null;
    try {
      const urls = new Map(recap.snapshots.map((snapshot) => [snapshot.id, snapshot.url]));
      return replaySteps(recap.presentation, recap.snapshots).map((step) => ({ ...step, url: urls.get(step.snapshotId) ?? "" }));
    } catch {
      return null;
    }
  }, [recap]);

  useEffect(() => {
    if (!engine || !player || !show || !point) return;
    return engine.attach(player, show, steps, point, beats);
  }, [engine, player, show, steps, point, beats]);

  const live = useMemo<LiveControls | null>(
    () =>
      engine && {
        status,
        view: framed ? "live" : "show",
        reason,
        showLive: () => engine.showLive(),
        showSnapshots: () => engine.showSnapshots(),
      },
    [engine, status, framed, reason],
  );

  return (
    <EngineContext.Provider value={engine}>
      <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
    </EngineContext.Provider>
  );
});
