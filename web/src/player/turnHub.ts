import type { TurnExpect } from "../../../src/presentation.js";

export interface ArmedTurn {
  key: string;
  answer: string;
  change: boolean;
  question: string | null;
  match?: string[];
}

export interface AskedInTurn {
  key: string;
  text: string;
  spoken: boolean;
  answer: string;
  change: boolean;
}

class Flag {
  private value = false;
  private readonly listeners = new Set<() => void>();
  readonly get = (): boolean => this.value;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  set(value: boolean): void {
    if (value === this.value) return;
    this.value = value;
    for (const listener of [...this.listeners]) listener();
  }
}

export const turnBusy = new Flag();
export const fieldOpen = new Flag();

class TurnHub {
  armed: ArmedTurn | null = null;
  quietGuide = false;
  staged = false;
  resumeAt: ((time: number) => number | null) | null = null;
  private readonly askedListeners = new Set<(asked: AskedInTurn) => void>();
  private readonly triedListeners = new Set<(expect: TurnExpect) => void>();

  asked(asked: AskedInTurn): void {
    for (const listener of [...this.askedListeners]) listener(asked);
  }

  tried(expect: TurnExpect): void {
    for (const listener of [...this.triedListeners]) listener(expect);
  }

  onAsked(listener: (asked: AskedInTurn) => void): () => void {
    this.askedListeners.add(listener);
    return () => {
      this.askedListeners.delete(listener);
    };
  }

  onTried(listener: (expect: TurnExpect) => void): () => void {
    this.triedListeners.add(listener);
    return () => {
      this.triedListeners.delete(listener);
    };
  }
}

export const turnHub = new TurnHub();
