import type { FrameScheduler } from "../../../src/player/clock.js";

export function animationFrames(): FrameScheduler {
  return {
    now: () => performance.now(),
    request: (callback) => requestAnimationFrame(callback),
    cancel: (handle) => cancelAnimationFrame(handle),
  };
}
