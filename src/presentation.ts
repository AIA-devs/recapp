export type BeatKind = "say" | "do";
export type ActionName = "goto" | "click" | "fill" | "press" | "select" | "hover";
export type FindBy = "role" | "label" | "text" | "placeholder" | "css";

export interface Beat {
  kind: BeatKind;
  text: string;
  action: ActionName | "";
  find: FindBy | "";
  role: string;
  query: string;
  value: string;
}

export interface Visual {
  kind: "none" | "mermaid";
  source: string;
  caption: string;
}

export interface Point {
  title: string;
  relatesTo: number[];
  beats: Beat[];
  visual: Visual;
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

export interface Snapshot {
  id: number;
  pointIndex: number;
  beatIndex: number;
  file: string;
  url: string;
  status: number | null;
  box: Box | null;
  before: Shot | null;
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

export const BEATS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["beats"],
  properties: { beats: { type: "array", items: BEAT_SCHEMA } },
} as const;

export const PRESENTATION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["points"],
  properties: {
    points: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "relatesTo", "beats", "visual"],
        properties: {
          title: text,
          relatesTo: { type: "array", items: { type: "integer" } },
          beats: { type: "array", items: BEAT_SCHEMA },
          visual: {
            type: "object",
            additionalProperties: false,
            required: ["kind", "source", "caption"],
            properties: { kind: { type: "string", enum: ["none", "mermaid"] }, source: text, caption: text },
          },
        },
      },
    },
  },
} as const;

const DO_MS = 1200;
const SAY_MIN_MS = 1500;
const SAY_PAD_MS = 400;
const SAY_MS_PER_CHAR = 62;

export function buildTimeline(presentation: Presentation, snapshots: Snapshot[], failures: Failure[]): Timeline {
  const segments: Segment[] = [];
  const points: { start: number; end: number }[] = [];
  let clock = 0;
  let current: number | null = null;
  presentation.points.forEach((point, pointIndex) => {
    const start = clock;
    point.beats.forEach((beat, beatIndex) => {
      const length = beat.kind === "do" ? DO_MS : Math.max(SAY_MIN_MS, beat.text.length * SAY_MS_PER_CHAR + SAY_PAD_MS);
      const taken = snapshots.find((snapshot) => snapshot.pointIndex === pointIndex && snapshot.beatIndex === beatIndex);
      if (taken) current = taken.id;
      const failed = failures.some((failure) => failure.pointIndex === pointIndex && failure.beatIndex === beatIndex);
      segments.push({ pointIndex, beatIndex, kind: beat.kind, start: clock, end: clock + length, snapshotId: current, failed });
      clock += length;
    });
    points.push({ start, end: clock });
  });
  return { duration: clock, viewport: { ...VIEWPORT }, segments, points };
}
