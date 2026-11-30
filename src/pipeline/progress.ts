import { buildTimeline, SHOW_PACE, type Presentation, type Timeline, type TimelineClip } from "../presentation.js";
import type { Narration, NarrationClip, Recap } from "../recap.js";
import type { Line } from "./narration.js";

export interface Voice {
  provider: string;
  model: string;
  voiceId: string;
  lines(presentation: Presentation): Line[];
  clip(text: string): Omit<NarrationClip, "pointIndex" | "beatIndex"> | null;
  stopped(): boolean;
}

export function preparedTimeline(presentation: Presentation, recap: Pick<Recap, "snapshots" | "failures">, clips: readonly TimelineClip[], prepared: number): Timeline {
  const timeline = buildTimeline(presentation, recap.snapshots, recap.failures, clips, SHOW_PACE);
  const next = timeline.points[prepared];
  if (prepared < presentation.points.length && next) timeline.prepared = next.start;
  return timeline;
}

export class Progress {
  private written = false;
  private recorded = 0;
  private drawing = new Set<number>();
  private voice: Voice | null | undefined = undefined;
  private shown = 0;
  private waiting: (() => void)[] = [];
  private readonly settledStages = new Set<string>();

  constructor(
    private readonly recap: Recap,
    private readonly save: () => Promise<void>,
    private readonly run: readonly string[] = recap.stages.map((state) => state.name),
  ) {
    if (recap.presentation && !this.has("script")) this.showWritten();
  }

  private has(stage: string): boolean {
    return this.run.includes(stage);
  }

  private changed(): void {
    const waiting = this.waiting;
    this.waiting = [];
    for (const wake of waiting) wake();
  }

  change(): Promise<void> {
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  showWritten(): void {
    const points = this.recap.presentation?.points ?? [];
    this.written = true;
    this.drawing = new Set(this.has("visuals") ? points.flatMap((point, index) => ((point.template ?? "").trim() !== "" ? [index] : [])) : []);
    if (!this.has("narration")) this.voice = null;
    this.changed();
  }

  async whenWritten(): Promise<boolean> {
    while (!this.written) {
      if (this.settledStages.has("script")) return false;
      await this.change();
    }
    return true;
  }

  stageSettled(stage: string): void {
    this.settledStages.add(stage);
    if (stage === "visuals") this.drawing.clear();
    if (stage === "narration" && this.voice === undefined) this.voice = null;
    this.changed();
  }

  pointRecorded(pointIndex: number): void {
    this.recorded = Math.max(this.recorded, pointIndex + 1);
    this.changed();
  }

  visualSettled(pointIndex: number): void {
    if (this.drawing.delete(pointIndex)) this.changed();
  }

  awaitsVisual(pointIndex: number): boolean {
    return this.drawing.has(pointIndex);
  }

  async whenDrawn(pointIndex: number): Promise<void> {
    while (this.drawing.has(pointIndex)) await this.change();
  }

  speakWith(voice: Voice | null): void {
    this.voice = voice;
    this.changed();
  }

  allRecordedAndDrawn(): boolean {
    const total = this.recap.presentation?.points.length ?? 0;
    return this.written && this.drawing.size === 0 && (this.recorded >= total || this.settledStages.has("snapshots") || !this.has("snapshots"));
  }

  private spoken(pointIndex: number, lines: readonly Line[]): boolean {
    const voice = this.voice;
    if (voice === undefined) return false;
    if (voice === null || voice.stopped()) return true;
    return lines.every((line) => line.pointIndex !== pointIndex || voice.clip(line.text) !== null);
  }

  preparedPoints(): number {
    const presentation = this.recap.presentation;
    if (!presentation || !this.written) return 0;
    const lines = this.voice ? this.voice.lines(presentation) : [];
    let count = 0;
    while (count < presentation.points.length && count < this.recorded && !this.drawing.has(count) && this.spoken(count, lines)) count++;
    return count;
  }

  private narration(presentation: Presentation, prepared: number): Narration | null {
    const voice = this.voice;
    if (!voice) return null;
    const clips: NarrationClip[] = [];
    let characters = 0;
    for (const line of voice.lines(presentation)) {
      if (line.pointIndex >= prepared) continue;
      const clip = voice.clip(line.text);
      if (!clip) continue;
      clips.push({ pointIndex: line.pointIndex, beatIndex: line.beatIndex, ...clip });
      characters += line.text.length;
    }
    return { provider: voice.provider, model: voice.model, voiceId: voice.voiceId, characters, clips };
  }

  async publish(): Promise<void> {
    const presentation = this.recap.presentation;
    if (!presentation) return;
    const prepared = Math.max(this.shown, this.preparedPoints());
    if (prepared === 0) return;
    const narration = this.narration(presentation, prepared);
    const timeline = preparedTimeline(presentation, this.recap, narration?.clips ?? [], prepared);
    if (prepared === this.shown && JSON.stringify(timeline) === JSON.stringify(this.recap.timeline)) return;
    this.shown = prepared;
    if (narration && narration.clips.length > 0) this.recap.narration = narration;
    this.recap.timeline = timeline;
    await this.save();
  }

  async close(failed: boolean): Promise<void> {
    const timeline = this.recap.timeline;
    if (!timeline || timeline.prepared === undefined) return;
    if (failed) {
      this.recap.timeline = null;
      await this.save();
      return;
    }
    await this.publish();
  }
}
