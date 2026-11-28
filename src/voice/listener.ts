import { DETECTOR, levelOf, SpeechDetector, type DetectorSettings } from "./detector.js";

const KEPT_MS = 2500;
const LIMIT_MS = 60_000;

export type ListenerEvent =
  | { type: "level"; level: number }
  | { type: "maybe" }
  | { type: "start"; held: boolean }
  | { type: "dropped" }
  | { type: "end"; samples: Float32Array; sampleRate: number; held: boolean };

export class Listener {
  private readonly detector: SpeechDetector;
  private kept: Float32Array[] = [];
  private keptSamples = 0;
  private recorded: Float32Array[] | null = null;
  private recordedSamples = 0;
  private open = false;
  private held = false;

  constructor(
    readonly sampleRate: number,
    private readonly emit: (event: ListenerEvent) => void,
    private readonly settings: DetectorSettings = DETECTOR,
  ) {
    this.detector = new SpeechDetector(settings);
  }

  get recording(): boolean {
    return this.recorded !== null;
  }

  setOpen(open: boolean): void {
    if (open === this.open) return;
    this.open = open;
    if (open || this.held) return;
    const wasMaybe = this.detector.state === "maybe";
    const wasSpeaking = this.recorded !== null;
    this.detector.clear();
    this.forget();
    if (wasMaybe || wasSpeaking) this.emit({ type: "dropped" });
  }

  hold(): void {
    if (this.held) return;
    if (this.recorded !== null) this.emit({ type: "dropped" });
    this.detector.reset();
    this.forget();
    this.held = true;
    this.recorded = [];
    this.recordedSamples = 0;
    this.emit({ type: "start", held: true });
  }

  release(): void {
    if (!this.held) return;
    this.held = false;
    const samples = this.take(0);
    if (this.ms(samples.length) < this.settings.minHeldMs) this.emit({ type: "dropped" });
    else this.emit({ type: "end", samples, sampleRate: this.sampleRate, held: true });
  }

  feed(chunk: Float32Array, raised = false): void {
    const level = levelOf(chunk);
    this.emit({ type: "level", level });
    if (this.held) {
      this.record(chunk);
      if (this.ms(this.recordedSamples) >= LIMIT_MS) this.release();
      return;
    }
    if (!this.open) return;
    this.keep(chunk);
    if (this.recorded !== null) this.record(chunk);
    for (const event of this.detector.feed(level, this.ms(chunk.length), raised)) {
      if (event.type === "maybe") this.emit({ type: "maybe" });
      if (event.type === "dropped") this.emit({ type: "dropped" });
      if (event.type === "start") {
        this.begin(event.leadMs + this.settings.preRollMs);
        this.emit({ type: "start", held: false });
      }
      if (event.type === "end") {
        const samples = this.take(Math.max(0, event.quietMs - this.settings.trailMs));
        this.emit({ type: "end", samples, sampleRate: this.sampleRate, held: false });
      }
    }
  }

  private ms(samples: number): number {
    return (samples / this.sampleRate) * 1000;
  }

  private samplesIn(ms: number): number {
    return Math.round((ms / 1000) * this.sampleRate);
  }

  private keep(chunk: Float32Array): void {
    this.kept.push(chunk);
    this.keptSamples += chunk.length;
    const most = this.samplesIn(KEPT_MS);
    while (this.kept.length > 1 && this.keptSamples - (this.kept[0]?.length ?? 0) >= most) {
      this.keptSamples -= this.kept.shift()?.length ?? 0;
    }
  }

  private record(chunk: Float32Array): void {
    if (this.recorded === null) return;
    const room = this.samplesIn(LIMIT_MS) - this.recordedSamples;
    if (room <= 0) return;
    const part = chunk.length > room ? chunk.subarray(0, room) : chunk;
    this.recorded.push(part);
    this.recordedSamples += part.length;
  }

  private begin(leadMs: number): void {
    const wanted = Math.min(this.keptSamples, this.samplesIn(leadMs));
    const all = join(this.kept, this.keptSamples);
    const lead = all.slice(all.length - wanted);
    this.recorded = [lead];
    this.recordedSamples = lead.length;
  }

  private take(trimMs: number): Float32Array {
    const all = join(this.recorded ?? [], this.recordedSamples);
    this.recorded = null;
    this.recordedSamples = 0;
    const trim = Math.min(all.length, this.samplesIn(trimMs));
    return trim > 0 ? all.slice(0, all.length - trim) : all;
  }

  private forget(): void {
    this.kept = [];
    this.keptSamples = 0;
    this.recorded = null;
    this.recordedSamples = 0;
  }
}

function join(chunks: readonly Float32Array[], total: number): Float32Array {
  const all = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return all;
}
