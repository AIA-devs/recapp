import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Timeline } from "../../../src/presentation.js";
import { FrameClock } from "../../../src/player/clock.js";
import { PlayerController, type PlayerState } from "../../../src/player/controller.js";
import { frameAt, showOf, StageChoices, type Frame, type Show } from "../../../src/player/frame.js";
import { leadIn } from "../../../src/player/outro.js";
import { actionForKey, runAction, togglesOnSpace, typedInto, type KeyTarget } from "../../../src/player/keys.js";
import { shownPart } from "../../../src/player/prepared.js";
import { queryWithTime, segmentIndexAt, timeFromQuery } from "../../../src/player/timeline.js";
import { VisualPlace, VisualPointer, VisualSelection } from "../../../src/player/visual.js";
import type { RecapView } from "../../../src/recap.js";
import { hasLivePage } from "../live/page";
import { animationFrames } from "./frames";
import { useRecordings, type Recordings } from "./useRecordings";
import { useSnapshots, type SnapshotImages } from "./useSnapshots";
import { takeResume } from "./voiceSwitch";

export interface PlayableRecap extends RecapView {
  presentation: NonNullable<RecapView["presentation"]>;
  timeline: NonNullable<RecapView["timeline"]>;
}

export interface ShowControls {
  recapId: string;
  player: PlayerController;
  show: Show;
  images: SnapshotImages;
  recordings: Recordings;
  selection: VisualSelection;
  place: VisualPlace;
  pointer: VisualPointer;
  stage: StageChoices;
  suspendKeys(): () => void;
  setToggle(toggle: (() => void) | null): void;
}

export interface Moment {
  state: PlayerState;
  frame: Frame;
}

const ControlsContext = createContext<ShowControls | null>(null);
const MomentContext = createContext<Moment | null>(null);

const ADDRESS_EVERY_MS = 500;
const TEXT_FIELDS = /^(INPUT|TEXTAREA|SELECT)$/;
const CONTROLS = "button, a[href], summary, [role='tab'], [role='button']";
const NO_STATE: PlayerState = { time: 0, status: "loading" };

export function isPlayable(recap: RecapView): recap is PlayableRecap {
  return recap.presentation !== null && recap.timeline !== null && recap.timeline.segments.length > 0;
}

function hash(text: string): string {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0).toString(16);
}

export function showKey(recap: PlayableRecap): string {
  return `${recap.id}-${hash(JSON.stringify(shownPart(recap)))}`;
}

export function useShowControls(): ShowControls | null {
  return useContext(ControlsContext);
}

export function useMoment(): Moment | null {
  return useContext(MomentContext);
}

function keyTarget(target: EventTarget | null): KeyTarget {
  if (!(target instanceof HTMLElement)) return "page";
  if (target.isContentEditable || TEXT_FIELDS.test(target.tagName)) return "text";
  return target.closest(CONTROLS) ? "control" : "page";
}

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && typedInto(target.tagName, target.getAttribute("type"), target.isContentEditable);
}

function useController(recapId: string, timeline: Timeline | null, ready: boolean): PlayerController | null {
  const [player, setPlayer] = useState<PlayerController | null>(null);
  const readyNow = useRef(ready);
  readyNow.current = ready;
  const playWhenReady = useRef(false);
  const left = useRef<{ recapId: string; time: number; playing: boolean } | null>(null);

  useEffect(() => {
    if (!timeline) {
      setPlayer(null);
      return;
    }
    const resume = takeResume(recapId, timeline) ?? (left.current?.recapId === recapId ? left.current : null);
    left.current = null;
    playWhenReady.current = resume?.playing ?? false;
    const created = new PlayerController(timeline, new FrameClock(animationFrames()), {
      time: resume ? resume.time : timeFromQuery(window.location.search, timeline),
      loading: !readyNow.current,
    });
    setPlayer(created);
    return () => {
      if (timeline.prepared !== undefined) left.current = { recapId, time: created.getState().time, playing: created.goesOn };
      created.destroy();
    };
  }, [recapId, timeline]);

  useEffect(() => {
    player?.setLoading(!ready);
    if (player && ready && playWhenReady.current) {
      playWhenReady.current = false;
      player.play();
    }
  }, [player, ready]);

  return player;
}

function useKeyboard(player: PlayerController | null, holds: { current: number }, toggle: { current: (() => void) | null }): void {
  useEffect(() => {
    if (!player) return;
    const onSpace = (event: KeyboardEvent) => {
      if (!togglesOnSpace(event, typing(event.target))) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type !== "keydown" || event.repeat) return;
      if (toggle.current) toggle.current();
      else player.toggle();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || holds.current > 0) return;
      const action = actionForKey(event, keyTarget(event.target));
      if (!action) return;
      event.preventDefault();
      if (action === "toggle" && toggle.current) toggle.current();
      else runAction(player, action);
    };
    window.addEventListener("keydown", onSpace, true);
    window.addEventListener("keyup", onSpace, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onSpace, true);
      window.removeEventListener("keyup", onSpace, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [player, holds, toggle]);
}

