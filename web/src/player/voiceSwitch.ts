import { useSyncExternalStore } from "react";
import type { Timeline } from "../../../src/presentation.js";
import { timeOfBeat, type BeatPlace } from "../../../src/player/resume.js";
import type { RecapView } from "../../../src/recap.js";

export interface Voice {
  id: string;
  name: string;
}

export interface VoiceChoice {
  provider: string | null;
  voiceId: string | null;
  voices: Voice[];
}

interface Resume extends BeatPlace {
  recapId: string;
  playing: boolean;
}

let resume: Resume | null = null;
let replaced: RecapView | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function takeResume(recapId: string, timeline: Timeline): { time: number; playing: boolean } | null {
  const wanted = resume;
  if (!wanted || wanted.recapId !== recapId) return null;
  resume = null;
  return { time: timeOfBeat(timeline, wanted), playing: wanted.playing };
}

export function replaceRecap(recap: RecapView, place: BeatPlace, playing: boolean): void {
  resume = { recapId: recap.id, pointIndex: place.pointIndex, beatIndex: place.beatIndex, playing };
  replaced = recap;
  for (const listener of [...listeners]) listener();
}

export function useReplacedRecap(id: string): RecapView | null {
  const recap = useSyncExternalStore(subscribe, () => replaced);
  return recap && recap.id === id ? recap : null;
}

async function json<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `RECAPP answered ${response.status}`);
  return body;
}

export async function voiceChoice(): Promise<VoiceChoice> {
  return json<VoiceChoice>(await fetch("/api/voice", { cache: "no-store", credentials: "same-origin" }));
}

export async function chooseVoice(voiceId: string): Promise<VoiceChoice> {
  return json<VoiceChoice>(
    await fetch("/api/voice", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ voiceId }) }),
  );
}

export async function narrateAgain(recapId: string): Promise<RecapView> {
  const id = encodeURIComponent(recapId);
  await json(await fetch(`/api/recaps/${id}/narration`, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" }));
  return json<RecapView>(await fetch(`/api/recaps/${id}`, { cache: "no-store", credentials: "same-origin" }));
}
