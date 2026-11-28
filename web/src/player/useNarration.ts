import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PlayerController } from "../../../src/player/controller.js";
import { clipsOf, Narrator, type Voice } from "../../../src/player/narration.js";
import { useSound } from "../voice/sound";
import type { Recordings } from "./useRecordings";

export interface NarrationSound {
  present: boolean;
  blocked: boolean;
  enable(): void;
}

function refused(error: unknown): boolean {
  return error instanceof DOMException && error.name === "NotAllowedError";
}

export function useNarration(box: RefObject<HTMLDivElement | null>, player: PlayerController, recordings: Recordings, away: boolean): NarrationSound {
  const sound = useSound();
  const clips = useMemo(() => clipsOf(player.timeline), [player.timeline]);
  const elements = useRef(new Map<string, HTMLAudioElement>());
  const narrator = useRef<Narrator | null>(null);
  const [blocked, setBlocked] = useState(false);
  const allowed = !away && !blocked;
  const allowedNow = useRef(allowed);
  allowedNow.current = allowed;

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
    }
  }, [sound.muted, sound.volume, recordings.urls]);

  useEffect(() => {
    if (clips.length === 0) return;
    const voices = new Map<string, Voice>();
    for (const [file, audio] of elements.current) {
      voices.set(file, {
        position: () => audio.currentTime * 1000,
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
          audio.currentTime = ms / 1000;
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
  }, [player, clips, recordings.urls]);

  useEffect(() => {
    narrator.current?.allow(allowed);
  }, [allowed]);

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
