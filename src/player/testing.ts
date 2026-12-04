import { buildTimeline, type ActionName, type Beat, type Box, type Failure, type Presentation, type Segment, type Snapshot, type Timeline } from "../presentation.js";
import { DESKTOP, PHONE, TABLET } from "../viewport.js";
import type { Clock, FrameScheduler, Leader } from "./clock.js";
import { showOf, type Show, type ShowSource } from "./frame.js";
import { segmentPace, type ActionPace } from "./pace.js";

export class TestFrames implements FrameScheduler {
  private current = 1000;
  private nextHandle = 1;
  private readonly pending = new Map<number, (now: number) => void>();

  now(): number {
    return this.current;
  }

  request(callback: (now: number) => void): number {
    const handle = this.nextHandle++;
    this.pending.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.pending.delete(handle);
  }

  get waiting(): number {
    return this.pending.size;
  }

  advance(ms: number, step = 16): void {
    let left = ms;
    while (left > 0) {
      const delta = Math.min(step, left);
      left -= delta;
      this.current += delta;
      const callbacks = [...this.pending.values()];
      this.pending.clear();
      for (const callback of callbacks) callback(this.current);
    }
  }

  idle(ms: number): void {
    this.current += ms;
  }
}

const quiet = { kind: "none", source: "", caption: "" } as const;

function act(text: string, action: ActionName, value = ""): Beat {
  return { kind: "do", text, action, find: action === "goto" || action === "viewport" ? "" : "role", role: "button", query: text, value };
}

export const VOTE_BOX: Box = { x: 100, y: 200, width: 40, height: 20 };
export const NAME_BOX: Box = { x: 500, y: 100, width: 200, height: 30 };
export const DIAGRAM = "flowchart LR\n  A --> B";

export interface SampleOptions {
  failFill?: boolean;
  noBefore?: boolean;
}

export function sampleSource(options: SampleOptions = {}): ShowSource {
  const presentation: Presentation = {
    points: [
      { title: "Open the board", relatesTo: [1], beats: [act("Open the board", "goto", "/"), say("Here is the board.")], visual: quiet },
      {
        title: "Vote",
        relatesTo: [1],
        beats: [say("I will vote for the first idea."), act("Vote", "click"), say("It moved up."), act("Type a name", "fill", "Ann"), say("Done.")],
        visual: quiet,
      },
      { title: "How it works", relatesTo: [2], beats: [say("The vote goes to the server and back.")], visual: { kind: "mermaid", source: DIAGRAM, caption: "One vote" } },
    ],
  };
  const snapshots: Snapshot[] = [
    { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null },
    {
      id: 1,
      pointIndex: 1,
      beatIndex: 1,
      file: "0001.png",
      url: "http://localhost:4000/",
      status: 200,
      box: VOTE_BOX,
      before: options.noBefore ? null : { file: "0001-before.png", url: "http://localhost:4000/#ideas" },
    },
  ];
  if (!options.failFill) {
    snapshots.push({
      id: 2,
      pointIndex: 1,
      beatIndex: 3,
      file: "0002.png",
      url: "http://localhost:4000/?name=Ann",
      status: 200,
      box: NAME_BOX,
      before: options.noBefore ? null : { file: "0002-before.png", url: "http://localhost:4000/" },
    });
  }
  const failures: Failure[] = options.failFill ? [{ pointIndex: 1, beatIndex: 3, message: "No textbox named Type a name" }] : [];
  return { presentation, timeline: buildTimeline(presentation, snapshots, failures), snapshots, failures };
}

export const MENU_BOX: Box = { x: 330, y: 20, width: 40, height: 40 };

export function resizedSource(): ShowSource {
  const url = "http://localhost:4000/";
  const presentation: Presentation = {
    points: [
      { title: "Open the board", relatesTo: [1], beats: [act("Open the board", "goto", "/"), act("Vote", "click"), say("It moved up.")], visual: quiet },
      { title: "On a phone", relatesTo: [1], beats: [act("Make the window as small as a phone", "viewport", "phone"), say("The board fits."), act("Open the menu", "click"), say("Done.")], visual: quiet },
    ],
  };
  const snapshots: Snapshot[] = [
    { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url, status: 200, box: null, before: null },
    { id: 1, pointIndex: 0, beatIndex: 1, file: "0001.png", url, status: 200, box: VOTE_BOX, before: { file: "0001-before.png", url } },
    { id: 2, pointIndex: 1, beatIndex: 0, file: "0002.png", url, status: 200, box: null, before: null, viewport: { ...PHONE } },
    { id: 3, pointIndex: 1, beatIndex: 2, file: "0003.png", url, status: 200, box: MENU_BOX, before: { file: "0003-before.png", url }, viewport: { ...PHONE } },
  ];
  return { presentation, timeline: buildTimeline(presentation, snapshots, []), snapshots, failures: [] };
}

