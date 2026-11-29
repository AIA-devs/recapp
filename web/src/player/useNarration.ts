import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import { clipsOf, Narrator, type NarrationNote, type Voice } from "../../../src/player/narration.js";
import type { LogValue } from "../../../src/player/narrationLog.js";
import { segmentIndexAt } from "../../../src/player/timeline.js";
import { useSound } from "../voice/sound";
import { narrationDebugOn, startNarrationDebug, type NarrationDebug } from "./narrationDebug";
import type { Recordings } from "./useRecordings";

export interface NarrationSound {
  present: boolean;
  blocked: boolean;
  enable(): void;
}

function refused(error: unknown): boolean {
  return error instanceof DOMException && error.name === "NotAllowedError";
}

function noteFields(note: NarrationNote): Record<string, LogValue> {
  const base = { file: note.clip.file.slice(0, 12), clipStart: note.clip.start };
  switch (note.kind) {
    case "begin":
      return { ...base, offset: Math.round(note.offset), placed: note.placed, why: note.why };
    case "place":
      return { ...base, from: Math.round(note.from), to: Math.round(note.to), why: note.why };
    default:
      return { ...base, position: Math.round(note.position) };
  }
}

export function useNarration(box: RefObject<HTMLDivElement | null>, player: PlayerController, recordings: Recordings, state: PlayerState, away: boolean): NarrationSound {
  const sound = useSound();
  const clips = useMemo(() => clipsOf(player.timeline), [player.timeline]);
  const pace = player.timeline.pace ?? 1;
  const elements = useRef(new Map<string, HTMLAudioElement>());
  const narrator = useRef<Narrator | null>(null);
  const debug = useRef<NarrationDebug | null>(null);
  const [blocked, setBlocked] = useState(false);
  const allowed = !away && !blocked;
  const allowedNow = useRef(allowed);
  allowedNow.current = allowed;

  useEffect(() => {
    const container = box.current;
    if (!container || !narrationDebugOn()) return;
    const started = startNarrationDebug(container, () => {
      const { time, status } = player.getState();
      const clip = narrator.current?.current() ?? null;
      const audio = clip ? elements.current.get(clip.file) : undefined;
      return {
        clock: Math.round(time),
        status,
        clip: clip ? clip.file.slice(0, 12) : null,
        sound: clip && audio ? Math.round(clip.start + audio.currentTime * 1000) : null,
      };
    });
    debug.current = started;
    return () => {
      started.stop();
      if (debug.current === started) debug.current = null;
    };
  }, [box, player]);

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    const made = new Map<string, HTMLAudioElement>();
    for (const [file, url] of recordings.urls) {
      const audio = document.createElement("audio");
      audio.preload = "auto";
      audio.dataset.file = file;
      audio.src = url;
      container.appendChild(audio);
      made.set(file, audio);
    }
    elements.current = made;
    return () => {
      for (const audio of made.values()) {
        audio.pause();
        audio.remove();
      }
      elements.current = new Map();
    };
  }, [box, recordings.urls]);

  useEffect(() => {
    for (const audio of elements.current.values()) {
      audio.volume = sound.volume;
      audio.muted = sound.muted;
      audio.playbackRate = pace * sound.rate;
    }
  }, [sound.muted, sound.volume, sound.rate, pace, recordings.urls]);

  useEffect(() => {
    player.setRate(sound.rate);
  }, [player, sound.rate]);

  useEffect(() => {
    if (clips.length === 0) return;
    const voices = new Map<string, Voice>();
    for (const [file, audio] of elements.current) {
      voices.set(file, {
        position: () => (audio.currentTime * 1000) / pace,
        paused: () => audio.paused,
        ended: () => audio.ended,
        play: () => {
          audio.play().then(
            () => setBlocked(false),
            (error: unknown) => {
              if (refused(error)) setBlocked(true);
            },
          );
        },
        pause: () => audio.pause(),
        place: (ms) => {
          audio.currentTime = (ms * pace) / 1000;
        },
      });
    }
    const made = new Narrator(
      clips,
      (file) => voices.get(file) ?? null,
      (note) => {
        if (note.kind === "begin") {
          const audio = elements.current.get(note.clip.file);
          if (audio) audio.dataset.start = String(Math.round(note.clip.start));
        }
        debug.current?.log(note.kind, { ...noteFields(note), clock: Math.round(player.getState().time) });
        if (note.kind === "stopped") player.pause();
      },
    );
    made.allow(allowedNow.current);
    narrator.current = made;
    player.follow(made);
    return () => {
      player.follow(null);
      made.stop();
      if (narrator.current === made) narrator.current = null;
    };
  }, [player, clips, pace, recordings.urls]);

  useEffect(() => {
    narrator.current?.allow(allowed);
    debug.current?.log("allowed", { allowed, away, blocked });
  }, [allowed, away, blocked]);

  const segment = segmentIndexAt(player.timeline, state.time);
  useEffect(() => {
    const at = player.timeline.segments[segment];
    debug.current?.log("beat", { segment, point: at?.pointIndex ?? null, beat: at?.beatIndex ?? null, beatKind: at?.kind ?? null, clip: at?.clip?.file.slice(0, 12) ?? null, status: state.status });
  }, [player, segment, state.status]);

  const enable = useCallback(() => {
    setBlocked(false);
    const made = narrator.current;
    if (!made) return;
    made.allow(true);
    const { time, status } = player.getState();
    if (status === "playing") made.wake(time, performance.now());
  }, [player]);

  return { present: clips.length > 0, blocked, enable };
}
