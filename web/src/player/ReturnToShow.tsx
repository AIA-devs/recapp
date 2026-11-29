import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { resumeOnPage } from "../../../src/live-stage/embed.js";
import { resumeMoment } from "../../../src/player/resume.js";
import { ReturnPoint } from "../../../src/player/returnPoint.js";
import { clock } from "../format";
import { keepFocus } from "./focus";
import { Icon } from "../Icon";
import { useShowControls } from "./ShowProvider";
import { turnHub } from "./turnHub";
import { useStagedTime } from "./Staged";

export interface ReturnToShow {
  at: number | null;
  leave(time: number): void;
  seek(time: number): void;
  back(): void;
}

const ReturnContext = createContext<ReturnPoint | null>(null);

function storageKey(recapId: string): string {
  return `recapp:return:${recapId}`;
}

function stored(recapId: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(recapId));
    const value = Number(raw);
    return raw !== null && raw !== "" && Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

function store(recapId: string, at: number | null): void {
  try {
    if (at === null) window.sessionStorage.removeItem(storageKey(recapId));
    else window.sessionStorage.setItem(storageKey(recapId), String(Math.round(at)));
  } catch {
    return;
  }
}

export function ReturnProvider({ recapId, live = false, children }: { recapId: string; live?: boolean; children: ReactNode }) {
  const controls = useShowControls();
  const player = controls?.player ?? null;
  const show = controls?.show ?? null;
  const [point, setPoint] = useState<ReturnPoint | null>(null);

  useEffect(() => {
    if (!player || !show) {
      setPoint(null);
      return;
    }
    const created = new ReturnPoint(player, stored(recapId), (time) => turnHub.resumeAt?.(time) ?? (live ? resumeOnPage(show, time, resumeMoment(show, time)) : resumeMoment(show, time)));
    const stop = created.subscribe(() => store(recapId, created.get()));
    setPoint(created);
    return () => {
      stop();
      created.destroy();
    };
  }, [player, show, recapId, live]);

  return <ReturnContext.Provider value={point}>{children}</ReturnContext.Provider>;
}

export function useReturnPoint(): ReturnPoint | null {
  return useContext(ReturnContext);
}

function noSubscription(): () => void {
  return () => {};
}

function nothing(): null {
  return null;
}

export function useReturnToShow(): ReturnToShow | null {
  const point = useContext(ReturnContext);
  const at = useSyncExternalStore(point?.subscribe ?? noSubscription, point?.get ?? nothing);
  return useMemo(
    () =>
      point && {
        at,
        leave: (time: number) => point.leave(time),
        seek: (time: number) => point.seek(time),
        back: () => point.back(),
      },
    [point, at],
  );
}

export function BackToShowButton({ hidden = false }: { hidden?: boolean }) {
  const back = useReturnToShow();
  const shown = useStagedTime();
  if (!back || back.at === null || hidden) return null;
  return (
    <button type="button" className="button button-primary back-to-show" data-testid="back-to-show" onMouseDown={keepFocus} onClick={back.back}>
      <Icon name="play" />
      <span className="continue-text">Back to the show at {clock(shown(back.at))}</span>
    </button>
  );
}
