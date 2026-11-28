import { loadingView } from "../../../src/player/loading.js";
import { percent } from "../format";
import type { Recordings } from "./useRecordings";
import type { SnapshotImages } from "./useSnapshots";

export function StageLoading({ images, recordings }: { images: SnapshotImages; recordings: Recordings }) {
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
