export type Job = () => Promise<void>;

export class SerialQueues {
  private readonly tails = new Map<string, Promise<void>>();
  private readonly pending = new Map<string, number>();

  constructor(private readonly onError: (key: string, error: unknown) => void = () => {}) {}

  push(key: string, job: Job): Promise<void> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    this.pending.set(key, (this.pending.get(key) ?? 0) + 1);
    const next = previous
      .then(job)
      .catch((error: unknown) => this.onError(key, error))
      .finally(() => {
        const left = (this.pending.get(key) ?? 1) - 1;
        if (left === 0) {
          this.pending.delete(key);
          if (this.tails.get(key) === next) this.tails.delete(key);
        } else {
          this.pending.set(key, left);
        }
      });
    this.tails.set(key, next);
    return next;
  }

  size(key: string): number {
    return this.pending.get(key) ?? 0;
  }

  idle(key: string): Promise<void> {
    return this.tails.get(key) ?? Promise.resolve();
  }
}
