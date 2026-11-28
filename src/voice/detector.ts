export interface DetectorSettings {
  level: number;
  raisedLevel: number;
  release: number;
  startOverFloorDb: number;
  voiceOverFloorDb: number;
  floorLowestDb: number;
  floorRiseDbPerS: number;
  floorDriftDbPerS: number;
  steadyMs: number;
  steadySpreadDb: number;
  minSpeechMs: number;
  raisedMinSpeechMs: number;
  gapMs: number;
  voiceRunMs: number;
  hangoverMs: number;
  preRollMs: number;
  trailMs: number;
  maxMs: number;
  highPassHz: number;
}

export const DETECTOR: DetectorSettings = {
  level: 0.025,
  raisedLevel: 0.06,
  release: 0.5,
  startOverFloorDb: 14,
  voiceOverFloorDb: 6,
  floorLowestDb: -70,
  floorRiseDbPerS: 15,
  floorDriftDbPerS: 1,
  steadyMs: 300,
  steadySpreadDb: 6,
  minSpeechMs: 240,
  raisedMinSpeechMs: 320,
  gapMs: 160,
  voiceRunMs: 60,
  hangoverMs: 900,
  preRollMs: 500,
  trailMs: 250,
  maxMs: 58_000,
  highPassHz: 150,
};

export type DetectorEvent = { type: "maybe" } | { type: "start"; leadMs: number } | { type: "dropped" } | { type: "end"; reason: "silence" | "limit" | "cut"; quietMs: number };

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

export function decibels(level: number): number {
  return level > 0 ? 20 * Math.log10(level) : Number.NEGATIVE_INFINITY;
}

function linear(db: number): number {
  return 10 ** (db / 20);
}

export class HighPass {
  private readonly keep: number;
  private lastIn = 0;
  private lastOut = 0;

  constructor(sampleRate: number, cutoffHz: number) {
    const rc = 1 / (2 * Math.PI * cutoffHz);
    this.keep = rc / (rc + 1 / sampleRate);
  }

  level(chunk: ArrayLike<number>): number {
    if (chunk.length === 0) return 0;
    let sum = 0;
    for (let index = 0; index < chunk.length; index++) {
      const sample = chunk[index] ?? 0;
      this.lastOut = this.keep * (this.lastOut + sample - this.lastIn);
      this.lastIn = sample;
      sum += this.lastOut * this.lastOut;
    }
    return Math.sqrt(sum / chunk.length);
  }
}

export class SpeechDetector {
  private current: DetectorState = "quiet";
  private loudMs = 0;
  private quietMs = 0;
  private sinceMs = 0;
  private runMs = 0;
  private floorDb: number;
  private recent: { db: number; ms: number }[] = [];
  private recentMs = 0;

  constructor(private readonly settings: DetectorSettings = DETECTOR) {
    this.floorDb = settings.floorLowestDb;
  }

  get state(): DetectorState {
    return this.current;
  }

  reset(): void {
    this.current = "quiet";
    this.loudMs = 0;
    this.quietMs = 0;
    this.sinceMs = 0;
    this.runMs = 0;
  }

  cut(): DetectorEvent | null {
    const state = this.current;
    const quietMs = this.quietMs;
    this.reset();
    if (state === "speech") return { type: "end", reason: "cut", quietMs };
    if (state === "maybe") return { type: "dropped" };
    return null;
  }

  thresholds(raised = false): { on: number; off: number } {
    const base = thresholdOf(this.settings, raised);
    return {
      on: Math.max(base, linear(this.floorDb + this.settings.startOverFloorDb)),
      off: Math.max(base * this.settings.release, linear(this.floorDb + this.settings.voiceOverFloorDb)),
    };
  }

  feed(level: number, ms: number, raised = false): DetectorEvent[] {
    this.track(level, ms);
    const { on, off } = this.thresholds(raised);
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
        this.runMs = 0;
        events.push({ type: "start", leadMs: this.sinceMs });
      } else if (this.quietMs > this.settings.gapMs) {
        this.reset();
        events.push({ type: "dropped" });
      }
      return events;
    }

    this.sinceMs += ms;
    if (level >= off) {
      this.runMs += ms;
      this.quietMs = this.runMs >= this.settings.voiceRunMs ? 0 : this.quietMs + ms;
    } else {
      this.runMs = 0;
      this.quietMs += ms;
    }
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

  private track(level: number, ms: number): void {
    const db = Math.max(this.settings.floorLowestDb, decibels(level));
    this.recent.push({ db, ms });
    this.recentMs += ms;
    while (this.recent.length > 1 && this.recentMs - (this.recent[0]?.ms ?? 0) >= this.settings.steadyMs) this.recentMs -= this.recent.shift()?.ms ?? 0;
    if (db < this.floorDb) {
      this.floorDb = db;
      return;
    }
    let low = db;
    let high = db;
    for (const entry of this.recent) {
      low = Math.min(low, entry.db);
      high = Math.max(high, entry.db);
    }
    const steady = this.recentMs >= this.settings.steadyMs && high - low <= this.settings.steadySpreadDb;
    const rise = ((steady ? this.settings.floorRiseDbPerS : this.settings.floorDriftDbPerS) * ms) / 1000;
    this.floorDb = Math.max(this.floorDb, Math.min(low, this.floorDb + rise));
  }
}
