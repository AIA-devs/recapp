import type { Beat, Box, Failure, Point, PointScene, Presentation, Segment, Snapshot, Timeline } from "../presentation.js";
import { estimateCues, splitSentences, type Cue, type CueSource } from "./sentences.js";
import { spokenCount, timeTokens, tokensOf, type TimedToken } from "./words.js";
import { segmentIndexAt, SWAP_AT } from "./timeline.js";

export const MOVE_UNTIL = 0.6;
export const RING_UNTIL = 0.9;
export const RING_SCALE_FROM = 0.4;
export const RING_SCALE_GROWTH = 0.9;

export interface Position {
  x: number;
  y: number;
}

export interface Ring extends Position {
  scale: number;
  opacity: number;
}

export interface Diagram {
  pointIndex: number;
  source: string;
  caption: string;
}

export interface SceneFrame {
  pointIndex: number;
  scene: PointScene;
  step: number;
  since: number;
}

export interface Picture {
  snapshotId: number;
  file: string;
  url: string;
  before: boolean;
}

export interface ShowCue extends Cue {
  segmentIndex: number;
  acting: boolean;
  words?: TimedToken[];
}

export type StageLayout = "browser" | "split" | "diagram";

export type Surface = "page" | "visual";

export interface SurfaceChosen {
  surface: Surface;
  pageInUse: boolean;
}

export function heldSurfaces(layout: StageLayout, pageInUse: boolean): Surface[] {
  if (layout === "browser") return ["page"];
  return layout === "split" || pageInUse ? ["page", "visual"] : ["visual"];
}

export function shownSurface(frame: Pick<Frame, "layout" | "surface">, pageInUse: boolean, chosen: SurfaceChosen | null = null, pointed = false): Surface {
  const held = heldSurfaces(frame.layout, pageInUse);
  if (held.length === 1) return held[0] ?? "page";
  if (chosen && chosen.pageInUse === pageInUse) return chosen.surface;
  if (pointed) return "visual";
  return pageInUse ? "page" : frame.surface;
}

export interface Show {
  timeline: Timeline;
  points: Point[];
  snapshots: Map<number, Snapshot>;
  failures: Map<string, string>;
  own: (Snapshot | null)[];
  targets: (Box | null)[];
  resting: (Position | null)[];
  cues: ShowCue[];
  firstCue: number[];
  stepSince: (number | null)[];
  surfaces: Surface[];
}

export interface ShowSource {
  presentation: Presentation;
  timeline: Timeline;
  snapshots: Snapshot[];
  failures: Failure[];
}

export interface Frame {
  time: number;
  segmentIndex: number;
  pointIndex: number;
  beatIndex: number;
  progress: number;
  cueIndex: number;
  caption: string;
  spokenWords: number | null;
  acting: boolean;
  title: string;
  picture: Picture | null;
  address: string;
  cursor: Position | null;
  ring: Ring | null;
  failure: string | null;
  diagram: Diagram | null;
  scene: SceneFrame | null;
  layout: StageLayout;
  surface: Surface;
}

export interface StageVisual {
  pointIndex: number;
  scene: SceneFrame | null;
  diagram: Diagram | null;
  time: number;
  current: boolean;
}

function beatKey(pointIndex: number, beatIndex: number): string {
  return `${pointIndex}:${beatIndex}`;
}

