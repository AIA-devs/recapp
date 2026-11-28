export const PACE_BYTES_PER_SECOND = 128 * 1024;
export const PACE_BURST_BYTES = 64 * 1024;

export class Pacer {
  private tokens: number;
  private at: number;

  constructor(
    now: number,
    private readonly bytesPerSecond: number = PACE_BYTES_PER_SECOND,
    private readonly burst: number = PACE_BURST_BYTES,
  ) {
    this.tokens = burst;
    this.at = now;
  }

  take(bytes: number, now: number): number {
    if (now > this.at) {
      this.tokens = Math.min(this.burst, this.tokens + ((now - this.at) * this.bytesPerSecond) / 1000);
      this.at = now;
    }
    const needed = Math.min(bytes, this.burst);
    if (this.tokens >= needed) {
      this.tokens -= needed;
      return 0;
    }
    return Math.ceil(((needed - this.tokens) * 1000) / this.bytesPerSecond);
  }
}
