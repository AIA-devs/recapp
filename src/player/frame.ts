import type { Box, Failure, Point, PointScene, Presentation, Segment, SideShot, Snapshot, Timeline } from "../presentation.js";
import { keptSize, sameSize, sizeOrDesktop, type Size } from "../viewport.js";
import { estimateCues, splitSentences, type Cue, type CueSource } from "./sentences.js";
import { spokenCount, timeTokens, tokensOf, type TimedToken } from "./words.js";
import { aimShare, clickShare, resultShare, segmentPace, travelled, typedAt, type ActionPace } from "./pace.js";
import { eased } from "./scroll.js";
import { clipStart, segmentIndexAt } from "./timeline.js";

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

export interface GalleryImage {
  label: string;
  file: string;
}

export interface Gallery {
  pointIndex: number;
  images: GalleryImage[];
  caption: string;
}

export interface SceneFrame {
  pointIndex: number;
  scene: PointScene;
  step: number;
  since: number;
}

export interface PagePicture {
  height: number;
  scroll: number;
}

export interface Picture {
  snapshotId: number;
  file: string;
  url: string;
  before: boolean;
  page?: PagePicture;
  viewport?: Size;
  side?: SideShot[];
}

export interface ScreenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const DEVICE_SHARE = 0.94;
export const SIDE_GAP_SHARE = 0.03;
export const SIDE_LABEL_SHARE = 0.07;

export interface ShowCue extends Cue {
  segmentIndex: number;
  acting: boolean;
  words?: TimedToken[];
}

export type StageLayout = "browser" | "diagram";

export interface StageChoice {
  layout: StageLayout;
  at: number;
}

export interface StageUse {
  pageInUse: boolean;
  chosen: StageChoice | null;
  time: number;
  playing: boolean;
}

export function shownLayout(layout: StageLayout, use: StageUse): StageLayout {
  if (use.chosen !== null && use.chosen.at === use.time && !use.playing) return use.chosen.layout;
  return use.pageInUse ? "browser" : layout;
}

export function otherLayout(layout: StageLayout): StageLayout {
  return layout === "browser" ? "diagram" : "browser";
}

export function stageSwitchTo(mixed: boolean, layout: StageLayout, use: StageUse): StageLayout | null {
  return mixed ? otherLayout(shownLayout(layout, use)) : null;
}

export class StageChoices {
  private chosen: StageChoice | null = null;
  private readonly listeners = new Set<() => void>();

  readonly get = (): StageChoice | null => this.chosen;

