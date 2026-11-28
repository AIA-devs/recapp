export interface DetectorSettings {
  level: number;
  raisedLevel: number;
  release: number;
  minSpeechMs: number;
  raisedMinSpeechMs: number;
  gapMs: number;
  maybeMs: number;
  hangoverMs: number;
  preRollMs: number;
  trailMs: number;
  maxMs: number;
  minHeldMs: number;
  roomMs: number;
  roomShare: number;
  overRoom: number;
  endOverRoom: number;
  voicePeak: number;
  voiceDrop: number;
  voiceShare: number;
  voiceTurns: number;
  voiceSpeechMs: number;
  voiceForgetMs: number;
  settleMs: number;
}

export const DETECTOR: DetectorSettings = {
  level: 0.02,
  raisedLevel: 0.06,
  release: 0.5,
  minSpeechMs: 180,
  raisedMinSpeechMs: 320,
  gapMs: 160,
  maybeMs: 1500,
  hangoverMs: 900,
  preRollMs: 500,
  trailMs: 250,
  maxMs: 20_000,
  minHeldMs: 300,
  roomMs: 6000,
  roomShare: 0.8,
  overRoom: 1.8,
  endOverRoom: 1.4,
  voicePeak: 0.9,
  voiceDrop: 0.45,
  voiceShare: 0.4,
  voiceTurns: 3,
  voiceSpeechMs: 600,
  voiceForgetMs: 180_000,
  settleMs: 2000,
};

export type DetectorEvent = { type: "maybe" } | { type: "start"; leadMs: number } | { type: "dropped" } | { type: "end"; reason: "silence" | "limit"; quietMs: number };

export type DetectorState = "quiet" | "maybe" | "speech";

interface Heard {
  level: number;
  ms: number;
}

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

export function shareOf(heard: readonly Heard[], share: number): number {
  const total = heard.reduce((sum, item) => sum + item.ms, 0);
  if (total <= 0) return 0;
  const sorted = [...heard].sort((a, b) => a.level - b.level);
  let passed = 0;
  for (const item of sorted) {
    passed += item.ms;
    if (passed >= total * share) return item.level;
  }
  return sorted.at(-1)?.level ?? 0;
}

function trimTo(heard: Heard[], ms: number): void {
  let total = heard.reduce((sum, item) => sum + item.ms, 0);
  while (heard.length > 1 && total - (heard[0]?.ms ?? 0) >= ms) total -= heard.shift()?.ms ?? 0;
}

const BINS_PER_DECIBEL = 2;
const LOWEST_DECIBELS = -90;

export class LevelHistogram {
  private readonly bins = new Float64Array(-LOWEST_DECIBELS * BINS_PER_DECIBEL + 1);
  private total = 0;

  add(level: number, ms: number): void {
    const decibels = level > 0 ? 20 * Math.log10(level) : LOWEST_DECIBELS;
    const bin = Math.max(0, Math.min(this.bins.length - 1, Math.round((decibels - LOWEST_DECIBELS) * BINS_PER_DECIBEL)));
    this.bins[bin] = (this.bins[bin] ?? 0) + ms;
    this.total += ms;
  }

  get ms(): number {
    return this.total;
  }

  share(share: number): number {
    if (this.total <= 0) return 0;
    let passed = 0;
    for (let bin = 0; bin < this.bins.length; bin++) {
      passed += this.bins[bin] ?? 0;
      if (passed >= this.total * share) return 10 ** ((bin / BINS_PER_DECIBEL + LOWEST_DECIBELS) / 20);
    }
    return 1;
  }

  clear(): void {
    this.bins.fill(0);
    this.total = 0;
  }
}

export class SpeechDetector {
  private current: DetectorState = "quiet";
  private loudMs = 0;
  private quietMs = 0;
  private sinceMs = 0;
  private clockMs = 0;
  private room: Heard[] = [];
  private pending: Heard[] = [];
  private turn: Heard[] = [];
  private readonly voice = new LevelHistogram();
  private roomAtStart = 0;
  private startLevel = 0;
  private voices: { level: number; at: number }[] = [];

  constructor(private readonly settings: DetectorSettings = DETECTOR) {}

  get state(): DetectorState {
    return this.current;
  }

  roomLevel(): number {
    return shareOf(this.room, this.settings.roomShare);
  }

