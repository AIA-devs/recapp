import { useEffect, useRef, useState } from "react";
import type { SceneFrame } from "../../../src/player/frame.js";
import { visualMove } from "../../../src/player/visual.js";
import { loadLibrary, type MountedVisual } from "./library";
import { useShowControls } from "./ShowProvider";
import { useScheme } from "./useScheme";

type DrawState = "loading" | "drawn" | "failed";

export function VisualView({ scene, time, playing }: { scene: SceneFrame; time: number; playing: boolean }) {
  const controls = useShowControls();
  const scheme = useScheme();
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedVisual | null>(null);
  const shown = useRef(-1);
  const lastTime = useRef<number | null>(null);
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const [state, setState] = useState<DrawState>("loading");
  const [step, setStep] = useState(-1);
  const { pointIndex } = scene;
  const visual = scene.scene.visual;

  useEffect(() => {
    let current = true;
    const stops: (() => void)[] = [];
    const element = container.current;
    loadLibrary().then(
      (library) => {
        if (!current || !element) return;
        try {
          const created = library.mount(element, visual, {
            theme: schemeRef.current,
            fullLength: true,
            onSelect: (selected) => controlsRef.current?.selection.set(pointIndex, { id: selected.id, label: selected.label, type: selected.type, text: selected.text }),
          });
          mounted.current = created;
          shown.current = -1;
          lastTime.current = null;
          stops.push(
            created.viz.on("select", (payload) => {
              if (payload === null) controlsRef.current?.selection.clear(pointIndex);
            }),
            created.viz.on("interact", () => controlsRef.current?.player.pause()),
          );
          setStep(-1);
          setState("drawn");
        } catch {
          setState("failed");
        }
      },
      () => {
        if (current) setState("failed");
      },
    );
    return () => {
      current = false;
      for (const stop of stops) stop();
      mounted.current?.destroy();
      mounted.current = null;
      controlsRef.current?.selection.clear(pointIndex);
    };
  }, [visual, pointIndex]);

  useEffect(() => {
    mounted.current?.viz.setTheme(scheme);
  }, [scheme, state]);

  useEffect(() => {
    const drawn = mounted.current;
    if (!drawn || state !== "drawn") return;
    const sought = !playing && lastTime.current !== null && lastTime.current !== time;
    lastTime.current = time;
    const move = visualMove(shown.current, scene, time, playing, sought);
    if (move) {
      if (move.animate || playing) drawn.goTo(move.step, { animate: move.animate });
      else drawn.viz.seek(move.step, move.step < 0 ? 0 : (scene.scene.stepMs[move.step] ?? 0));
      shown.current = move.step;
      setStep(drawn.viz.step);
    }
    if (playing && drawn.viz.paused) drawn.viz.resume();
    else if (!playing && !drawn.viz.paused) drawn.viz.pause();
  }, [scene, time, playing, state]);

  return (
    <figure className="visual" data-testid="visual" data-state={state} data-step={step} data-point={pointIndex} data-template={visual.template}>
      <div className="visual-canvas" ref={container} />
      {state === "failed" && <p className="visual-note">The visual could not be drawn.</p>}
    </figure>
  );
}
