import type { PlayerController } from "./controller.js";

export class ReturnPoint {
  private at: number | null;
  private lastTime: number;
  private guided = 0;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribe: () => void;
  private bridge: ((target: number) => void) | null = null;
  private bridgeOnPlay: (() => boolean) | null = null;

  constructor(
    private readonly player: PlayerController,
    initial: number | null = null,
    private readonly resumeAt: (time: number) => number = (time) => time,
  ) {
    this.at = initial;
    this.lastTime = player.getState().time;
    this.unsubscribe = player.subscribe(() => this.onPlayer());
  }

  readonly get = (): number | null => this.at;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  leave(time: number): void {
    this.guide(() => this.player.pause());
    if (this.at === null) this.set(time);
  }

  seek(time: number): void {
    this.guide(() => this.player.seek(time));
  }

  setBridge(bridge: ((target: number) => void) | null, whenPlayed: (() => boolean) | null = null): void {
    this.bridge = bridge;
    this.bridgeOnPlay = bridge ? whenPlayed : null;
  }

  back(exact = false): void {
    const at = this.at;
    if (at === null) return;
    this.set(null);
    if (exact || !this.bridge) this.player.playFrom(exact ? at : this.resumeAt(at));
    else this.bridge(this.resumeAt(at));
  }

  forget(): void {
    this.set(null);
  }

  destroy(): void {
    this.unsubscribe();
    this.listeners.clear();
  }

  private guide(action: () => void): void {
    this.guided++;
    try {
      action();
    } finally {
      this.guided--;
      this.lastTime = this.player.getState().time;
    }
  }

  private onPlayer(): void {
    const { time, status } = this.player.getState();
    const moved = time !== this.lastTime;
    this.lastTime = time;
    if (this.at === null || this.guided > 0) return;
    if (status === "playing" && this.bridge && this.bridgeOnPlay?.()) {
      const at = this.at;
      this.guide(() => this.player.pause());
      this.set(null);
      this.bridge(this.resumeAt(at));
      return;
    }
    if (status !== "playing" && !moved) return;
    this.set(null);
    if (moved && status === "paused") this.player.play();
  }

  private set(at: number | null): void {
    if (at === this.at) return;
    this.at = at;
    for (const listener of [...this.listeners]) listener();
  }
}
