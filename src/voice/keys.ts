export class SpeechQueue<Part extends { file: string }> {
  private readonly parts = new Map<string, Part[]>();
  private readonly played = new Map<string, number>();

  add(id: string, index: number, part: Part): void {
    const own = this.parts.get(id) ?? [];
    own[index] = part;
    this.parts.set(id, own);
  }

  fill(id: string, parts: readonly Part[]): void {
    const own = this.parts.get(id) ?? [];
    parts.forEach((part, index) => {
      own[index] ??= part;
    });
    this.parts.set(id, own);
  }

  next(id: string): Part | null {
    const at = this.played.get(id) ?? 0;
    return this.parts.get(id)?.[at] ?? null;
  }

  advance(id: string): void {
    this.played.set(id, (this.played.get(id) ?? 0) + 1);
  }

  skip(id: string): void {
    this.played.set(id, Number.MAX_SAFE_INTEGER);
  }

  playedOf(id: string): number {
    return Math.min(this.played.get(id) ?? 0, this.parts.get(id)?.length ?? 0);
  }

  drained(id: string): boolean {
    return this.next(id) === null;
  }
}
