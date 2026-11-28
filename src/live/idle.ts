export class IdleTimer {
  private timer: NodeJS.Timeout | null = null;
  private holds = 0;
  private running = false;

  constructor(
    private readonly ms: number,
    private readonly onIdle: () => void,
  ) {}

  start(): void {
    this.running = true;
    this.arm();
  }

  stop(): void {
    this.running = false;
    this.disarm();
  }

  touch(): void {
    if (this.running) this.arm();
  }

  hold(): void {
    this.holds++;
    this.disarm();
  }

  release(): void {
    if (this.holds > 0) this.holds--;
    if (this.running) this.arm();
  }

  private disarm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private arm(): void {
    this.disarm();
    if (this.holds > 0) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.running = false;
      this.onIdle();
    }, this.ms);
    this.timer.unref?.();
  }
}
