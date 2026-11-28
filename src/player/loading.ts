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
