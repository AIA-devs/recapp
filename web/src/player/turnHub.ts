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

class TurnHub {
  armed: ArmedTurn | null = null;
  quietGuide = false;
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
