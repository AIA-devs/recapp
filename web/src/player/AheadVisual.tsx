import { useEffect, useRef } from "react";
import { aheadScene, keepAhead } from "../../../src/player/ahead.js";
import type { Show, StageLayout } from "../../../src/player/frame.js";
import { aheadPoint, dropAhead, mountAhead } from "./aheadVisual";
import { loadLibrary } from "./library";
import { StageAhead } from "./Stage";
import { useScheme } from "./useScheme";

const IDLE_WAIT_MS = 200;

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(run, { timeout: IDLE_WAIT_MS });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, 0);
  return () => window.clearTimeout(handle);
}

export function AheadVisual({ show, time }: { show: Show; time: number }) {
  const scheme = useScheme();
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const holder = useRef<HTMLDivElement>(null);
  const target = aheadScene(show, time);
  const layout = useRef<StageLayout>("diagram");
  if (target) layout.current = target.layout;
  const wanted = target?.pointIndex ?? null;
  const visual = target?.visual ?? null;
  const kept = aheadPoint();
  const keep = kept === null || keepAhead(show, kept, time);

  useEffect(() => {
    if (!keep) dropAhead();
  }, [keep]);

  useEffect(() => {
    if (wanted === null || !visual || aheadPoint() === wanted) return;
    let live = true;
    const cancel = whenIdle(() => {
      void loadLibrary().then(
        (library) => {
          if (live && holder.current) mountAhead(library, holder.current, visual, wanted, schemeRef.current);
        },
        () => {},
      );
    });
    return () => {
      live = false;
      cancel();
    };
  }, [wanted, visual]);

  useEffect(() => dropAhead, [show]);

  if (wanted === null && kept === null) return null;
  return (
    <StageAhead layout={layout.current}>
      <figure className="visual">
        <div className="visual-canvas" ref={holder} />
      </figure>
    </StageAhead>
  );
}
