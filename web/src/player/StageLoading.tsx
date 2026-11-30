import { loadingView } from "../../../src/player/loading.js";
import { percent } from "../format";
import type { Recordings } from "./useRecordings";
import type { SnapshotImages } from "./useSnapshots";

export function StageLoading({ images, recordings, preparing = null }: { images: SnapshotImages; recordings: Recordings; preparing?: string | null }) {
  if (preparing !== null) {
    return (
      <div className="stage-loading" data-testid="preparing-note" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>{preparing}</span>
        <span className="stage-loading-more">The show goes on by itself as soon as it is ready.</span>
      </div>
    );
  }
  const view = loadingView(images, recordings);
  return (
    <div className="stage-loading" data-testid="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{view.text}</span>
      <span className="loading-bar" aria-hidden="true">
        <span style={{ width: percent(view.share) }} />
      </span>
    </div>
  );
}
