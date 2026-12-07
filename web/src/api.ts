import { useEffect, useRef, useState } from "react";
import { demoDataUrl, PICTURES_FOLDER, SNAPSHOTS_FOLDER, VOICE_FOLDER } from "../../src/landing/static/paths.js";
import { STATIC_BASE } from "./static/mode";

export type Loaded<T> = { state: "loading" } | { state: "ready"; data: T } | { state: "missing"; message: string };

const RETRY_MS = 3000;

function errorOf(text: string, fallback: string): string {
  try {
    const body = JSON.parse(text) as { error?: unknown };
    return typeof body.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export function snapshotUrl(recapId: string, file: string): string {
  if (STATIC_BASE !== null) return demoDataUrl(STATIC_BASE, recapId, SNAPSHOTS_FOLDER, file);
  return `/api/recaps/${encodeURIComponent(recapId)}/snapshots/${encodeURIComponent(file)}`;
}

export function pictureUrl(recapId: string, file: string): string {
  if (STATIC_BASE !== null) return demoDataUrl(STATIC_BASE, recapId, PICTURES_FOLDER, file);
  return `/api/recaps/${encodeURIComponent(recapId)}/pictures/${encodeURIComponent(file)}`;
}

export function questionsUrl(recapId: string): string {
  return `/api/recaps/${encodeURIComponent(recapId)}/questions`;
}

export function recapsUrl(recapId: string): string {
  return `/api/recaps/${encodeURIComponent(recapId)}/recaps`;
}

export function silenceUrl(recapId: string, questionId: string): string {
  return `${questionsUrl(recapId)}/${encodeURIComponent(questionId)}/silence`;
}

export function pointedUrl(recapId: string, questionId: string): string {
  return `${questionsUrl(recapId)}/${encodeURIComponent(questionId)}/pointed`;
}

export function eventsUrl(recapId: string): string {
  return `/api/recaps/${encodeURIComponent(recapId)}/events`;
}

export function answerPictureUrl(recapId: string, file: string): string {
  if (STATIC_BASE !== null) return snapshotUrl(recapId, file);
  return `/api/recaps/${encodeURIComponent(recapId)}/answers/${encodeURIComponent(file)}`;
}

export function voiceUrl(recapId: string): string {
  return `/api/recaps/${encodeURIComponent(recapId)}/voice`;
}

export function transcribeUrl(recapId: string): string {
  return `${voiceUrl(recapId)}/transcribe`;
}

export function recordingUrl(recapId: string, file: string): string {
  if (STATIC_BASE !== null) return file.startsWith("blob:") ? file : demoDataUrl(STATIC_BASE, recapId, VOICE_FOLDER, file);
  return `${voiceUrl(recapId)}/${encodeURIComponent(file)}`;
}

export function usePolled<T>(url: string, everyMs: number, until?: (data: T) => boolean): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: "loading" });
  const untilRef = useRef(until);
  untilRef.current = until;

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let seen = "";
    setLoaded({ state: "loading" });

    const later = (ms: number) => {
      if (!controller.signal.aborted) timer = setTimeout(poll, ms);
    };

    async function poll(): Promise<void> {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const text = await response.text();
        if (response.status === 404 || response.status === 403) {
          setLoaded({ state: "missing", message: errorOf(text, response.status === 403 ? "RECAPP did not let this page in. Open it through the link that recapp start printed." : "Not found") });
          return;
        }
        if (!response.ok) return later(RETRY_MS);
        const data = JSON.parse(text) as T;
        if (text !== seen) {
          seen = text;
          setLoaded({ state: "ready", data });
        }
        if (untilRef.current?.(data)) return;
        later(everyMs);
      } catch {
        later(RETRY_MS);
      }
    }

    void poll();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [url, everyMs]);

  return loaded;
}
