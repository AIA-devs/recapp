import type { Surface, SurfaceChosen } from "./frame.js";
import type { Pointing, PointedPlayer } from "./visual.js";

export interface ChoosingPlayer extends PointedPlayer {
  pause(): void;
}

export interface PointingSource {
  get(): Pointing | null;
  subscribe(listener: () => void): () => void;
}

export interface HandChoice extends SurfaceChosen {
  time: number;
}

export class SurfaceChoice {
  private current: HandChoice | null = null;
  private pointing: number | null;
  private readonly listeners = new Set<() => void>();
  private readonly stops: (() => void)[];

  constructor(
    private readonly player: ChoosingPlayer,
    private readonly pointer: PointingSource | null = null,
  ) {
    this.pointing = pointer?.get()?.serial ?? null;
    this.stops = [player.subscribe(() => this.onPlayer())];
    if (pointer) this.stops.push(pointer.subscribe(() => this.onPointer()));
  }

  readonly get = (): HandChoice | null => this.current;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  choose(surface: Surface, pageInUse: boolean): void {
    this.player.pause();
    const { time } = this.player.getState();
    this.current = { surface, pageInUse, time };
    this.changed();
  }

  clear(): void {
    if (!this.current) return;
    this.current = null;
    this.changed();
  }

  destroy(): void {
    for (const stop of this.stops) stop();
    this.current = null;
    this.listeners.clear();
  }

  private onPlayer(): void {
    if (!this.current) return;
    const { time, status } = this.player.getState();
    if (status === "playing" || time !== this.current.time) this.clear();
  }

  private onPointer(): void {
    const serial = this.pointer?.get()?.serial ?? null;
    const fresh = serial !== null && serial !== this.pointing;
    this.pointing = serial;
    if (fresh) this.clear();
  }

  private changed(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
