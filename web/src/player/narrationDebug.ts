import { DEBUG_NARRATION, LogBatch, NARRATION_LOG_ROUTE, narrationDebugAsked, type LogValue } from "../../../src/player/narrationLog.js";

export interface NarrationDebug {
  log(kind: string, fields?: Record<string, LogValue>): void;
  stop(): void;
}

const STORAGE_KEY = "recapp.debug";
const MEDIA_EVENTS = ["play", "playing", "pause", "ended", "seeking", "seeked", "waiting", "stalled", "ratechange"];
const SAMPLE_EVERY_MS = 250;
const SEND_EVERY_MS = 1000;
const SLOW_FRAME_MS = 100;

function remembered(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function narrationDebugOn(): boolean {
  const on = narrationDebugAsked(window.location.search, remembered());
  if (on) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, DEBUG_NARRATION);
    } catch {}
  }
  return on;
}

function rounded(value: number): number {
  return Math.round(value * 10) / 10;
}

export function startNarrationDebug(box: HTMLElement, sample: () => Record<string, LogValue>): NarrationDebug {
  const page = Math.random().toString(36).slice(2, 10);
  const batch = new LogBatch(performance.now());
  let stopped = false;
  const log = (kind: string, fields: Record<string, LogValue> = {}) => {
    if (!stopped) batch.add({ t: rounded(performance.now()), kind, ...fields });
  };

  const send = (force: boolean) => {
    const entries = batch.take(performance.now(), force);
    if (!entries) return;
    void fetch(NARRATION_LOG_ROUTE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ page, entries }), keepalive: true, credentials: "same-origin" })
      .then((response) => (response.ok ? (response.json() as Promise<{ full?: boolean }>) : null))
      .then((answer) => {
        if (answer?.full) batch.close();
      })
      .catch(() => {});
  };

  const onMedia = (event: Event) => {
    const audio = event.target;
    if (!(audio instanceof HTMLAudioElement)) return;
    log(`audio-${event.type}`, { file: (audio.dataset.file ?? "").slice(0, 12), position: rounded(audio.currentTime * 1000), rate: audio.playbackRate, ...sample() });
  };
  for (const type of MEDIA_EVENTS) box.addEventListener(type, onMedia, true);

  let last = performance.now();
  let frame = 0;
  const onFrame = (now: number) => {
    if (now - last > SLOW_FRAME_MS) log("slow-frame", { gap: rounded(now - last), hidden: document.hidden, ...sample() });
    last = now;
    frame = requestAnimationFrame(onFrame);
  };
  frame = requestAnimationFrame(onFrame);

  let observer: PerformanceObserver | null = null;
  try {
    observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { blockingDuration?: number; scripts?: { duration: number; invoker: string; sourceURL: string; sourceFunctionName: string }[] })[]) {
        if (entry.duration < SLOW_FRAME_MS) continue;
        const script = [...(entry.scripts ?? [])].sort((a, b) => b.duration - a.duration)[0];
        log("long-frame", {
          start: rounded(entry.startTime),
          duration: rounded(entry.duration),
          blocking: rounded(entry.blockingDuration ?? 0),
          script: script ? `${script.invoker} ${script.sourceFunctionName} ${script.sourceURL.split("/").pop() ?? ""}`.slice(0, 160) : null,
          scriptMs: script ? rounded(script.duration) : null,
        });
      }
    });
    observer.observe({ type: "long-animation-frame", buffered: false });
  } catch {
    observer = null;
  }

  const sampler = setInterval(() => log("clock", sample()), SAMPLE_EVERY_MS);
  const sender = setInterval(() => send(false), SEND_EVERY_MS);
  const onHide = () => send(true);
  const onVisibility = () => log("visibility", { hidden: document.hidden });
  window.addEventListener("pagehide", onHide);
  document.addEventListener("visibilitychange", onVisibility);
  log("start", { agent: navigator.userAgent.slice(0, 160), address: window.location.pathname });

  return {
    log,
    stop() {
      log("stop");
      send(true);
      stopped = true;
      for (const type of MEDIA_EVENTS) box.removeEventListener(type, onMedia, true);
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearInterval(sampler);
      clearInterval(sender);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
