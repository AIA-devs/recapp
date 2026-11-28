import type { StageLayout } from "../player/frame.js";
import type { StageMode } from "./machine.js";

export interface Watched {
  mode: StageMode;
  playing: boolean;
  layout: StageLayout;
  target: number | null;
  open: boolean;
}

export class Follower {
  private last: number | null = null;
  private playing = false;

  next(seen: Watched): number | null {
    if (seen.mode !== "show" || !seen.open) {
      this.last = null;
      this.playing = false;
      return null;
    }
    if (!seen.playing) {
      this.playing = false;
      return null;
    }
    const resumed = !this.playing;
    this.playing = true;
    if (seen.layout === "diagram" || seen.target === null) return null;
    if (seen.target === this.last && !resumed) return null;
    this.last = seen.target;
    return seen.target;
  }
}
