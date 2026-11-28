import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Timeline } from "../../../src/presentation.js";
import type { PlayerState } from "../../../src/player/controller.js";
import { audible, audioStep, clipAt, clipsOf, FIRST_LEAD_MS, learnedLead, nudgedTo, SETTLE_MS } from "../../../src/player/narration.js";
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

let lead = FIRST_LEAD_MS;
const SETTLED_WITHIN_MS = 60;
const MAX_NUDGES = 2;

export function useNarration(box: RefObject<HTMLDivElement | null>, timeline: Timeline, recordings: Recordings, state: PlayerState, away: boolean): NarrationSound {
  const sound = useSound();
  const clips = useMemo(() => clipsOf(timeline), [timeline]);
  const elements = useRef(new Map<string, HTMLAudioElement>());
  const current = useRef<HTMLAudioElement | null>(null);
  const changedAt = useRef(0);
  const measure = useRef(false);
  const nudges = useRef(0);
  const learning = useRef(false);
  const [blocked, setBlocked] = useState(false);
  const latest = useRef({ state, clips });
  latest.current = { state, clips };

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
      current.current = null;
    };
  }, [box, recordings.urls]);

  useEffect(() => {
    for (const audio of elements.current.values()) {
      audio.volume = sound.volume;
      audio.muted = sound.muted;
    }
  }, [sound.muted, sound.volume, recordings.urls]);

  const start = useCallback((file: string, at: number, clipStart: number) => {
    const audio = elements.current.get(file);
    if (!audio) return;
    current.current?.pause();
    audio.currentTime = at / 1000;
    audio.dataset.start = String(Math.round(clipStart));
    current.current = audio;
    changedAt.current = performance.now();
    measure.current = true;
    learning.current = true;
    nudges.current = 0;
    audio.play().then(
      () => setBlocked(false),
      (error: unknown) => {
        if (current.current === audio) current.current = null;
        if (refused(error)) setBlocked(true);
      },
    );
  }, []);

  useEffect(() => {
    const playing = current.current && !current.current.paused ? current.current : null;
    const last = current.current;
    const finished = last && last.ended ? { file: last.dataset.file ?? "", start: Number(last.dataset.start), position: last.currentTime * 1000 } : null;
    const heard = { file: playing?.dataset.file ?? null, position: playing ? playing.currentTime * 1000 : 0, playing: playing !== null, finished };
    const wanted = { time: state.time, audible: audible({ playing: state.status === "playing", live: away, leftShow: false, blocked }) };
    const since = performance.now() - changedAt.current;
    const now = clipAt(clips, state.time);
    if (measure.current && playing && wanted.audible && since >= SETTLE_MS && now && heard.file === now.clip.file) {
      measure.current = false;
      const behind = now.offset - heard.position;
      if (learning.current) lead = learnedLead(lead, behind);
      learning.current = false;
      if (box.current) box.current.dataset.lead = String(lead);
      if (Math.abs(behind) > SETTLED_WITHIN_MS && nudges.current < MAX_NUDGES) {
        nudges.current++;
        measure.current = true;
        playing.currentTime = nudgedTo(now.offset, behind, now.clip.durationMs) / 1000;
        changedAt.current = performance.now();
        return;
      }
    }
    const step = audioStep(clips, wanted, heard, since, lead);
    if (step.kind === "stop") {
      playing?.pause();
      current.current = null;
    } else if (step.kind === "start") {
      start(step.file, step.at, step.start);
    } else if (step.kind === "correct" && playing) {
      playing.currentTime = step.at / 1000;
      changedAt.current = performance.now();
      measure.current = true;
    }
  }, [box, state.time, state.status, away, blocked, clips, recordings.urls, start]);

  useEffect(
    () => () => {
      current.current?.pause();
    },
    [],
  );

  const enable = useCallback(() => {
    setBlocked(false);
    const { state: now, clips: list } = latest.current;
    const target = now.status === "playing" ? clipAt(list, now.time + lead) : null;
    if (target) start(target.clip.file, target.offset, target.clip.start);
  }, [start]);

  return { present: clips.length > 0, blocked, enable };
}
