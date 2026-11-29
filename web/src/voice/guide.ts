import type { SpokenPart } from "../../../src/ask/types.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import { GUIDE_HOLD_MS, GUIDE_LIMIT_MS, GUIDE_TEXT_MS, GUIDE_WAIT_MS, guideQuery, spokenLabel, type GuideTarget } from "../../../src/voice/guide.js";
import { recordingUrl, voiceUrl } from "../api";
import { getSound, loudness, paced } from "./sound";

export interface GuideDeps {
  recapId: string;
  allowed(): boolean;
  voiced(): boolean;
  sounding(on: boolean): void;
}

export interface GuideView {
  line: SpokenPart | null;
}

const HIDDEN: GuideView = { line: null };

function lineFrom(body: unknown): SpokenPart | null {
  const line = (body as { line?: unknown } | null)?.line as { file?: unknown; durationMs?: unknown; text?: unknown; words?: unknown } | null | undefined;
  if (!line || typeof line.file !== "string" || typeof line.text !== "string") return null;
  const words = Array.isArray(line.words) ? line.words.filter((word): word is SpokenWord => typeof word?.text === "string" && typeof word.startMs === "number" && typeof word.endMs === "number") : [];
  return { file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(words.length > 0 ? { words } : {}) };
}

export class GuideController {
  private view: GuideView = HIDDEN;
  private audio: HTMLAudioElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private turn = 0;
  private destroyed = false;
  private known = new Map<string, SpokenPart>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly deps: GuideDeps) {}

  readonly getView = (): GuideView => this.view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly say = (text: string, pointIndex: number, target: GuideTarget): void => {
    if (this.destroyed || !this.deps.allowed()) return;
    const turn = this.stop();
    this.show({ line: { file: "", durationMs: 0, text } });
    this.hideIn(GUIDE_TEXT_MS, turn);
    if (!this.deps.voiced() || loudness(getSound()) <= 0) return;
    const ready = this.known.get(text) ?? this.known.get(spokenLabel(text));
    if (ready) this.play(ready, turn);
    else void this.speak(pointIndex, target, turn, Date.now());
  };

  readonly sayLine = (text: string, done: () => void): void => {
    if (this.destroyed) return;
    const turn = this.stop();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (turn === this.turn) {
        this.release();
        this.show(HIDDEN);
      }
      done();
    };
    const ready = this.deps.voiced() && loudness(getSound()) > 0 ? this.known.get(text) : undefined;
    if (!ready) {
      this.show({ line: { file: "", durationMs: 0, text } });
      this.timer = setTimeout(finish, Math.max(3500, text.length * 52));
      return;
    }
    const audio = paced(new Audio(recordingUrl(this.deps.recapId, ready.file)));
    audio.volume = loudness(getSound());
    this.audio = audio;
    this.deps.sounding(true);
    this.show({ line: ready });
    const ended = () => {
      if (this.audio !== audio) return;
      this.timer = setTimeout(finish, 450);
    };
    audio.addEventListener("ended", ended);
    audio.addEventListener("error", ended);
    void audio.play().catch(ended);
    this.timer = setTimeout(finish, Math.max(ready.durationMs, 0) + 4000);
  };

  readonly knows = (text: string): boolean => this.known.has(text);

  async load(): Promise<void> {
    try {
      const response = await fetch(`${voiceUrl(this.deps.recapId)}/guide`, { cache: "no-store" });
      const lines = response.ok ? (((await response.json()) as { lines?: unknown } | null)?.lines ?? []) : [];
      if (this.destroyed || !Array.isArray(lines)) return;
      const known = new Map<string, SpokenPart>();
      for (const raw of lines) {
        const line = lineFrom({ line: raw });
        if (line) known.set(line.text, line);
      }
      this.known = known;
    } catch {
      return;
    }
  }

  readonly cancel = (): void => {
    if (this.view.line === null && this.audio === null) return;
    this.stop();
    this.show(HIDDEN);
  };

  elapsedMs(): number | null {
    return this.audio ? this.audio.currentTime * 1000 : null;
  }

  onVolume(): void {
    if (this.audio) this.audio.volume = loudness(getSound());
  }

  destroy(): void {
    this.stop();
    this.destroyed = true;
    this.listeners.clear();
  }

  private async speak(pointIndex: number, target: GuideTarget, turn: number, started: number): Promise<void> {
    let line: SpokenPart | null = null;
    try {
      const response = await fetch(`${voiceUrl(this.deps.recapId)}/guide?${guideQuery(pointIndex, target)}`, { cache: "no-store" });
      if (response.ok) line = lineFrom(await response.json());
    } catch {
      return;
    }
    if (!line || this.destroyed || turn !== this.turn || Date.now() - started > GUIDE_WAIT_MS || !this.deps.allowed() || loudness(getSound()) <= 0) return;
    this.play(line, turn);
  }

  private play(line: SpokenPart, turn: number): void {
    const audio = paced(new Audio(recordingUrl(this.deps.recapId, line.file)));
    audio.volume = loudness(getSound());
    this.audio = audio;
    this.deps.sounding(true);
    this.show({ line });
    const done = () => {
      if (this.audio !== audio) return;
      this.release();
      this.hideIn(GUIDE_HOLD_MS, turn);
    };
    audio.addEventListener("ended", done);
    audio.addEventListener("error", done);
    void audio.play().catch(done);
    this.hideIn(Math.min(GUIDE_LIMIT_MS, Math.max(line.durationMs, 0) + GUIDE_HOLD_MS + GUIDE_TEXT_MS / 2), turn);
  }

  private hideIn(ms: number, turn: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      if (turn !== this.turn) return;
      this.release();
      this.show(HIDDEN);
    }, ms);
  }

  private release(): void {
    const audio = this.audio;
    this.audio = null;
    if (!audio) return;
    audio.pause();
    this.deps.sounding(false);
  }

  private stop(): number {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.release();
    this.turn++;
    return this.turn;
  }

  private show(view: GuideView): void {
    if (view === this.view) return;
    this.view = view;
    for (const listener of [...this.listeners]) listener();
  }
}
