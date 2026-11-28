import { LOOK_HEIGHT, LOOK_WIDTH, sameLook } from "../../../src/live-stage/look.js";
import { restoreTarget, stepsOf } from "../../../src/live-stage/target.js";
import type { Show } from "../../../src/player/frame.js";

async function lookOf(url: string): Promise<Uint8ClampedArray | null> {
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = LOOK_WIDTH;
  canvas.height = LOOK_HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, LOOK_WIDTH, LOOK_HEIGHT);
  return context.getImageData(0, 0, LOOK_WIDTH, LOOK_HEIGHT).data;
}

export async function beforeLooks(show: Show, urls: Map<string, string>): Promise<Map<number, boolean>> {
  const looks = new Map<number, boolean>();
  const steps = stepsOf([...show.snapshots.values()], { points: show.points });
  for (const snapshot of show.snapshots.values()) {
    if (!snapshot.before) continue;
    const previous = restoreTarget({ snapshotId: snapshot.id, before: true }, steps);
    const restored = previous === null ? undefined : show.snapshots.get(previous);
    const beforeUrl = urls.get(snapshot.before.file);
    const restoredUrl = restored ? urls.get(restored.file) : undefined;
    if (!beforeUrl || !restoredUrl) continue;
    const [shown, reached] = await Promise.all([lookOf(beforeUrl), lookOf(restoredUrl)]);
    if (shown && reached) looks.set(snapshot.id, sameLook(shown, reached));
  }
  return looks;
}