function center(box: Box): Position {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function ease(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function ownOf(segment: Segment, snapshots: Map<number, Snapshot>): Snapshot | null {
  if (segment.kind !== "do" || segment.failed || segment.snapshotId === null) return null;
  const snapshot = snapshots.get(segment.snapshotId);
  if (!snapshot || snapshot.pointIndex !== segment.pointIndex || snapshot.beatIndex !== segment.beatIndex) return null;
  return snapshot;
}

function pictureOf(snapshot: Snapshot): Picture {
  return { snapshotId: snapshot.id, file: snapshot.file, url: snapshot.url, before: false };
}

export function showOf(source: ShowSource, cueSource: CueSource = estimateCues): Show {
  const { timeline } = source;
  const points = source.presentation.points;
  const snapshots = new Map(source.snapshots.map((snapshot) => [snapshot.id, snapshot]));
  const failures = new Map(source.failures.map((failure) => [beatKey(failure.pointIndex, failure.beatIndex), failure.message]));
  const own = timeline.segments.map((segment) => ownOf(segment, snapshots));
  const targets = own.map((snapshot) => snapshot?.box ?? null);
  const resting: (Position | null)[] = [];
  let last: Position | null = null;
  for (const target of targets) {
    if (target) last = center(target);
    resting.push(last);
  }
  const cues: ShowCue[] = [];
  const firstCue: number[] = [];
  timeline.segments.forEach((segment, segmentIndex) => {
    const text = points[segment.pointIndex]?.beats[segment.beatIndex]?.text ?? "";
    const end = segment.clip ? Math.min(segment.end, segment.start + segment.clip.durationMs) : segment.end;
    firstCue.push(cues.length);
    const worded = segment.clip?.words && segment.clip.words.length > 0 ? wordCues(text, segment.start, end, segment.clip.words) : [];
    if (worded.length > 0) {
      for (const cue of worded) cues.push({ ...cue, segmentIndex, acting: false });
      return;
    }
    const found = cueSource(text, segment.start, end);
    const list = found.length > 0 ? found : [{ text, start: segment.start, end }];
    for (const cue of list) cues.push({ ...cue, segmentIndex, acting: segment.kind !== "say" });
  });
  const byPoint = points.map(beatSurfaces);
  const surfaces = timeline.segments.map((segment) => byPoint[segment.pointIndex]?.[segment.beatIndex] ?? "page");
  return { timeline, points, snapshots, failures, own, targets, resting, cues, firstCue, stepSince: stepSinceOf(timeline), surfaces };
}

function pictured(point: Point): boolean {
  return sceneOfPoint(point) !== null || diagramOf(point, 0) !== null;
}

function anchorOf(beats: Beat[], index: number): Surface | null {
  const kind = beats[index]?.kind;
  if (kind === "do") return "page";
  if (kind === "show") return "visual";
  const around = [beats[index - 1]?.kind, beats[index + 1]?.kind];
  if (around.includes("show")) return "visual";
  if (around.includes("do")) return "page";
  return null;
}

export function beatSurfaces(point: Point): Surface[] {
  const { beats } = point;
  const visual = pictured(point);
  if (!visual || !beats.some((beat) => beat.kind === "do")) return beats.map(() => (visual ? "visual" : "page"));
  const anchors = beats.map((_beat, index) => anchorOf(beats, index));
  const stepped = beats.some((beat) => beat.kind === "show");
  const first = anchors.find((anchor) => anchor !== null) ?? "page";
  let last: Surface | null = null;
  return anchors.map((anchor) => {
    if (anchor !== null) return (last = anchor);
    if (!stepped) return "visual";
    return last ?? first;
  });
}

export function wordCues(text: string, start: number, end: number, words: NonNullable<NonNullable<Segment["clip"]>["words"]>): (Cue & { words: TimedToken[] })[] {
  const tokens = timeTokens(text, words, start);
  const sentences = splitSentences(text);
  const cues: (Cue & { words: TimedToken[] })[] = [];
  let used = 0;
  for (const sentence of sentences) {
    const count = tokensOf(sentence).length;
    const own = tokens.slice(used, used + count);
    used += count;
    if (own.length === 0) continue;
    cues.push({ text: sentence, start: cues.length === 0 ? start : (own[0]?.at ?? start), end, words: own });
  }
  cues.forEach((cue, index) => {
    const next = cues[index + 1];
    if (next) cue.end = next.start;
  });
  return used === tokens.length ? cues : [];
}

export function stepSinceOf(timeline: Timeline): (number | null)[] {
  const since: (number | null)[] = [];
  let current: number | null = null;
  timeline.segments.forEach((segment, index) => {
    const step = segment.visualStep ?? null;
    const previous = timeline.segments[index - 1];
    const changed = !previous || previous.pointIndex !== segment.pointIndex || (previous.visualStep ?? null) !== step;
    if (step === null) current = null;
    else if (changed || current === null) current = segment.start;
    since.push(current);
  });
  return since;
}

export function sceneOfPoint(point: Point): PointScene | null {
  const scene = point.scene;
  if (!scene || !Array.isArray(scene.visual?.steps) || scene.visual.steps.length === 0) return null;
  return scene;
}

export function diagramOf(point: Point, pointIndex: number): Diagram | null {
  const { visual } = point;
  if (sceneOfPoint(point)) return null;
  if (visual.kind !== "mermaid" || visual.source.trim() === "") return null;
  return { pointIndex, source: visual.source, caption: visual.caption };
}

export function sceneFrameAt(show: Show, segmentIndex: number): SceneFrame | null {
  const segment = show.timeline.segments[segmentIndex];
  const point = segment ? show.points[segment.pointIndex] : undefined;
  if (!segment || !point) return null;
  const scene = sceneOfPoint(point);
  const step = segment.visualStep ?? null;
  if (!scene || step === null) return null;
  const since = show.stepSince[segmentIndex] ?? segment.start;
  return { pointIndex: segment.pointIndex, scene, step: Math.min(step, scene.visual.steps.length - 1), since };
}

function frozenVisual(show: Show, segmentIndex: number): StageVisual | null {
  const segment = show.timeline.segments[segmentIndex];
  const point = segment ? show.points[segment.pointIndex] : undefined;
  if (!segment || !point) return null;
  return { pointIndex: segment.pointIndex, scene: sceneFrameAt(show, segmentIndex), diagram: diagramOf(point, segment.pointIndex), time: segment.start, current: false };
}

export function stageVisualAt(show: Show, frame: Pick<Frame, "segmentIndex" | "pointIndex" | "scene" | "diagram" | "time">): StageVisual | null {
  if (frame.scene || frame.diagram) return { pointIndex: frame.pointIndex, scene: frame.scene, diagram: frame.diagram, time: frame.time, current: true };
  const { segments } = show.timeline;
  const elsewhere = (index: number): boolean => {
    const segment = segments[index];
    const point = segment ? show.points[segment.pointIndex] : undefined;
    return segment !== undefined && segment.pointIndex !== frame.pointIndex && point !== undefined && pictured(point);
  };
  for (let index = frame.segmentIndex - 1; index >= 0; index--) if (elsewhere(index)) return frozenVisual(show, index);
  for (let index = frame.segmentIndex + 1; index < segments.length; index++) if (elsewhere(index)) return frozenVisual(show, index);
  return null;
}

export function cueIndexAt(show: Show, segmentIndex: number, time: number): number {
  const first = show.firstCue[segmentIndex] ?? 0;
  const next = show.firstCue[segmentIndex + 1] ?? show.cues.length;
  let found = first;
  for (let index = first + 1; index < next; index++) {
    const cue = show.cues[index];
    if (cue && cue.start <= time) found = index;
  }
  return found;
}

export function spokenWordsAt(cue: ShowCue | undefined, time: number): number | null {
  if (!cue?.words) return null;
  return Math.max(1, spokenCount(cue.words, time));
}

export function imageFiles(snapshots: Snapshot[]): string[] {
  return snapshots.flatMap((snapshot) => (snapshot.before ? [snapshot.before.file, snapshot.file] : [snapshot.file]));
}

export function frameAt(show: Show, time: number): Frame {
  const { timeline } = show;
  const segmentIndex = segmentIndexAt(timeline, time);
  const segment = timeline.segments[segmentIndex];
  if (!segment) throw new Error("The show has no beats");
  const point = show.points[segment.pointIndex];
  const beat = point?.beats[segment.beatIndex];
  if (!point || !beat) throw new Error(`The timeline names beat ${segment.pointIndex + 1}.${segment.beatIndex + 1}, which the show does not have`);

  const acting = segment.kind === "do";
  const progress = clamp01((time - segment.start) / (segment.end - segment.start));
  const own = show.own[segmentIndex] ?? null;
  const beforeAction = acting && progress < SWAP_AT;
  let picture: Picture | null = null;
  const before = own?.before ?? null;
  if (beforeAction && own && before) {
    picture = { snapshotId: own.id, file: before.file, url: before.url, before: true };
  } else {
    const shownId = beforeAction ? (timeline.segments[segmentIndex - 1]?.snapshotId ?? null) : segment.snapshotId;
    const snapshot = shownId === null ? null : show.snapshots.get(shownId);
    picture = snapshot ? pictureOf(snapshot) : null;
  }

  const box = show.targets[segmentIndex] ?? null;
  const resting = (box ? show.resting[segmentIndex - 1] : show.resting[segmentIndex]) ?? null;
  let cursor = resting;
  if (box) {
    const goal = center(box);
    const from = resting ?? { x: timeline.viewport.width / 2, y: timeline.viewport.height / 2 };
    const moved = ease(Math.min(1, progress / MOVE_UNTIL));
    cursor = { x: from.x + (goal.x - from.x) * moved, y: from.y + (goal.y - from.y) * moved };
  }
  const clicking = box !== null && beat.action === "click" && progress >= MOVE_UNTIL && progress < RING_UNTIL;
  const grown = (progress - MOVE_UNTIL) / (RING_UNTIL - MOVE_UNTIL);
  const ring = clicking ? { ...center(box), scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } : null;

  const diagram = diagramOf(point, segment.pointIndex);
  const scene = sceneFrameAt(show, segmentIndex);
  const usesBrowser = point.beats.some((candidate) => candidate.kind === "do");
  const layout: StageLayout = !scene && !diagram ? "browser" : usesBrowser ? "split" : "diagram";
  const onScreen = picture !== null;
  const cueIndex = cueIndexAt(show, segmentIndex, time);

  return {
    time,
    segmentIndex,
    pointIndex: segment.pointIndex,
    beatIndex: segment.beatIndex,
    progress,
    cueIndex,
    caption: show.cues[cueIndex]?.text ?? beat.text,
    spokenWords: spokenWordsAt(show.cues[cueIndex], time),
    acting,
    title: point.title,
    picture,
    address: picture?.url ?? "",
    cursor: onScreen ? cursor : null,
    ring: onScreen ? ring : null,
    failure: show.failures.get(beatKey(segment.pointIndex, segment.beatIndex)) ?? null,
    diagram,
    scene,
    layout,
    surface: show.surfaces[segmentIndex] ?? "page",
  };
}