  set(chosen: StageChoice | null): void {
    if (chosen === this.chosen) return;
    this.chosen = chosen;
    for (const listener of [...this.listeners]) listener();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export interface Show {
  timeline: Timeline;
  points: Point[];
  snapshots: Map<number, Snapshot>;
  failures: Map<string, string>;
  own: (Snapshot | null)[];
  targets: (Box | null)[];
  resting: (Position | null)[];
  sizes: Size[];
  cues: ShowCue[];
  firstCue: number[];
  stepSince: (number | null)[];
  layouts: StageLayout[];
  mixed: boolean[];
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
  elapsed: number;
  pace: ActionPace | null;
  cueIndex: number;
  caption: string;
  spokenWords: number | null;
  acting: boolean;
  title: string;
  picture: Picture | null;
  coming: string[];
  address: string;
  cursor: Position | null;
  ring: Ring | null;
  typed: string | null;
  failure: string | null;
  diagram: Diagram | null;
  gallery: Gallery | null;
  scene: SceneFrame | null;
  layout: StageLayout;
  mixed: boolean;
}

function beatKey(pointIndex: number, beatIndex: number): string {
  return `${pointIndex}:${beatIndex}`;
}

function center(box: Box): Position {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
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

function sized(picture: Picture, snapshot: Snapshot, sideOf: Snapshot | null = snapshot): Picture {
  const viewport = snapshot.viewport ? keptSize(snapshot.viewport) : undefined;
  const side = sideOf?.side && sideOf.side.length > 0 ? sideOf.side.map((shot) => ({ file: shot.file, viewport: { ...shot.viewport } })) : undefined;
  return { ...picture, ...(viewport ? { viewport } : {}), ...(side ? { side } : {}) };
}

function pictureOf(snapshot: Snapshot): Picture {
  return sized({ snapshotId: snapshot.id, file: snapshot.file, url: snapshot.url, before: false }, snapshot);
}

export function sideBoxes(sizes: readonly Size[], stage: Size): ScreenBox[] {
  const usable = stage.width > 0 && stage.height > 0 && sizes.every((size) => size.width > 0 && size.height > 0);
  if (sizes.length < 2 || !usable) return sizes.map((size) => screenBox(size, stage));
  const gap = stage.width * SIDE_GAP_SHARE;
  const label = stage.height * SIDE_LABEL_SHARE;
  const wide = sizes.reduce((sum, size) => sum + size.width, 0);
  const tall = Math.max(...sizes.map((size) => size.height));
  const scale = Math.min((stage.width * DEVICE_SHARE - gap * (sizes.length - 1)) / wide, (stage.height * DEVICE_SHARE - label) / tall);
  const top = (stage.height - tall * scale - label) / 2;
  let left = (stage.width - wide * scale - gap * (sizes.length - 1)) / 2;
  return sizes.map((size) => {
    const box = { left: left / stage.width, top: top / stage.height, width: (size.width * scale) / stage.width, height: (size.height * scale) / stage.height };
    left += size.width * scale + gap;
    return box;
  });
}

export function pictureSizes(picture: Pick<Picture, "viewport" | "side">): Size[] {
  return [sizeOrDesktop(picture.viewport), ...(picture.side ?? []).map((shot) => sizeOrDesktop(shot.viewport))];
}

export function pictureBoxes(picture: Pick<Picture, "viewport" | "side">, stage: Size): ScreenBox[] {
  return sideBoxes(pictureSizes(picture), stage);
}

export function sideBySide(picture: Pick<Picture, "side"> | null | undefined): boolean {
  return (picture?.side?.length ?? 0) > 0;
}

export function screenBox(size: Size, stage: Size): ScreenBox {
  if (sameSize(size, stage) || !(size.width > 0 && size.height > 0 && stage.width > 0 && stage.height > 0)) return { left: 0, top: 0, width: 1, height: 1 };
  const scale = Math.min(stage.width / size.width, stage.height / size.height) * DEVICE_SHARE;
  const width = (size.width * scale) / stage.width;
  const height = (size.height * scale) / stage.height;
  return { left: (1 - width) / 2, top: (1 - height) / 2, width, height };
}

export function showOf(source: ShowSource, cueSource: CueSource = estimateCues): Show {
  const { timeline } = source;
  const points = source.presentation.points;
  const snapshots = new Map(source.snapshots.map((snapshot) => [snapshot.id, snapshot]));
  const failures = new Map(source.failures.map((failure) => [beatKey(failure.pointIndex, failure.beatIndex), failure.message]));
  const own = timeline.segments.map((segment) => ownOf(segment, snapshots));
  const targets = own.map((snapshot) => snapshot?.box ?? null);
  const sizes = timeline.segments.map((segment) => sizeOrDesktop(segment.snapshotId === null ? null : snapshots.get(segment.snapshotId)?.viewport));
  const resting: (Position | null)[] = [];
  let last: Position | null = null;
  targets.forEach((target, index) => {
    if (index > 0 && !sameSize(sizes[index - 1], sizes[index])) last = null;
    if (target) last = center(target);
    resting.push(last);
  });
  const cues: ShowCue[] = [];
  const firstCue: number[] = [];
  timeline.segments.forEach((segment, segmentIndex) => {
    const text = points[segment.pointIndex]?.beats[segment.beatIndex]?.text ?? "";
    const from = clipStart(segment);
    const end = segment.clip ? Math.min(segment.end, from + segment.clip.durationMs) : segment.end;
    firstCue.push(cues.length);
    const worded = segment.clip?.words && segment.clip.words.length > 0 ? wordCues(text, from, end, segment.clip.words) : [];
    if (worded.length > 0) {
      for (const cue of worded) cues.push({ ...cue, segmentIndex, acting: false });
      return;
    }
    const found = cueSource(text, from, end);
    const list = found.length > 0 ? found : [{ text, start: from, end }];
    for (const cue of list) cues.push({ ...cue, segmentIndex, acting: segment.kind !== "say" && !segment.clip });
  });
  const { layouts, mixed } = layoutsOf(timeline, points);
  return { timeline, points, snapshots, failures, own, targets, resting, sizes, cues, firstCue, stepSince: stepSinceOf(timeline), layouts, mixed };
}

function hasPicture(point: Point): boolean {
  return sceneOfPoint(point) !== null || diagramOf(point, 0) !== null || galleryOf(point, 0) !== null;
}

export function pointMixes(point: Point): boolean {
  return hasPicture(point) && point.beats.some((beat) => beat.kind === "do");
}

function openingLayout(point: Point): StageLayout {
  const opening = point.beats.find((beat) => beat.kind === "do" || beat.kind === "show");
  return opening?.kind === "do" && point.beats.some((beat) => beat.kind === "show") ? "browser" : "diagram";
}

export function layoutsOf(timeline: Timeline, points: Point[]): { layouts: StageLayout[]; mixed: boolean[] } {
  const layouts: StageLayout[] = [];
  const mixed: boolean[] = [];
  let current: StageLayout = "browser";
  timeline.segments.forEach((segment, index) => {
    const point = points[segment.pointIndex];
    const both = point !== undefined && pointMixes(point);
    mixed.push(both);
    if (!point || !hasPicture(point)) current = "browser";
    else if (!both) current = "diagram";
    else if (segment.kind === "do") current = "browser";
    else if (segment.kind === "show") current = "diagram";
    else if (timeline.segments[index - 1]?.pointIndex !== segment.pointIndex) current = openingLayout(point);
    layouts.push(current);
  });
  return { layouts, mixed };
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

export function galleryOf(point: Point, pointIndex: number): Gallery | null {
  const { visual } = point;
  if (sceneOfPoint(point) || visual.kind !== "image") return null;
  const images = (visual.images ?? []).flatMap((image) => (image.file ? [{ label: image.label, file: image.file }] : []));
  return images.length > 0 ? { pointIndex, images, caption: visual.caption } : null;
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
  return snapshots.flatMap((snapshot) => {
    const pages = [snapshot.scroll?.before?.file, snapshot.scroll?.after?.file].filter((file): file is string => typeof file === "string");
    const side = (snapshot.side ?? []).map((shot) => shot.file).filter((file) => file !== "");
    return [...(snapshot.before ? [snapshot.before.file] : []), snapshot.file, ...pages, ...side];
  });
}

export function comingFiles(show: Show, segmentIndex: number): string[] {
  const here = show.own[segmentIndex] ?? null;
  let next: Snapshot | null = null;
  for (let index = segmentIndex + 1; index < show.own.length && next === null; index++) next = show.own[index] ?? null;
  return imageFiles([here, next].filter((snapshot): snapshot is Snapshot => snapshot !== null));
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
  const elapsed = Math.min(segment.end - segment.start, Math.max(0, time - segment.start));
  const pace = acting ? segmentPace(beat, segment) : null;
  const own = show.own[segmentIndex] ?? null;
  const beforeAction = pace !== null && elapsed < pace.swapAt;
  const scroll = own?.scroll ?? null;
  let picture: Picture | null = null;
  const before = own?.before ?? null;
  const previousId = timeline.segments[segmentIndex - 1]?.snapshotId ?? null;
  const previous = previousId === null ? null : (show.snapshots.get(previousId) ?? null);
  const sideBefore = previous?.side ? previous : null;
  if (beforeAction && own && pace && before && scroll?.before) {
    const at = eased(scroll.from, scroll.aim, aimShare(pace, elapsed));
    picture = sized({ snapshotId: own.id, file: scroll.before.file, url: before.url, before: true, page: { height: scroll.before.height, scroll: at } }, own, sideBefore);
  } else if (beforeAction && own && before) {
    picture = sized({ snapshotId: own.id, file: before.file, url: before.url, before: true }, own, sideBefore);
  } else if (own && pace && scroll?.after) {
    picture = { ...pictureOf(own), file: scroll.after.file, page: { height: scroll.after.height, scroll: eased(scroll.landed, scroll.result, resultShare(pace, elapsed)) } };
  } else {
    const shownId = beforeAction ? (timeline.segments[segmentIndex - 1]?.snapshotId ?? null) : segment.snapshotId;
    const snapshot = shownId === null ? null : show.snapshots.get(shownId);
    picture = snapshot ? pictureOf(snapshot) : null;
  }

  const box = show.targets[segmentIndex] ?? null;
  const size = show.sizes[segmentIndex] ?? timeline.viewport;
  const resized = segmentIndex > 0 && !sameSize(show.sizes[segmentIndex - 1], size);
  const resting = (box ? (resized ? null : show.resting[segmentIndex - 1]) : show.resting[segmentIndex]) ?? null;
  let cursor = resting;
  if (box) {
    const goal = center(box);
    const from = resting ?? { x: size.width / 2, y: size.height / 2 };
    const moved = pace ? travelled(pace, elapsed) : 1;
    cursor = { x: from.x + (goal.x - from.x) * moved, y: from.y + (goal.y - from.y) * moved };
  }
  const grown = box !== null && pace !== null && beat.action === "click" ? clickShare(pace, elapsed) : null;
  const ring = box !== null && grown !== null ? { ...center(box), scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } : null;
  const typed = box !== null && pace !== null && beat.action === "fill" ? typedAt(pace, beat.value, elapsed) : null;

  const diagram = diagramOf(point, segment.pointIndex);
  const gallery = galleryOf(point, segment.pointIndex);
  const scene = sceneFrameAt(show, segmentIndex);
  const onScreen = picture !== null;
  const cueIndex = cueIndexAt(show, segmentIndex, time);

  return {
    time,
    segmentIndex,
    pointIndex: segment.pointIndex,
    beatIndex: segment.beatIndex,
    progress,
    elapsed,
    pace,
    cueIndex,
    caption: show.cues[cueIndex]?.text ?? beat.text,
    spokenWords: spokenWordsAt(show.cues[cueIndex], time),
    acting,
    title: point.title,
    picture,
    coming: comingFiles(show, segmentIndex),
    address: picture?.url ?? "",
    cursor: onScreen ? cursor : null,
    ring: onScreen ? ring : null,
    typed: onScreen ? typed : null,
    failure: show.failures.get(beatKey(segment.pointIndex, segment.beatIndex)) ?? null,
    diagram,
    gallery,
    scene,
    layout: show.layouts[segmentIndex] ?? "browser",
    mixed: show.mixed[segmentIndex] ?? false,
  };
}
