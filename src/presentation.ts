import { FIGURE_REQUEST_SCHEMA } from "./figures/request.js";
import { ACTION_REST_MS, actionLength } from "./player/pace.js";
import type { Scrolls } from "./player/scroll.js";
import type { StagedQuestion } from "./staged.js";
import { DESKTOP, type Size } from "./viewport.js";

export type BeatKind = "say" | "do" | "show";
export type ActionName = "goto" | "click" | "fill" | "press" | "select" | "hover" | "viewport";
export const ACTION_NAMES: readonly ActionName[] = ["goto", "click", "fill", "press", "select", "hover", "viewport"];
export type FindBy = "role" | "label" | "text" | "placeholder" | "css";
export type TurnExpect = "page" | "open" | "ask" | "change";
export const TURN_EXPECTS: readonly TurnExpect[] = ["page", "open", "ask", "change"];

export interface Turn {
  expect: TurnExpect;
  hint: string;
  wait: number;
  reacts: string;
  skip: number;
  place?: string;
  node?: string;
  question?: string;
  match?: string[];
  change?: string;
  mark?: string;
  free?: true;
  quiet?: true;
  auto?: true;
}

export interface Hands {
  signs?: true;
  checklist?: TurnExpect[];
  tried?: Partial<Record<TurnExpect, string>>;
  offline?: string;
}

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
  link?: string;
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
  chips?: true;
  asked?: true;
  note?: string;
  turn?: Turn;
  chat?: ChatPhase;
  hold?: number;
  card?: string;
  chip?: string;
  question?: string;
  asker?: string;
  viewer?: StagedQuestion;
  offers?: StagedQuestion[];
  mark?: string;
  change?: ChangeCue;
  wait?: BeatWait;
  field?: string;
}

export interface ChangeCue {
  text: string;
  step: 1 | 2 | 3;
}

export interface Prepared {
  question: string;
  answer: string;
  play?: { point: number; beat: number };
  change?: true;
}

export interface Role {
  label: string;
  demo: string | null;
}

export type AnswerEnd = "back" | "wait" | "install";

export interface VisualImage {
  path: string;
  label: string;
  file?: string;
}

export interface Visual {
  kind: "none" | "mermaid" | "image";
  source: string;
  caption: string;
  images?: VisualImage[];
}

export interface SceneVisual {
  template: string;
  data: Record<string, unknown>;
  steps: Record<string, unknown>[];
}

export interface PointScene {
  visual: SceneVisual;
  stepMs: number[];
  illustrative?: true;
}

export interface Point {
  title: string;
  relatesTo: number[];
  beats: Beat[];
  visual: Visual;
  template?: string;
  scene?: PointScene | null;
  intro?: true;
  ask?: string;
  also?: string[];
  then?: AnswerEnd;
  chat?: ChatScene;
  tag?: string;
  roles?: Role[];
  links?: Record<string, number>;
  prepared?: Prepared[];
}

export interface Presentation {
  points: Point[];
  hands?: Hands;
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

export interface SideShot {
  file: string;
  viewport: Size;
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
  viewport?: Size;
  side?: SideShot[];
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

export function sideFileFor(file: string, index: number): string {
  return file.replace(/\.png$/, `-side${index}.png`);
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
  leadMs?: number;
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
  main?: number;
  pace?: number;
  prepared?: number;
}

export const VIEWPORT: Readonly<Size> = DESKTOP;
export const COLOR_SCHEME = "light" as const;

const text = { type: "string" } as const;

const BEAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "text", "action", "find", "role", "query", "value"],
  properties: {
    kind: { type: "string", enum: ["say", "do"] },
    text,
    action: { type: "string", enum: ["", ...ACTION_NAMES] },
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
  illustrative?: true;
}

export interface ShowAnswer {
  points: Point[];
  visuals: VisualEntry[];
  hands?: Hands;
  figureRequests?: unknown[];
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
            required: ["kind", "source", "caption", "images"],
            properties: {
              kind: { type: "string", enum: ["none", "mermaid", "image"] },
              source: text,
              caption: text,
              images: {
                type: "array",
                items: { type: "object", additionalProperties: false, required: ["path", "label"], properties: { path: text, label: text } },
              },
            },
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
          illustrative: { type: "boolean" },
        },
      },
    },
    figureRequests: { type: "array", items: FIGURE_REQUEST_SCHEMA },
  },
} as const;

