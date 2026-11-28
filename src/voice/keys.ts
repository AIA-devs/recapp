export const HOLD_KEY_CODE = "KeyV";

export interface HoldPress {
  code: string;
  repeat: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

export type HoldTarget = "text" | "page";

export function startsHold(press: HoldPress, target: HoldTarget): boolean {
  if (press.code !== HOLD_KEY_CODE || press.repeat || target === "text") return false;
  return !(press.altKey || press.ctrlKey || press.metaKey || press.shiftKey);
}

export function endsHold(press: Pick<HoldPress, "code">): boolean {
  return press.code === HOLD_KEY_CODE;
}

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
