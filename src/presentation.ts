import { ACTION_REST_MS, actionLength } from "./player/pace.js";
import type { Scrolls } from "./player/scroll.js";

export type BeatKind = "say" | "do" | "show";
export type ActionName = "goto" | "click" | "fill" | "press" | "select" | "hover";
export type FindBy = "role" | "label" | "text" | "placeholder" | "css";
export type ChatLook = "terminal" | "web";
export type ChatPhase = "ask" | "answer" | "invite" | "recapp";
export const CHAT_LOOKS: readonly ChatLook[] = ["terminal", "web"];
export const CHAT_PHASES: readonly ChatPhase[] = ["ask", "answer", "invite", "recapp"];

export interface WaitExample {
  text: string;
  change?: true;
}

export interface BeatWait {
  ms: number;
  hint: string;
  button: string;
  ask: boolean;
  examples: WaitExample[];
}

export interface ChatScene {
  look: ChatLook;
  agent: string;
  project: string;
  request: string;
  work: string[];
  worked: string;
  answer: string;
  command: string;
  hint: string;
  preparing: string;
}

export interface Beat {
  kind: BeatKind;
  text: string;
  action: ActionName | "";
  find: FindBy | "";
  role: string;
  query: string;
  value: string;
  step?: number;
  muted?: true;
  outro?: true;
  mic?: true;
  chat?: ChatPhase;
  hold?: number;
  asked?: true;
  card?: string;
  wait?: BeatWait;
}

export interface Visual {
  kind: "none" | "mermaid";
  source: string;
  caption: string;
}

export interface SceneVisual {
  template: string;
  data: Record<string, unknown>;
  steps: Record<string, unknown>[];
}

export interface PointScene {
  visual: SceneVisual;
  stepMs: number[];
}

export interface Point {
  title: string;
  relatesTo: number[];
  beats: Beat[];
  visual: Visual;
  template?: string;
  scene?: PointScene | null;
  intro?: true;
  chat?: ChatScene;
  tag?: string;
}

export interface Presentation {
  points: Point[];
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Shot {
  file: string;
  url: string;
}

export interface PageShot {
  file: string;
  height: number;
}

export interface SnapshotScroll {
  from: number;
  aim: number;
  landed: number;
  result: number;
  before: PageShot | null;
  after: PageShot | null;
}

export interface Snapshot {
  id: number;
  pointIndex: number;
  beatIndex: number;
  file: string;
  url: string;
  status: number | null;
  box: Box | null;
  before: Shot | null;
  scroll?: SnapshotScroll | null;
}

export function scrollsOf(snapshot: Pick<Snapshot, "scroll"> | null | undefined): Scrolls | null {
  const scroll = snapshot?.scroll;
  if (!scroll) return null;
  const toTarget = scroll.before ? Math.abs(scroll.aim - scroll.from) : 0;
  const toResult = scroll.after ? Math.abs(scroll.result - scroll.landed) : 0;
  return toTarget > 0 || toResult > 0 ? { toTarget, toResult } : null;
}

export function beforeFileFor(file: string): string {
  return file.replace(/\.png$/, "-before.png");
}

export interface Failure {
  pointIndex: number;
  beatIndex: number;
  message: string;
}

export interface Segment {
  pointIndex: number;
  beatIndex: number;
  kind: BeatKind;
  start: number;
  end: number;
  snapshotId: number | null;
  failed: boolean;
  visualStep: number | null;
  clip?: SegmentClip | null;
  scrolls?: Scrolls | null;
}

export interface ClipWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface SegmentClip {
  file: string;
  durationMs: number;
  words?: ClipWord[];
}

export interface TimelineClip extends SegmentClip {
  pointIndex: number;
  beatIndex: number;
}

export interface Timeline {
  duration: number;
  viewport: { width: number; height: number };
  segments: Segment[];
  points: { start: number; end: number }[];
}

export const VIEWPORT = { width: 1280, height: 800 } as const;

const text = { type: "string" } as const;

const BEAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "text", "action", "find", "role", "query", "value"],
  properties: {
    kind: { type: "string", enum: ["say", "do"] },
    text,
    action: { type: "string", enum: ["", "goto", "click", "fill", "press", "select", "hover"] },
    find: { type: "string", enum: ["", "role", "label", "text", "placeholder", "css"] },
    role: text,
    query: text,
    value: text,
  },
} as const;

const SHOW_BEAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "text", "action", "find", "role", "query", "value", "step"],
  properties: {
    ...BEAT_SCHEMA.properties,
    kind: { type: "string", enum: ["say", "do", "show"] },
    step: { type: "integer" },
  },
} as const;

