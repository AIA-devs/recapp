import { useEffect, useMemo, useState } from "react";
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

export function useRecordings(recapId: string, timeline: Timeline | null): Recordings {
  const signature = JSON.stringify([recapId, timeline ? recordingFiles(timeline) : []]);
  const files = useMemo(() => JSON.parse(signature) as [string, string[]], [signature]);
  const [loaded, setLoaded] = useState<{ signature: string; urls: ReadonlyMap<string, string>; settled: number }>({ signature: "", urls: NONE, settled: 0 });

  useEffect(() => {
    const [id, names] = files;
    const controller = new AbortController();
    const made = new Map<string, string>();
    let settled = 0;
    setLoaded({ signature, urls: NONE, settled: 0 });
    const publish = () => setLoaded({ signature, urls: new Map(made), settled });
    for (const name of names) {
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
    return () => {
      controller.abort();
      for (const url of made.values()) URL.revokeObjectURL(url);
    };
  }, [files, signature]);

  return useMemo(() => {
    const total = files[1].length;
    const current = loaded.signature === signature;
    const settled = current ? loaded.settled : 0;
    return { urls: current && settled >= total ? loaded.urls : NONE, total, settled, ready: total === 0 || (current && settled >= total) };
  }, [files, loaded, signature]);
}
