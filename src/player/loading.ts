export interface LoadProgress {
  total: number;
  settled: number;
  ready: boolean;
}

export interface LoadingView {
  text: string;
  share: number;
}

function share(progress: LoadProgress): number {
  return progress.total === 0 ? 1 : progress.settled / progress.total;
}

export function loadingView(images: LoadProgress, recordings: LoadProgress): LoadingView {
  if (images.ready && recordings.total > 0) return { text: `Loading the narration ${recordings.settled} of ${recordings.total}`, share: share(recordings) };
  return { text: `Loading snapshots ${images.settled} of ${images.total}`, share: share(images) };
}

export function preparingNote(timeline: { prepared?: number; points: readonly { start: number; end: number }[] }, chapters: readonly { pointIndex: number; number: number }[]): string {
  const prepared = timeline.prepared;
  const next = prepared === undefined ? undefined : chapters.find((chapter) => (timeline.points[chapter.pointIndex]?.start ?? 0) >= prepared);
  return next ? `Point ${next.number} is still being prepared` : "The rest of the show is still being prepared";
}
