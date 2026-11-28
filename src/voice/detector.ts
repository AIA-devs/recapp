export interface DetectorSettings {
  level: number;
  raisedLevel: number;
  release: number;
  minSpeechMs: number;
  raisedMinSpeechMs: number;
  gapMs: number;
  hangoverMs: number;
  preRollMs: number;
  trailMs: number;
  maxMs: number;
  minHeldMs: number;
}

export const DETECTOR: DetectorSettings = {
  level: 0.02,
  raisedLevel: 0.06,
  release: 0.5,
  minSpeechMs: 180,
  raisedMinSpeechMs: 320,
  gapMs: 160,
  hangoverMs: 900,
  preRollMs: 500,
  trailMs: 250,
  maxMs: 58_000,
  minHeldMs: 300,
};

export type DetectorEvent = { type: "maybe" } | { type: "start"; leadMs: number } | { type: "dropped" } | { type: "end"; reason: "silence" | "limit"; quietMs: number };

export type DetectorState = "quiet" | "maybe" | "speech";

export function levelOf(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let index = 0; index < samples.length; index++) {
    const sample = samples[index] ?? 0;
    sum += sample * sample;
  }
  return Math.sqrt(sum / samples.length);
}

export function thresholdOf(settings: DetectorSettings, raised: boolean): number {
  return raised ? settings.raisedLevel : settings.level;
}

export class SpeechDetector {
  private current: DetectorState = "quiet";
  private loudMs = 0;
  private quietMs = 0;
  private sinceMs = 0;

  constructor(private readonly settings: DetectorSettings = DETECTOR) {}

  get state(): DetectorState {
    return this.current;
  }

  reset(): void {
    this.current = "quiet";
    this.loudMs = 0;
    this.quietMs = 0;
    this.sinceMs = 0;
  }

  feed(level: number, ms: number, raised = false): DetectorEvent[] {
    const on = thresholdOf(this.settings, raised);
    const off = on * this.settings.release;
    const needed = raised ? this.settings.raisedMinSpeechMs : this.settings.minSpeechMs;
    const events: DetectorEvent[] = [];

    if (this.current === "quiet") {
      if (level < on) return events;
      this.current = "maybe";
      this.loudMs = 0;
      this.quietMs = 0;
      this.sinceMs = 0;
      events.push({ type: "maybe" });
    }

    if (this.current === "maybe") {
      this.sinceMs += ms;
      if (level >= on) {
        this.loudMs += ms;
        this.quietMs = 0;
      } else if (level < off) {
        this.quietMs += ms;
      }
      if (this.loudMs >= needed) {
        this.current = "speech";
        this.quietMs = 0;
        events.push({ type: "start", leadMs: this.sinceMs });
      } else if (this.quietMs > this.settings.gapMs) {
        this.reset();
        events.push({ type: "dropped" });
      }
      return events;
    }

    this.sinceMs += ms;
    if (level >= off) this.quietMs = 0;
    else this.quietMs += ms;
    if (this.quietMs >= this.settings.hangoverMs) {
      const quietMs = this.quietMs;
      this.reset();
      events.push({ type: "end", reason: "silence", quietMs });
    } else if (this.sinceMs >= this.settings.maxMs) {
      const quietMs = this.quietMs;
      this.reset();
      events.push({ type: "end", reason: "limit", quietMs });
    }
    return events;
  }
}