function usePauseWhenHidden(player: PlayerController | null): void {
  useEffect(() => {
    if (!player) return;
    const onChange = () => {
      if (document.hidden) player.pause();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [player]);
}

function useMomentInAddress(player: PlayerController | null): void {
  useEffect(() => {
    if (!player) return;
    let written = Math.round(player.getState().time);
    let lastWrite = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const write = () => {
      timer = null;
      lastWrite = Date.now();
      const time = Math.round(player.getState().time);
      if (time === written) return;
      written = time;
      const { pathname, search, hash: fragment } = window.location;
      window.history.replaceState(window.history.state, "", `${pathname}${queryWithTime(search, time)}${fragment}`);
    };

    const stop = player.subscribe(() => {
      if (timer) return;
      timer = setTimeout(write, Math.max(0, lastWrite + ADDRESS_EVERY_MS - Date.now()));
    });
    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, [player]);
}

function noSubscription(): () => void {
  return () => {};
}

const NO_SNAPSHOTS: PlayableRecap["snapshots"] = [];

function growsUnder(shown: PlayableRecap | null, next: PlayableRecap | null): boolean {
  return shown !== null && next !== null && shown.id === next.id && shown.timeline.prepared !== undefined;
}

export function ShowProvider({ recap: latest, preparing = false, children }: { recap: PlayableRecap | null; preparing?: boolean; children: ReactNode }) {
  const [recap, setRecap] = useState(latest);
  const playing = useRef<PlayerController | null>(null);
  useEffect(() => {
    if (latest === recap) return;
    const player = playing.current;
    if (!player || player.getState().status !== "playing" || !growsUnder(recap, latest)) {
      setRecap(latest);
      return;
    }
    const saying = segmentIndexAt(player.timeline, player.getState().time);
    return player.subscribe(() => {
      const state = player.getState();
      if (state.status !== "playing" || segmentIndexAt(player.timeline, state.time) !== saying) setRecap(latest);
    });
  }, [latest, recap]);
  const show = useMemo(() => (recap ? showOf(leadIn(recap)) : null), [recap]);
  const selection = useMemo(() => new VisualSelection(), [show]);
  const place = useMemo(() => new VisualPlace(), [show]);
  const stage = useMemo(() => new StageChoices(), [show]);
  const images = useSnapshots(recap?.id ?? "", recap && (preparing || !hasLivePage(recap)) ? recap.snapshots : NO_SNAPSHOTS);
  const recordings = useRecordings(recap?.id ?? "", show?.timeline ?? null);
  const player = useController(recap?.id ?? "", show?.timeline ?? null, images.ready && recordings.ready);
  const live = player !== null && show !== null && player.timeline === show.timeline ? player : null;
  playing.current = live;
  const [pointer, setPointer] = useState<VisualPointer | null>(null);
  useEffect(() => {
    if (!live) {
      setPointer(null);
      return;
    }
    const created = new VisualPointer(live);
    setPointer(created);
    return () => created.destroy();
  }, [live]);
  const holds = useRef(0);
  const toggle = useRef<(() => void) | null>(null);
  useKeyboard(live, holds, toggle);
  usePauseWhenHidden(live);
  useMomentInAddress(live);

  const state = useSyncExternalStore(live?.subscribe ?? noSubscription, live?.getState ?? (() => NO_STATE));
  const frame = useMemo(() => (show ? frameAt(show, state.time) : null), [show, state.time]);

  const controls = useMemo<ShowControls | null>(
    () =>
      live &&
      show &&
      pointer &&
      recap && {
        recapId: recap.id,
        player: live,
        show,
        images,
        recordings,
        selection,
        place,
        pointer,
        stage,
        suspendKeys: () => {
          holds.current++;
          let released = false;
          return () => {
            if (released) return;
            released = true;
            holds.current--;
          };
        },
        setToggle: (next) => {
          toggle.current = next;
        },
      },
    [recap, live, show, images, recordings, selection, place, pointer, stage],
  );
  const moment = useMemo<Moment | null>(() => (live && frame ? { state, frame } : null), [live, state, frame]);

  return (
    <ControlsContext.Provider value={controls}>
      <MomentContext.Provider value={moment}>{children}</MomentContext.Provider>
    </ControlsContext.Provider>
  );
}
