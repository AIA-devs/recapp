export class SlidingLimit {
  private readonly taken = new Map<string, number[]>();

  constructor(
    readonly limit: number,
    readonly windowMs: number,
  ) {}

  take(key: string, now: number = Date.now()): boolean {
    const recent = (this.taken.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (recent.length >= this.limit) {
      this.taken.set(key, recent);
      return false;
    }
    recent.push(now);
    this.taken.set(key, recent);
    return true;
  }

  waitMs(key: string, now: number = Date.now()): number {
    const recent = (this.taken.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (recent.length < this.limit) return 0;
    return Math.max(0, (recent[0] ?? now) + this.windowMs - now);
  }
}