  knownVoice(): number {
    const recent = this.voices.filter((voice) => this.clockMs - voice.at <= this.settings.voiceForgetMs).map((voice) => voice.level);
    if (recent.length === 0) return 0;
    recent.sort((a, b) => a - b);
    return recent[Math.floor((recent.length - 1) / 2)] ?? 0;
  }

  startThreshold(raised: boolean): number {
    return Math.max(thresholdOf(this.settings, raised), this.roomLevel() * this.settings.overRoom, this.knownVoice() * this.settings.voiceShare);
  }

  turnVoice(): number {
    return this.voice.share(this.settings.voicePeak);
  }

  endThreshold(raised: boolean): number {
    return Math.max(thresholdOf(this.settings, raised) * this.settings.release, this.roomAtStart * this.settings.endOverRoom, this.turnVoice() * this.settings.voiceDrop);
  }

  reset(): void {
    this.current = "quiet";
    this.loudMs = 0;
    this.quietMs = 0;
    this.sinceMs = 0;
    this.pending = [];
    this.turn = [];
    this.voice.clear();
  }

  clear(): void {
    this.reset();
    this.clockMs = 0;
    this.room = [];
    this.voices = [];
  }

  feed(level: number, ms: number, raised = false): DetectorEvent[] {
    this.clockMs += ms;
    const events: DetectorEvent[] = [];

    if (this.current === "quiet") {
      const on = this.startThreshold(raised);
      if (level < on || this.clockMs <= this.settings.settleMs) {
        this.hear(this.room, level, ms);
        return events;
      }
      this.current = "maybe";
      this.loudMs = 0;
      this.quietMs = 0;
      this.sinceMs = 0;
      this.startLevel = on;
      this.roomAtStart = this.roomLevel();
      events.push({ type: "maybe" });
    }

    if (this.current === "maybe") {
      const on = Math.max(this.startLevel, this.startThreshold(raised));
      const off = Math.max(on * this.settings.release, this.roomAtStart * this.settings.endOverRoom);
      const needed = raised ? this.settings.raisedMinSpeechMs : this.settings.minSpeechMs;
      this.sinceMs += ms;
      this.pending.push({ level, ms });
      if (level >= on) {
        this.loudMs += ms;
        this.quietMs = 0;
      } else if (level < off) {
        this.quietMs += ms;
      }
      if (this.loudMs >= needed) {
        this.current = "speech";
        this.quietMs = 0;
        this.turn = this.pending;
        this.pending = [];
        for (const heard of this.turn) this.voice.add(heard.level, heard.ms);
        events.push({ type: "start", leadMs: this.sinceMs });
      } else if (this.quietMs > this.settings.gapMs || this.sinceMs > this.settings.maybeMs) {
        for (const heard of this.pending) this.hear(this.room, heard.level, heard.ms);
        this.reset();
        events.push({ type: "dropped" });
      }
      return events;
    }

    this.sinceMs += ms;
    this.turn.push({ level, ms });
    this.voice.add(level, ms);
    if (level >= this.endThreshold(raised)) this.quietMs = 0;
    else this.quietMs += ms;
    if (this.quietMs >= this.settings.hangoverMs) {
      const quietMs = this.quietMs;
      this.finish(quietMs, true);
      events.push({ type: "end", reason: "silence", quietMs });
    } else if (this.sinceMs >= this.settings.maxMs) {
      const quietMs = this.quietMs;
      this.finish(this.settings.roomMs, false);
      events.push({ type: "end", reason: "limit", quietMs });
    }
    return events;
  }

  private finish(roomMs: number, learn: boolean): void {
    let left = roomMs;
    const last: Heard[] = [];
    for (let index = this.turn.length - 1; index >= 0 && left > 0; index--) {
      const heard = this.turn[index];
      if (!heard) break;
      last.unshift(heard);
      left -= heard.ms;
    }
    for (const heard of last) this.hear(this.room, heard.level, heard.ms);
    if (learn && this.voice.ms - this.quietMs >= this.settings.voiceSpeechMs) {
      this.voices.push({ level: this.turnVoice(), at: this.clockMs });
      this.voices = this.voices.slice(-this.settings.voiceTurns);
    }
    this.reset();
  }

  private hear(into: Heard[], level: number, ms: number): void {
    into.push({ level, ms });
    trimTo(into, this.settings.roomMs);
  }
}