const SAY_MIN_MS = 1500;
const SAY_PAD_MS = 400;
const SAY_MS_PER_CHAR = 62;
export const SHOW_MIN_MS = 1200;
export const SPOKEN_PAD_MS = 150;
export const POINT_GAP_MS = 1200;
export const ANSWER_TAIL_MS = 900;
export const SHOW_PACE = 1.25;

export function showLength(point: Point, beat: Beat, clip: Pick<SegmentClip, "durationMs"> | null = null): number {
  const needed = beat.step === undefined ? undefined : point.scene?.stepMs[beat.step];
  const told = clip ? Math.ceil(clip.durationMs) + ACTION_REST_MS : 0;
  return Math.max(SHOW_MIN_MS, Math.ceil(needed ?? 0), told);
}

export function beatLength(point: Point, beat: Beat, clip: SegmentClip | null = null, scrolls: Scrolls | null = null): number {
  if (beat.kind === "do") return actionLength(beat, clip, scrolls);
  if (beat.kind === "show") return showLength(point, beat, clip);
  const wait = (beat.turn?.wait ?? 0) + (beat.hold ?? 0);
  if (clip) return Math.ceil(clip.durationMs) + SPOKEN_PAD_MS + wait;
  return Math.max(SAY_MIN_MS, beat.text.length * SAY_MS_PER_CHAR + SAY_PAD_MS) + wait;
}

function heldFor(beat: Beat): number {
  return beat.kind === "say" ? (beat.turn?.wait ?? 0) + (beat.hold ?? 0) : 0;
}

export function buildTimeline(presentation: Presentation, snapshots: Snapshot[], failures: Failure[], clips: readonly TimelineClip[] = [], pace = 1): Timeline {
  const quick = (ms: number) => (pace === 1 ? ms : Math.round(ms / pace));
  const segments: Segment[] = [];
  const points: { start: number; end: number }[] = [];
  const firstAnswer = presentation.points.findIndex((point) => point.ask !== undefined);
  const mainCount = firstAnswer < 0 ? presentation.points.length : firstAnswer;
  const lastWithBeats = presentation.points.reduce((last, point, index) => (point.beats.length > 0 && index < mainCount ? index : last), -1);
  let clock = 0;
  let main: number | null = null;
  let current: number | null = null;
  presentation.points.forEach((point, pointIndex) => {
    if (pointIndex === mainCount) main = clock;
    const start = clock;
    const steps = point.scene?.visual.steps.length ?? 0;
    let visualStep: number | null = point.scene ? -1 : null;
    point.beats.forEach((beat, beatIndex) => {
      const found = clips.find((candidate) => candidate.pointIndex === pointIndex && candidate.beatIndex === beatIndex);
      const recorded: SegmentClip | null = found ? { file: found.file, durationMs: found.durationMs } : null;
      const clip: SegmentClip | null = found ? { file: found.file, durationMs: quick(found.durationMs) } : null;
      if (clip && found?.words && found.words.length > 0) clip.words = pace === 1 ? found.words : found.words.map((word) => ({ ...word, startMs: quick(word.startMs), endMs: quick(word.endMs) }));
      const taken = snapshots.find((snapshot) => snapshot.pointIndex === pointIndex && snapshot.beatIndex === beatIndex);
      const failed = failures.some((failure) => failure.pointIndex === pointIndex && failure.beatIndex === beatIndex);
      const scrolls = beat.kind === "do" && !failed ? scrollsOf(taken) : null;
      const held = heldFor(beat);
      const length = quick(beatLength(point, beat, recorded, scrolls) - held) + held;
      if (taken) current = taken.id;
      if (visualStep !== null && beat.kind === "show" && beat.step !== undefined && beat.step >= 0 && beat.step < steps) visualStep = beat.step;
      const segment: Segment = { pointIndex, beatIndex, kind: beat.kind, start: clock, end: clock + length, snapshotId: current, failed, visualStep };
      if (clip) segment.clip = clip;
      if (scrolls) segment.scrolls = scrolls;
      segments.push(segment);
      clock += length;
    });
    if (point.beats.length > 0 && pointIndex < lastWithBeats) clock += quick(POINT_GAP_MS);
    if (point.beats.length > 0 && pointIndex >= mainCount) clock += quick(ANSWER_TAIL_MS);
    points.push({ start, end: clock });
  });
  const timeline: Timeline = { duration: clock, viewport: { ...VIEWPORT }, segments, points };
  if (main !== null) timeline.main = main;
  if (pace !== 1) timeline.pace = pace;
  return timeline;
}
