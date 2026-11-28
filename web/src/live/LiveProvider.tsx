import { createContext, memo, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { LiveStatus } from "../../../src/live/status.js";
import { INITIAL_STAGE, type StageMode, type StageState } from "../../../src/live-stage/machine.js";
import type { PlayerController } from "../../../src/player/controller.js";
import type { Show } from "../../../src/player/frame.js";
import type { RecapView } from "../../../src/recap.js";
import { LiveEngine } from "./engine";

export interface LiveControls {
  status: LiveStatus | null;
  connected: boolean;
  view: StageMode;
  showLive(): void;
  showSnapshots(): void;
}

const EngineContext = createContext<LiveEngine | null>(null);
const LiveContext = createContext<LiveControls | null>(null);

export function useLive(): LiveControls | null {
  return useContext(LiveContext);
}

export function useLiveEngine(): LiveEngine | null {
  return useContext(EngineContext);
}

function noSubscription(): () => void {
  return () => {};
}

export function useStage(engine: LiveEngine | null): StageState {
  return useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getState ?? (() => INITIAL_STAGE));
}

function useEngine(recapId: string | null): LiveEngine | null {
  const [engine, setEngine] = useState<LiveEngine | null>(null);
  useEffect(() => {
    if (recapId === null) {
      setEngine(null);
      return;
    }
    const created = new LiveEngine(recapId);
    setEngine(created);
    return () => created.destroy();
  }, [recapId]);
  return engine?.recapId === recapId ? engine : null;
}

interface LiveProviderProps {
  recap: Pick<RecapView, "id" | "snapshots"> | null;
  player: PlayerController | null;
  show: Show | null;
  children: ReactNode;
}

export const LiveProvider = memo(function LiveProvider({ recap, player, show, children }: LiveProviderProps) {
  const engine = useEngine(recap && recap.snapshots.length > 0 ? recap.id : null);
  const stage = useStage(engine);

  useEffect(() => {
    if (!engine || !player || !show) return;
    return engine.attach(player, show);
  }, [engine, player, show]);

  const live = useMemo<LiveControls | null>(
    () =>
      engine && {
        status: stage.status,
        connected: stage.connected,
        view: stage.mode,
        showLive: () => engine.dispatch({ type: "showLive" }),
        showSnapshots: () => engine.dispatch({ type: "showSnapshots" }),
      },
    [engine, stage.status, stage.connected, stage.mode],
  );

  return (
    <EngineContext.Provider value={engine}>
      <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
    </EngineContext.Provider>
  );
});