export const BEATS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["beats"],
  properties: { beats: { type: "array", items: BEAT_SCHEMA } },
} as const;

export interface VisualEntry {
  point: number;
  template: string;
  data: Record<string, unknown>;
  steps: Record<string, unknown>[];
  beats: Beat[];
}

export interface ShowAnswer {
  points: Point[];
  visuals: VisualEntry[];
}

export const SHOW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["points", "visuals"],
  properties: {
    points: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "relatesTo", "beats", "visual", "template"],
        properties: {
          title: text,
          relatesTo: { type: "array", items: { type: "integer" } },
          beats: { type: "array", items: SHOW_BEAT_SCHEMA },
          visual: {
            type: "object",
            additionalProperties: false,
            required: ["kind", "source", "caption"],
            properties: { kind: { type: "string", enum: ["none", "mermaid"] }, source: text, caption: text },
          },
          template: text,
        },
      },
    },
    visuals: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["point", "template", "data", "steps", "beats"],
        properties: {
          point: { type: "integer" },
          template: text,
          data: { type: "object" },
          steps: { type: "array", items: { type: "object" } },
          beats: { type: "array", items: SHOW_BEAT_SCHEMA },
        },
      },
    },
  },
} as const;

const SAY_MIN_MS = 1500;
const SAY_PAD_MS = 400;
const SAY_MS_PER_CHAR = 62;
export const SHOW_MIN_MS = 1200;
export const SPOKEN_PAD_MS = 250;
export const POINT_GAP_MS = 2000;

export function showLength(point: Point, beat: Beat, clip: Pick<SegmentClip, "durationMs"> | null = null): number {
  const needed = beat.step === undefined ? undefined : point.scene?.stepMs[beat.step];
  const told = clip ? Math.ceil(clip.durationMs) + ACTION_REST_MS : 0;
  return Math.max(SHOW_MIN_MS, Math.ceil(needed ?? 0), told);
}

export function beatLength(point: Point, beat: Beat, clip: SegmentClip | null = null, scrolls: Scrolls | null = null): number {
  if (beat.kind === "do") return actionLength(beat, clip, scrolls);
  if (beat.kind === "show") return showLength(point, beat, clip);
  const hold = beat.hold ?? 0;
  if (clip) return Math.ceil(clip.durationMs) + SPOKEN_PAD_MS + hold;
  return Math.max(SAY_MIN_MS, beat.text.length * SAY_MS_PER_CHAR + SAY_PAD_MS) + hold;
}

export function buildTimeline(presentation: Presentation, snapshots: Snapshot[], failures: Failure[], clips: readonly TimelineClip[] = []): Timeline {
  const segments: Segment[] = [];
  const points: { start: number; end: number }[] = [];
  const lastWithBeats = presentation.points.reduce((last, point, index) => (point.beats.length > 0 ? index : last), -1);
  let clock = 0;
  let current: number | null = null;
  presentation.points.forEach((point, pointIndex) => {
    const start = clock;
    const steps = point.scene?.visual.steps.length ?? 0;
    let visualStep: number | null = point.scene ? -1 : null;
    point.beats.forEach((beat, beatIndex) => {
      const found = clips.find((candidate) => candidate.pointIndex === pointIndex && candidate.beatIndex === beatIndex);
      const clip: SegmentClip | null = found ? { file: found.file, durationMs: found.durationMs } : null;
      if (clip && found?.words && found.words.length > 0) clip.words = found.words;
      const taken = snapshots.find((snapshot) => snapshot.pointIndex === pointIndex && snapshot.beatIndex === beatIndex);
      const failed = failures.some((failure) => failure.pointIndex === pointIndex && failure.beatIndex === beatIndex);
      const scrolls = beat.kind === "do" && !failed ? scrollsOf(taken) : null;
      const length = beatLength(point, beat, clip, scrolls);
      if (taken) current = taken.id;
      if (visualStep !== null && beat.kind === "show" && beat.step !== undefined && beat.step >= 0 && beat.step < steps) visualStep = beat.step;
      const segment: Segment = { pointIndex, beatIndex, kind: beat.kind, start: clock, end: clock + length, snapshotId: current, failed, visualStep };
      if (clip) segment.clip = clip;
      if (scrolls) segment.scrolls = scrolls;
      segments.push(segment);
      clock += length;
    });
    if (point.beats.length > 0 && pointIndex < lastWithBeats) clock += POINT_GAP_MS;
    points.push({ start, end: clock });
  });
  return { duration: clock, viewport: { ...VIEWPORT }, segments, points };
}
