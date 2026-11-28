import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SceneFrame } from "../../../src/player/frame.js";
import { pointWith, visualMove, type PointingResult } from "../../../src/player/visual.js";
import { loadLibrary, type MountedVisual } from "./library";
import { useShowControls } from "./ShowProvider";
import { useScheme } from "./useScheme";

type DrawState = "loading" | "drawn" | "failed";

function guarded(action: () => void): boolean {
  try {
    action();
    return true;
  } catch {
    return false;
  }
}

function noSubscription(): () => void {
  return () => {};
}

function nothing(): null {
  return null;
}

function FailedVisual() {
  return (
    <figure className="visual" data-testid="visual" data-state="failed">
      <p className="visual-note">The visual could not be drawn.</p>
    </figure>
  );
}

export class VisualBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <FailedVisual /> : this.props.children;
  }
}

export function VisualView({ scene, time, playing }: { scene: SceneFrame; time: number; playing: boolean }) {
  const controls = useShowControls();
  const scheme = useScheme();
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedVisual | null>(null);
  const shown = useRef(-1);
  const lastTime = useRef<number | null>(null);
  const wasPlaying = useRef(false);
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const [state, setState] = useState<DrawState>("loading");
  const [step, setStep] = useState(-1);
  const { pointIndex } = scene;
  const pointer = controls?.pointer ?? null;
  const pointing = useSyncExternalStore(pointer?.subscribe ?? noSubscription, pointer?.get ?? nothing);
  const pointed = pointing && pointing.pointIndex === pointIndex ? pointing : null;
  const pointedSerial = useRef<number | null>(null);
  const visual = scene.scene.visual;

  const fail = () => {
    const drawn = mounted.current;
    mounted.current = null;
    if (drawn) guarded(() => drawn.destroy());
    setState("failed");
  };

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
          pointedSerial.current = null;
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
      for (const stop of stops) guarded(stop);
      const drawn = mounted.current;
      mounted.current = null;
      if (drawn) guarded(() => drawn.destroy());
      controlsRef.current?.selection.clear(pointIndex);
    };
  }, [visual, pointIndex]);

  useEffect(() => {
    const drawn = mounted.current;
    if (drawn && !guarded(() => drawn.viz.setTheme(scheme))) fail();
  }, [scheme, state]);

  useEffect(() => {
    const drawn = mounted.current;
    if (!drawn || state !== "drawn") return;
    const sought = !playing && lastTime.current !== null && lastTime.current !== time;
    const resumed = playing && !wasPlaying.current;
    lastTime.current = time;
    wasPlaying.current = playing;
    const move = visualMove(shown.current, scene, time, playing, sought, resumed);
    const worked = guarded(() => {
      if (move) {
        if (move.step !== shown.current) controlsRef.current?.selection.clear(pointIndex);
        if (move.animate || playing) drawn.goTo(move.step, { animate: move.animate });
        else drawn.viz.seek(move.step, move.step < 0 ? 0 : (scene.scene.stepMs[move.step] ?? 0));
        shown.current = move.step;
        setStep(drawn.viz.step);
      }
      if (playing && drawn.viz.paused) drawn.viz.resume();
      else if (!playing && !drawn.viz.paused) drawn.viz.pause();
    });
    if (!worked) fail();
  }, [scene, time, playing, state, pointIndex]);

  useEffect(() => {
    if (state === "failed") {
      if (pointed) pointer?.report(pointed.serial, { drawn: false, applied: [], skipped: [] });
      return;
    }
    const drawn = mounted.current;
    if (!drawn || state !== "drawn") return;
    if (!pointed) {
      if (pointedSerial.current === null) return;
      pointedSerial.current = null;
      if (!guarded(() => drawn.viz.clearPoint())) fail();
      return;
    }
    if (pointedSerial.current === pointed.serial) return;
    const replaces = pointedSerial.current !== null;
    pointedSerial.current = pointed.serial;
    let result: PointingResult | null = null;
    if (!guarded(() => (result = pointWith(drawn.viz, pointed, replaces)))) return fail();
    if (result) pointer?.report(pointed.serial, result);
  }, [pointed, pointer, state]);

  return (
    <figure className="visual" data-testid="visual" data-state={state} data-step={step} data-point={pointIndex} data-template={visual.template} data-pointed={pointed ? pointed.ids.join(" ") : undefined}>
      <div className="visual-canvas" ref={container} />
      {state === "failed" && <p className="visual-note">The visual could not be drawn.</p>}
    </figure>
  );
}
