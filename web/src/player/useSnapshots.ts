import { useEffect, useMemo, useRef, useState } from "react";
import type { Snapshot } from "../../../src/presentation.js";
import { imageFiles } from "../../../src/player/frame.js";
import { snapshotUrl } from "../api";

export interface SnapshotImages {
  urls: Map<string, string>;
  total: number;
  settled: number;
  failed: ReadonlySet<string>;
  ready: boolean;
}

function load(url: string): { image: HTMLImageElement; done: Promise<boolean> } {
  const image = new Image();
  image.decoding = "async";
  const done = new Promise<boolean>((resolve) => {
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
  }).then((ok) => (ok ? image.decode().then(() => true, () => true) : false));
  image.src = url;
  return { image, done };
}

export function useSnapshots(recapId: string, snapshots: Snapshot[]): SnapshotImages {
  const signature = JSON.stringify([recapId, imageFiles(snapshots)]);
  const urls = useMemo(() => {
    const [id, files] = JSON.parse(signature) as [string, string[]];
    return new Map(files.map((file) => [file, snapshotUrl(id, file)]));
  }, [signature]);
  const [progress, setProgress] = useState<{ settled: number; failed: Set<string> }>({ settled: 0, failed: new Set() });
  const kept = useRef<HTMLImageElement[]>([]);

  useEffect(() => {
    let current = true;
    setProgress({ settled: 0, failed: new Set() });
    const loading = [...urls].map(([file, url]) => ({ file, ...load(url) }));
    kept.current = loading.map(({ image }) => image);
    for (const { file, done } of loading) {
      void done.then((ok) => {
        if (!current) return;
        setProgress((before) => ({
          settled: before.settled + 1,
          failed: ok ? before.failed : new Set([...before.failed, file]),
        }));
      });
    }
    return () => {
      current = false;
      for (const { image } of loading) {
        image.onload = null;
        image.onerror = null;
      }
    };
  }, [urls]);

  return useMemo(
    () => ({ urls, total: urls.size, settled: progress.settled, failed: progress.failed, ready: progress.settled >= urls.size }),
    [urls, progress],
  );
}

const NO_FAILURES: ReadonlySet<string> = new Set();

export function useSnapshotAddresses(recapId: string, snapshots: Iterable<Snapshot>): SnapshotImages {
  const signature = JSON.stringify([recapId, imageFiles([...snapshots])]);
  return useMemo(() => {
    const [id, files] = JSON.parse(signature) as [string, string[]];
    const urls = new Map(files.map((file) => [file, snapshotUrl(id, file)]));
    return { urls, total: urls.size, settled: 0, failed: NO_FAILURES, ready: false };
  }, [signature]);
}