export function sideSource(): ShowSource {
  const url = "http://localhost:4000/";
  const presentation: Presentation = {
    points: [
      {
        title: "Three sizes",
        relatesTo: [1],
        beats: [act("Open the board", "goto", "/"), act("Phone, tablet and desktop side by side", "viewport", "phone, tablet, desktop"), say("Each size has its own layout."), act("Open the menu", "click"), say("The menu opens on the phone."), act("Back to the desktop", "viewport", "desktop")],
        visual: quiet,
      },
    ],
  };
  const side = (id: string) => [
    { file: `${id}-side1.png`, viewport: { ...TABLET } },
    { file: `${id}-side2.png`, viewport: { ...DESKTOP } },
  ];
  const snapshots: Snapshot[] = [
    { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url, status: 200, box: null, before: null },
    { id: 1, pointIndex: 0, beatIndex: 1, file: "0001.png", url, status: 200, box: null, before: null, viewport: { ...PHONE }, side: side("0001") },
    { id: 2, pointIndex: 0, beatIndex: 3, file: "0002.png", url, status: 200, box: MENU_BOX, before: { file: "0002-before.png", url }, viewport: { ...PHONE }, side: side("0002") },
    { id: 3, pointIndex: 0, beatIndex: 5, file: "0003.png", url, status: 200, box: null, before: null },
  ];
  return { presentation, timeline: buildTimeline(presentation, snapshots, []), snapshots, failures: [] };
}

export function sampleShow(options: SampleOptions = {}): Show {
  return showOf(sampleSource(options));
}

export function segmentOf(show: Show, pointIndex: number, beatIndex: number): Segment {
  const segment = show.timeline.segments.find((candidate) => candidate.pointIndex === pointIndex && candidate.beatIndex === beatIndex);
  if (!segment) throw new Error(`No segment for ${pointIndex}.${beatIndex}`);
  return segment;
}

export function paceOf(show: Show, segment: Segment): ActionPace {
  const beat = show.points[segment.pointIndex]?.beats[segment.beatIndex];
  if (!beat) throw new Error(`No beat for ${segment.pointIndex}.${segment.beatIndex}`);
  return segmentPace(beat, segment);
}

export function at(segment: Segment, progress: number): number {
  return segment.start + (segment.end - segment.start) * progress;
}

export function say(text: string): Beat {
  return { kind: "say", text, action: "", find: "", role: "", query: "", value: "" };
}

export function timelineOf(points: Presentation["points"]): Timeline {
  return buildTimeline({ points }, [], []);
}

export class ManualClock implements Clock {
  private time = 0;
  private running = false;
  refuse = false;
  leader: Leader | null = null;
  private readonly ticks = new Set<(time: number) => void>();
  private readonly stops = new Set<() => void>();

  now(): number {
    return this.time;
  }

  playing(): boolean {
    return this.running;
  }

  play(): void {
    if (!this.refuse) this.running = true;
  }

  pause(): void {
    const was = this.running;
    this.running = false;
    if (was) for (const listener of [...this.stops]) listener();
  }

  seek(time: number): void {
    this.time = time;
  }

  tick(listener: (time: number) => void): () => void {
    this.ticks.add(listener);
    return () => this.ticks.delete(listener);
  }

  stopped(listener: () => void): () => void {
    this.stops.add(listener);
    return () => this.stops.delete(listener);
  }

  runOn(ms: number, ticking = true): void {
    if (!this.running) return;
    this.time += ms;
    if (ticking) for (const listener of [...this.ticks]) listener(this.time);
  }

  follow(leader: Leader | null): void {
    this.leader = leader;
  }

  speed(): void {}

  stopByItself(): void {
    this.pause();
  }
}
