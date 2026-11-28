import { useSyncExternalStore } from "react";

export interface Sound {
  muted: boolean;
  volume: number;
}

export interface SoundControls extends Sound {
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
}

const STORAGE_KEY = "recapp.sound";
const DEFAULT: Sound = { muted: false, volume: 1 };

export function soundFrom(raw: string | null): Sound {
  if (raw === null) return DEFAULT;
  try {
    const parsed = JSON.parse(raw) as Partial<Sound>;
    const volume = typeof parsed.volume === "number" && Number.isFinite(parsed.volume) ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT.volume;
    return { muted: parsed.muted === true, volume };
  } catch {
    return DEFAULT;
  }
}

function stored(): Sound {
  try {
    return soundFrom(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT;
  }
}

let current: Sound | null = null;
const listeners = new Set<() => void>();

function read(): Sound {
  current ??= stored();
  return current;
}

function write(next: Sound): void {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSound(): Sound {
  return read();
}

export function setMuted(muted: boolean): void {
  write({ ...read(), muted });
}

export function setVolume(volume: number): void {
  write({ ...read(), volume: Math.min(1, Math.max(0, volume)) });
}

export function loudness(sound: Sound): number {
  return sound.muted ? 0 : sound.volume;
}

export function useSound(): SoundControls {
  const sound = useSyncExternalStore(subscribe, read);
  return { ...sound, setMuted, setVolume };
}
