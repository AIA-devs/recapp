import { useEffect, useMemo, useRef, useState } from "react";
import type { Timeline } from "../../../src/presentation.js";
import { recordingFiles } from "../../../src/player/narration.js";
import { recordingUrl } from "../api";

export interface Recordings {
  urls: ReadonlyMap<string, string>;
  total: number;
  settled: number;
  ready: boolean;
}

const NONE: ReadonlyMap<string, string> = new Map();

function forget(urls: Map<string, string>, keep: readonly string[] = []): void {
  for (const [name, url] of urls) {
    if (keep.includes(name)) continue;
    URL.revokeObjectURL(url);
    urls.delete(name);
  }
}

export function useRecordings(recapId: string, timeline: Timeline | null): Recordings {
  const signature = JSON.stringify([recapId, timeline ? recordingFiles(timeline) : []]);
  const files = useMemo(() => JSON.parse(signature) as [string, string[]], [signature]);
  const [loaded, setLoaded] = useState<{ signature: string; urls: ReadonlyMap<string, string>; settled: number }>({ signature: "", urls: NONE, settled: 0 });
  const kept = useRef<{ id: string; urls: Map<string, string> }>({ id: "", urls: new Map() });

  useEffect(() => () => forget(kept.current.urls), []);

  useEffect(() => {
    const [id, names] = files;
    if (kept.current.id !== id) {
      forget(kept.current.urls);
      kept.current = { id, urls: new Map() };
    }
    const made = kept.current.urls;
    forget(made, names);
    const controller = new AbortController();
    const missing = names.filter((name) => !made.has(name));
    let settled = names.length - missing.length;
    const publish = () => setLoaded({ signature, urls: new Map(made), settled });
    if (missing.length === 0) publish();
    else setLoaded({ signature, urls: NONE, settled });
    for (const name of missing) {
      void fetch(recordingUrl(id, name), { credentials: "same-origin", signal: controller.signal })
        .then((response) => (response.ok ? response.blob() : null))
        .then((blob) => {
          if (blob && !controller.signal.aborted) made.set(name, URL.createObjectURL(blob));
        })
        .catch(() => {})
        .finally(() => {
          if (controller.signal.aborted) return;
          settled++;
          if (settled === names.length) publish();
          else setLoaded((before) => (before.signature === signature ? { ...before, settled } : before));
        });
    }
    return () => controller.abort();
  }, [files, signature]);

  return useMemo(() => {
    const total = files[1].length;
    const current = loaded.signature === signature;
    const settled = current ? loaded.settled : 0;
    return { urls: current && settled >= total ? loaded.urls : NONE, total, settled, ready: total === 0 || (current && settled >= total) };
  }, [files, loaded, signature]);
}
