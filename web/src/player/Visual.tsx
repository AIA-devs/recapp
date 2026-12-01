import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SceneFrame } from "../../../src/player/frame.js";
import { linkedPoint } from "../../../src/player/cues.js";
import { DiagramTouch, type TouchEffect } from "../../../src/player/diagramTouch.js";
import { placeReportOf, pointWith, selectionReportOf, visualMove, type PointingResult } from "../../../src/player/visual.js";
import { useVoice } from "../voice/VoiceProvider";
import { takeAhead } from "./aheadVisual";
import { loadLibrary, type LibrarySelection, type MountedVisual } from "./library";
import { useReturnPoint } from "./ReturnToShow";
import { useShowControls } from "./ShowProvider";
import { turnHub } from "./turnHub";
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
  const point = useReturnPoint();
  const voice = useVoice();
  const scheme = useScheme();
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedVisual | null>(null);
  const shown = useRef(-1);
  const lastTime = useRef<number | null>(null);
  const wasPlaying = useRef(false);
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

  const run = (effects: TouchEffect[]) => {
    for (const effect of effects) {
      if (effect.type === "leave") {
        const player = controlsRef.current?.player;
        if (!player) continue;
        if (pointRef.current) pointRef.current.leave(player.getState().time);
        else player.pause();
      } else if (effect.type === "say") {
        if (!turnHub.quietGuide) guideRef.current?.say(effect.text, effect.pointIndex, effect.target);
      } else {
        const drawn = mounted.current;
        const back = () => {
          if (!drawn) return;
          drawn.viz.open?.(null);
          drawn.viz.clearSelection?.();
          drawn.viz.clearPoint();
          drawn.goTo(shown.current, { animate: false });
        };
        if (drawn && !guarded(back)) fail();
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
    let host: HTMLElement | null = null;
    loadLibrary().then(
      (library) => {
        if (!current || !element || !shared) return;
        try {
          let watched: DiagramTouch | null = null;
          const act = (effects: () => TouchEffect[]) => {
            if (watched) runRef.current(effects());
          };
          const onSelect = (selected: LibrarySelection) => {
            const target = linkedPoint(shared.show.points[pointIndex]?.links, selected.id);
            if (target !== null) {
              shared.selection.clear(pointIndex);
              shared.player.playPoint(target);
              return;
            }
            act(() => watched?.onPicked({ id: selected.id, label: selected.label, type: selected.type, text: selected.text }, selectionReportOf(selected.payload)?.openPath ?? []) ?? []);
          };
          const taken = takeAhead(visual, pointIndex, onSelect);
          if (taken) element.appendChild((host = taken.host));
          const created = taken?.mounted ?? library.mount(element, visual, { theme: schemeRef.current, fullLength: true, onSelect });
          const viz = created.viz;
          watched = new DiagramTouch(pointIndex, shared.selection, shared.place, typeof viz.getPlace === "function");
          touch.current = watched;
          mounted.current = created;
          pointedSerial.current = null;
          shown.current = -1;
          lastTime.current = null;
          stops.push(
            viz.on("select", (payload) => act(() => watched?.onSelection(selectionReportOf(payload)) ?? [])),
            shared.selection.subscribe(() => {
              if (shared.selection.at(pointIndex) !== null) return;
              guarded(() => {
                if ((selectionReportOf(viz.getSelection?.() ?? null)?.items.length ?? 0) > 0) viz.clearSelection?.();
              });
            }),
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
      host?.remove();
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
    const resumed = playing && !wasPlaying.current;
    lastTime.current = time;
    wasPlaying.current = playing;
    const move = visualMove(shown.current, scene, time, playing, sought, resumed);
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
    const act = () => (result = pointWith(drawn.viz, pointed, replaces));
    const watched = touch.current;
    const agent = [pointed.ids.length === 1 ? pointed.ids[0] : undefined, pointed.within ?? undefined].filter((id): id is string => id !== undefined);
    if (!guarded(() => (watched ? runRef.current(watched.agentShows(agent, act)) : act()))) return fail();
    if (pointed.close && drawn.viz.step !== shown.current) {
      shown.current = drawn.viz.step;
      setStep(drawn.viz.step);
    }
    if (result) pointer?.report(pointed.serial, result);
  }, [pointed, pointer, state]);

  return (
    <figure className="visual" data-testid="visual" data-state={state} data-step={step} data-point={pointIndex} data-template={visual.template} data-pointed={pointed ? pointed.ids.join(" ") : undefined}>
      <div className="visual-canvas" ref={container} />
      {scene.scene.illustrative && state !== "failed" && (
        <span className="visual-example" data-testid="visual-example" title="Example data made up to show how it works, not measured">
          example
        </span>
      )}
      {state === "failed" && <p className="visual-note">The visual could not be drawn.</p>}
    </figure>
  );
}
