import type { SpokenPart } from "../../../src/ask/types.js";
import type { PlayerController } from "../../../src/player/controller.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import { bridgeStep, LINE_LIMIT_MS, NO_BRIDGE, type BridgeEffect, type BridgeEvent, type BridgeState } from "../../../src/voice/bridge.js";
import { recordingUrl, voiceUrl } from "../api";
import { getSound, loudness, paced } from "./sound";

export interface BridgeDeps {
  recapId: string;
  player: PlayerController;
  titleAt(time: number): string;
  sounding(on: boolean): void;
  silence(): void;
}

export interface BridgeView {
  shown: boolean;
  title: string;
  line: SpokenPart | null;
}

const HIDDEN: BridgeView = { shown: false, title: "", line: null };

function linesFrom(body: unknown): SpokenPart[] {
  const lines = (body as { lines?: unknown } | null)?.lines;
  if (!Array.isArray(lines)) return [];
  return lines.flatMap((line: { file?: unknown; durationMs?: unknown; text?: unknown; words?: unknown }) => {
    if (typeof line?.file !== "string" || typeof line.text !== "string") return [];
    const words = Array.isArray(line.words) ? line.words.filter((word): word is SpokenWord => typeof word?.text === "string" && typeof word.startMs === "number" && typeof word.endMs === "number") : [];
    return [{ file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(words.length > 0 ? { words } : {}) }];
  });
}

export class BridgeController {
  private state: BridgeState = NO_BRIDGE;
  private view: BridgeView = HIDDEN;
  private lines: SpokenPart[] = [];
  private audio: HTMLAudioElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private guiding = false;
  private lastTime: number;
  private destroyed = false;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly deps: BridgeDeps) {
    this.lastTime = deps.player.getState().time;
  }

  readonly getView = (): BridgeView => this.view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly back = (target: number): void => {
    this.dispatch({ type: "back", target, title: this.deps.titleAt(target), lines: this.lines.length });
  };

  readonly cancel = (): void => {
    this.dispatch({ type: "cancel" });
  };

  elapsedMs(): number | null {
    return this.audio ? this.audio.currentTime * 1000 : null;
  }

  async load(): Promise<void> {
    try {
      const response = await fetch(`${voiceUrl(this.deps.recapId)}/bridge`, { cache: "no-store" });
      if (response.ok && !this.destroyed) this.lines = linesFrom(await response.json());
    } catch {
      return;
    }
  }

  onPlayer(): void {
    const { time, status } = this.deps.player.getState();
    const moved = time !== this.lastTime;
    this.lastTime = time;
    if (this.guiding || this.state.phase === "idle") return;
    if (status === "playing" || moved) this.cancel();
  }

  onVolume(): void {
    if (this.audio) this.audio.volume = loudness(getSound());
  }

  destroy(): void {
    this.destroyed = true;
    this.stopLine();
    this.listeners.clear();
  }

  private dispatch(event: BridgeEvent): void {
    if (this.destroyed) return;
    const step = bridgeStep(this.state, event);
    if (step.state === this.state && step.effects.length === 0) return;
    this.state = step.state;
    const { phase, title, line } = this.state;
    this.view = phase === "idle" ? { ...this.view, shown: false, line: null } : { shown: true, title, line: phase === "speaking" && line !== null ? (this.lines[line] ?? null) : null };
    for (const listener of [...this.listeners]) listener();
    for (const effect of step.effects) this.run(effect);
  }

  private guide(action: () => void): void {
    this.guiding = true;
    try {
      action();
    } finally {
      this.guiding = false;
      this.lastTime = this.deps.player.getState().time;
    }
  }

  private after(ms: number, event: BridgeEvent): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.dispatch(event);
    }, ms);
  }

  private stopLine(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const audio = this.audio;
    this.audio = null;
    if (audio) {
      audio.pause();
      this.deps.sounding(false);
    }
  }

  private run(effect: BridgeEffect): void {
    switch (effect.type) {
      case "silence":
        return this.deps.silence();
      case "coverFor":
        return this.after(effect.ms, { type: "covered", turn: effect.turn });
      case "holdFor":
        return this.after(effect.ms, { type: "said", turn: effect.turn });
      case "seek":
        return this.guide(() => this.deps.player.seek(effect.target));
      case "say": {
        const line = this.lines[effect.line];
        const said: BridgeEvent = { type: "said", turn: effect.turn };
        if (!line) return this.dispatch(said);
        const audio = paced(new Audio(recordingUrl(this.deps.recapId, line.file)));
        audio.volume = loudness(getSound());
        this.audio = audio;
        this.deps.sounding(true);
        const done = () => {
          if (this.audio === audio) this.dispatch(said);
        };
        audio.addEventListener("ended", done);
        audio.addEventListener("error", done);
        void audio.play().catch(done);
        return this.after(Math.max(line.durationMs + 1500, 2500) > LINE_LIMIT_MS ? LINE_LIMIT_MS : Math.max(line.durationMs + 1500, 2500), said);
      }
      case "stopLine":
        return this.stopLine();
      case "play":
        this.stopLine();
        return this.guide(() => this.deps.player.playFrom(effect.target));
    }
  }
}
