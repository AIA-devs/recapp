import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import type { SceneFrame } from "../../../src/player/frame.js";
import { DiagramTouch, type TouchEffect } from "../../../src/player/diagramTouch.js";
import { placeReportOf, selectionReportOf, visualMove } from "../../../src/player/visual.js";
import { useVoice } from "../voice/VoiceProvider";
import { loadLibrary, type MountedVisual } from "./library";
import { useReturnPoint } from "./ReturnToShow";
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
  const point = useReturnPoint();
  const voice = useVoice();
  const scheme = useScheme();
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedVisual | null>(null);
  const shown = useRef(-1);
  const lastTime = useRef<number | null>(null);
  const controlsRef = useRef(controls);
  controlsRef.current = controls;
  const pointRef = useRef(point);
  pointRef.current = point;
  const guideRef = useRef(voice?.guide ?? null);
  guideRef.current = voice?.guide ?? null;
  const engineRef = useRef(voice?.engine ?? null);
  engineRef.current = voice?.engine ?? null;
  const touch = useRef<DiagramTouch | null>(null);
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const [state, setState] = useState<DrawState>("loading");
  const [step, setStep] = useState(-1);
  const { pointIndex } = scene;
  const visual = scene.scene.visual;

  const fail = () => {
    const drawn = mounted.current;
    mounted.current = null;
    if (drawn) guarded(() => drawn.destroy());
    setState("failed");
  };

  const run = (effects: TouchEffect[]) => {
    for (const effect of effects) {
      if (effect.type === "leave") {
        const player = controlsRef.current?.player;
        if (!player) continue;
        if (pointRef.current) pointRef.current.leave(player.getState().time);
        else player.pause();
      } else if (effect.type === "say") {
        guideRef.current?.say(effect.text, effect.pointIndex, effect.target);
      } else {
        const drawn = mounted.current;
        if (drawn && !guarded(() => drawn.goTo(shown.current, { animate: false }))) fail();
      }
    }
  };
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    let current = true;
    const stops: (() => void)[] = [];
    const element = container.current;
    const shared = controlsRef.current;
    loadLibrary().then(
      (library) => {
        if (!current || !element || !shared) return;
        try {
          let watched: DiagramTouch | null = null;
          const act = (effects: () => TouchEffect[]) => {
            if (watched) runRef.current(effects());
          };
          const created = library.mount(element, visual, {
            theme: schemeRef.current,
            fullLength: true,
            onSelect: (selected) =>
              act(() => watched?.onPicked({ id: selected.id, label: selected.label, type: selected.type, text: selected.text }, selectionReportOf(selected.payload)?.openPath ?? []) ?? []),
          });
          const viz = created.viz;
          watched = new DiagramTouch(pointIndex, shared.selection, shared.place, typeof viz.getPlace === "function");
          touch.current = watched;
          mounted.current = created;
          shown.current = -1;
          lastTime.current = null;
          stops.push(
            viz.on("select", (payload) => act(() => watched?.onSelection(selectionReportOf(payload)) ?? [])),
            viz.on("interact", (payload) => {
              controlsRef.current?.player.pause();
              engineRef.current?.dispatch({ type: "stay" });
              const kind = (payload as { kind?: unknown } | null)?.kind;
              act(() => watched?.onInteract(typeof kind === "string" ? kind : "", selectionReportOf(viz.getSelection?.() ?? null)) ?? []);
            }),
          );
          if (watched.placeKnown) {
            stops.push(viz.on("place", (payload) => act(() => watched?.onPlace(placeReportOf(payload)) ?? [])));
            act(() => watched?.onPlace(placeReportOf(viz.getPlace?.() ?? null)) ?? []);
          }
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
      touch.current?.dispose();
      touch.current = null;
      shared?.selection.clear(pointIndex);
      shared?.place.clear(pointIndex);
    };
  }, [visual, pointIndex]);

  const player = controls?.player ?? null;
  useEffect(() => {
    if (!player) return;
    let away = point?.get() ?? null;
    const goneOn = (back: boolean) => {
      if (touch.current) runRef.current(touch.current.onShowOn(back));
    };
    const stops = [
      player.subscribe(() => {
        if (player.getState().status === "playing") goneOn(false);
      }),
    ];
    if (point) {
      stops.push(
        point.subscribe(() => {
          const now = point.get();
          if (away !== null && now === null) goneOn(true);
          away = now;
        }),
      );
    }
    return () => {
      for (const stop of stops) stop();
    };
  }, [player, point]);

  useEffect(() => {
    const drawn = mounted.current;
    if (drawn && !guarded(() => drawn.viz.setTheme(scheme))) fail();
  }, [scheme, state]);

  useEffect(() => {
    const drawn = mounted.current;
    if (!drawn || state !== "drawn") return;
    const sought = !playing && lastTime.current !== null && lastTime.current !== time;
    lastTime.current = time;
    const move = visualMove(shown.current, scene, time, playing, sought);
    const worked = guarded(() => {
      if (move) {
        if (move.step !== shown.current) touch.current?.onStep();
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

  return (
    <figure className="visual" data-testid="visual" data-state={state} data-step={step} data-point={pointIndex} data-template={visual.template}>
      <div className="visual-canvas" ref={container} />
      {state === "failed" && <p className="visual-note">The visual could not be drawn.</p>}
    </figure>
  );
}
