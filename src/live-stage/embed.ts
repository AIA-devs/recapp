import { RING_SCALE_FROM, RING_SCALE_GROWTH, screenBox, type Position, type Ring, type Show } from "../player/frame.js";
import { acted, clickShare, segmentPace, travelled, type ActionPace } from "../player/pace.js";
import type { ViewerInput, ViewerPress } from "../embed/protocol.js";
import { actionForKey } from "../player/keys.js";
import type { Beat } from "../presentation.js";
import { noPage } from "../player/address.js";
import { DESKTOP, sizeOrDesktop, sizesOf, sizesProblem } from "../viewport.js";

export interface Size {
  width: number;
  height: number;
}

export interface EmbedState {
  frame: "off" | "loading" | "ready" | "failed";
  control: boolean;
  problem: string | null;
  place: string | null;
  inStep: boolean;
  waiting: boolean;
  turning: boolean;
  note: string | null;
  typed: string | null;
  aim: Aim | null;
  rest: Position | null;
  copy: CopyCursor | null;
  list: DrawnList | null;
  ended: string | null;
  offered: boolean;
  size: Readonly<Size>;
}

export interface CopyCursor {
  from: Position;
  to: Position;
  startedAt: number;
  moveMs: number;
  ringAt: number | null;
}

export interface Aim {
  snapshotId: number;
  x: number;
  y: number;
  width: number;
  height: number;
  options?: string[] | null;
  current?: number | null;
  wanted?: number | null;
}

export const EMBED_OFF: EmbedState = Object.freeze({ frame: "off", control: false, problem: null, place: null, inStep: false, waiting: false, turning: false, note: null, typed: null, aim: null, rest: null, copy: null, list: null, ended: null, offered: false, size: DESKTOP });

export const TYPED_SHOWN = 18;

export interface Moment {
  pace: ActionPace | null;
  elapsed: number;
  own: number | null;
  action?: string;
}

export const LIST_ACT_SHARE = 0.7;

export function actingTarget(moment: Moment, shown: number | null): number | null {
  return moment.pace !== null && moment.own !== null && actedOn(moment) ? moment.own : shown;
}

export interface StepTiming {
  keyGapMs: number;
  result: { afterMs: number; durationMs: number };
}

export function stepTiming(pace: ActionPace): StepTiming {
  return { keyGapMs: pace.keyGapMs, result: { afterMs: Math.max(0, pace.resultFrom - pace.actAt), durationMs: Math.max(0, pace.resultUntil - pace.resultFrom) } };
}

export function centreMs(pace: ActionPace, elapsed: number): number {
  return Math.max(0, pace.scrollUntil - elapsed);
}

export function aimingAt(moment: Moment): number | null {
  return moment.pace !== null && moment.own !== null && !actedOn(moment) ? moment.own : null;
}

function actedOn(moment: Moment): boolean {
  if (moment.pace === null) return false;
  return moment.action === "select" ? moment.elapsed >= listTimes(moment.pace).act : acted(moment.pace, moment.elapsed);
}

export interface ListTimes {
  open: number;
  pick: number;
  act: number;
  close: number;
}

export function listTimes(pace: ActionPace): ListTimes {
  return { open: pace.moveUntil, pick: pace.actAt, act: pace.actAt + (pace.actUntil - pace.actAt) * LIST_ACT_SHARE, close: pace.actUntil };
}

export function resumeOnPage(show: Pick<Show, "timeline" | "points">, left: number, resumed: number): number {
  let at = resumed;
  for (const segment of show.timeline.segments) {
    if (segment.kind !== "do" || segment.snapshotId === null) continue;
    const beat = show.points[segment.pointIndex]?.beats[segment.beatIndex];
    if (!beat || beat.kind !== "do") continue;
    const pace = segmentPace(beat, segment);
    const done = Math.ceil(segment.start + (beat.action === "select" ? listTimes(pace).act : pace.actAt)) + 1;
    if (done > resumed && done <= left) at = Math.max(at, done);
  }
  return at;
}

export type FramePlan = { kind: "none" } | { kind: "fresh" } | { kind: "step"; index: number };

export interface FrameAt {
  at: number | null;
  target: number | null;
  dirty: boolean;
  doing?: number | null;
}

export function frameTarget(target: number | null, handed: boolean): number | null {
  return target ?? (handed ? -1 : null);
}

export function planFrame(seen: FrameAt): FramePlan {
  const { at, target, dirty } = seen;
  if (target === null) return { kind: "none" };
  if (dirty || at === null || at > target) return { kind: "fresh" };
  if (at === target) return { kind: "none" };
  return { kind: "step", index: at + 1 };
}

export function inStep(seen: FrameAt): boolean {
  if (seen.target === null || seen.dirty) return false;
  return seen.at === seen.target || (seen.doing === seen.target && seen.at === seen.target - 1);
}

export function shownLive(state: EmbedState): boolean {
  return state.frame === "ready" && state.inStep && !state.control && !state.waiting;
}

export function viewerTakesPage(state: EmbedState, input: ViewerInput): boolean {
  return input === "pointer" && shownLive(state);
}

export function passesKeyOn(press: ViewerPress | null): boolean {
  return press !== null && actionForKey(press, "page") !== null;
}

export function frameKeepsFocus(state: Pick<EmbedState, "control" | "waiting">): boolean {
  return state.control || state.waiting;
}

export type LiveLook = "loading" | "catching-up" | "failed" | "live";

export function liveLook(state: EmbedState): LiveLook {
  if (state.frame === "failed" || (state.ended !== null && !state.control && !state.waiting)) return "failed";
  if (state.place === null) return "loading";
  if (state.control) return "live";
  return state.frame === "ready" && state.inStep && !state.waiting ? "live" : "catching-up";
}

export type LiveCover = "picture" | "plain" | null;

export function liveCover(state: EmbedState, picture: boolean): LiveCover {
  if (state.control || state.waiting) return null;
  if (state.turning) return picture ? "picture" : "plain";
  const look = liveLook(state);
  if (look !== "catching-up" && look !== "loading") return null;
  return picture ? "picture" : "plain";
}

export function typedTail(typed: string): string {
  const characters = [...typed];
  return characters.length > TYPED_SHOWN ? `…${characters.slice(-TYPED_SHOWN).join("")}` : typed;
}

export function targetIndex(order: readonly number[], target: number | null): number | null {
  if (target === null) return null;
  const index = order.indexOf(target);
  return index < 0 ? null : index;
}

export const START_PLACE = "/";

function pathOf(place: string): string {
  return place.split(/[?#]/)[0] ?? place;
}

export function turnsPage(steps: readonly { beat: Pick<Beat, "action">; url: string }[], index: number): boolean {
  const step = steps[index];
  if (!step) return false;
  if (step.beat.action === "goto") return true;
  const after = recordedPlace(step.url);
  const before = index > 0 ? recordedPlace(steps[index - 1]?.url ?? "") : null;
  return after !== null && before !== null && pathOf(after) !== pathOf(before);
}

export function recordedPlace(url: string): string | null {
  return url === "" || noPage(url) ? null : placeIn(url);
}

export interface Opening {
  place: string;
  at: number;
}

export function openingOf(steps: readonly { beat: Pick<Beat, "action" | "value"> }[], target: number): Opening {
  const first = steps.findIndex((step) => step.beat.action !== "viewport");
  const lead = first < 0 ? steps.length : first;
  const opener = first < 0 ? null : steps[first];
  const opens = opener?.beat.action === "goto";
  return { place: opens && opener ? placeIn(opener.beat.value) : START_PLACE, at: Math.min(opens ? lead : lead - 1, target) };
}

export function placeIn(url: string): string {
  if (!URL.canParse(url)) return url.startsWith("/") ? url : `/${url}`;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

function rootOf(base: string): string {
  return base.replace(/\/+$/, "");
}

export function productPath(place: string, base: string): string {
  const root = rootOf(base);
  if (root === "") return place;
  return place.startsWith("/") ? root + place : `${root}/${place}`;
}

export function productPlace(path: string, base: string): string {
  const root = rootOf(base);
  if (root === "" || !path.startsWith(root)) return path;
  const rest = path.slice(root.length);
  if (rest === "") return "/";
  if (rest.startsWith("/")) return rest;
  return /^[?#]/.test(rest) ? `/${rest}` : path;
}

export function frameScale(box: Size, page: Size): number {
  if (!(box.width > 0 && box.height > 0 && page.width > 0 && page.height > 0)) return 1;
  return Math.min(box.width / page.width, box.height / page.height);
}

export interface FramePlace {
  scale: number;
  left: number;
  top: number;
}

export function framePlace(surface: Size, page: Size, stage: Size): FramePlace {
  const box = screenBox(page, stage);
  const scale = frameScale({ width: surface.width * box.width, height: surface.height * box.height }, page);
  return { scale, left: surface.width * box.left, top: surface.height * box.top };
}

export function stepSize(steps: readonly Pick<FrameStep, "viewport">[], at: number | null): Size {
  return sizeOrDesktop(at === null || at < 0 ? null : steps[at]?.viewport);
}

export function resizesTo(step: Pick<FrameStep, "beat" | "viewport">): Size | null {
  return step.beat.action === "viewport" ? sizeOrDesktop(step.viewport) : null;
}

export function copyResizesTo(step: Pick<Beat, "action" | "value">): Size | null {
  if (step.action !== "viewport") return null;
  const size = sizesOf(step.value)?.[0];
  if (!size) throw new Error(sizesProblem(step.value) ?? `"${step.value}" is not a size`);
  return size;
}

export function sideChosen(boxes: readonly { left: number; width: number }[], x: number): number {
  let chosen = 0;
  let nearest = Number.POSITIVE_INFINITY;
  boxes.forEach((box, index) => {
    const away = x < box.left ? box.left - x : x > box.left + box.width ? x - box.left - box.width : 0;
    if (away < nearest) {
      nearest = away;
      chosen = index;
    }
  });
  return chosen;
}

export interface SideView {
  size: Size;
  place: string;
}

export function productAddress(place: string | null, productUrl: string | null): string {
  if (place === null) return productUrl ?? "";
  if (productUrl === null || !URL.canParse(place, productUrl)) return place;
  return new URL(place, productUrl).href;
}

function ease(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

export function centerOf(box: { x: number; y: number; width: number; height: number }): Position {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export interface CursorMoment {
  pace: ActionPace | null;
  elapsed: number;
  action: string;
  step: number | null;
  aim: Aim | null;
  rest: Position | null;
  recorded: { cursor: Position | null; ring: Ring | null };
  page: Size;
}

export interface DrawnCursor {
  cursor: Position | null;
  ring: Ring | null;
}

export function drawnCursor(moment: CursorMoment): DrawnCursor {
  const aim = moment.aim !== null && moment.aim.snapshotId === moment.step ? moment.aim : null;
  const { pace } = moment;
  if (!pace) return { cursor: moment.rest ?? moment.recorded.cursor, ring: null };
  if (!aim) return moment.recorded;
  const goal = centerOf(aim);
  const listed = moment.action === "select" && aim.options && moment.elapsed >= listTimes(pace).open ? listedAt(aim, pace, moment.elapsed, moment.page) : null;
  if (listed) return listed.cursor;
  const from = moment.rest ?? moment.recorded.cursor ?? { x: moment.page.width / 2, y: moment.page.height / 2 };
  const moved = travelled(pace, moment.elapsed);
  const cursor = { x: from.x + (goal.x - from.x) * moved, y: from.y + (goal.y - from.y) * moved };
  const grown = moment.action === "click" ? clickShare(pace, moment.elapsed) : null;
  return { cursor, ring: grown !== null ? { ...goal, scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } : null };
}

export const COPY_MOVE_FLOOR_MS = 260;
export const COPY_MOVE_CEILING_MS = 560;
export const COPY_RING_MS = 450;
export const COPY_PRESS_MS = 180;
const COPY_MS_PER_PX = 0.45;

export function copyMoveMs(from: Position, to: Position): number {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.round(Math.min(COPY_MOVE_CEILING_MS, Math.max(COPY_MOVE_FLOOR_MS, distance * COPY_MS_PER_PX)));
}

export function copyCursorAt(copy: CopyCursor, now: number): DrawnCursor {
  const moved = copy.moveMs > 0 ? ease(Math.min(1, Math.max(0, (now - copy.startedAt) / copy.moveMs))) : 1;
  const cursor = { x: copy.from.x + (copy.to.x - copy.from.x) * moved, y: copy.from.y + (copy.to.y - copy.from.y) * moved };
  if (copy.ringAt === null || now < copy.ringAt || now - copy.ringAt >= COPY_RING_MS) return { cursor, ring: null };
  const grown = (now - copy.ringAt) / COPY_RING_MS;
  return { cursor, ring: { ...copy.to, scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } };
}

export interface FrameStep {
  snapshotId: number;
  beat: Beat;
  url: string;
  viewport?: Size;
}

export interface StepSeen {
  place: string;
  outline: string | null;
}

const FIELD_LINE = /^\s*- (textbox|searchbox|spinbutton|combobox) ("(?:[^"\\]|\\.)*")((?: \[[^\]]*\])*)(?:: (.*))?$/;

export function fieldValues(outline: string, query: string): string[] {
  const wanted = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (wanted === "") return [];
  const values: string[] = [];
  for (const line of outline.split("\n")) {
    const match = FIELD_LINE.exec(line);
    if (!match) continue;
    let name = "";
    try {
      name = String(JSON.parse(match[2] ?? '""'));
    } catch {
      continue;
    }
    if (name.replace(/\s+/g, " ").trim().toLowerCase().includes(wanted)) values.push(match[4] ?? "");
  }
  return values;
}

function shown(value: string): string {
  return value.length > 60 ? `${value.slice(0, 59)}…` : value;
}

export function stepMismatch(step: FrameStep, seen: StepSeen): string | null {
  const wanted = recordedPlace(step.url);
  if (wanted !== null && seen.place !== wanted) return `the page is at ${seen.place} instead of ${wanted}`;
  if (step.beat.action === "fill" && step.beat.find !== "css" && seen.outline !== null) {
    const values = fieldValues(seen.outline, step.beat.query);
    const masked = (value: string) => /^•+$/.test(value) && value.length === [...step.beat.value].length;
    if (values.length > 0 && !values.some((value) => value === step.beat.value || masked(value))) {
      return `the field "${step.beat.query}" holds "${shown(values[0] ?? "")}" instead of "${shown(step.beat.value)}"`;
    }
  }
  return null;
}

export const FRAME_RETRIES = 1;

export type FailureOutcome = "step" | "reload" | "stop";

export function onFrameFailure(code: string | null, strikes: number): FailureOutcome {
  if (code !== null && code !== "timeout" && code !== "gone") return "step";
  return strikes < FRAME_RETRIES ? "reload" : "stop";
}

export class TimedOut extends Error {
  readonly code = "timeout";
}

export function withinLimit<T>(work: Promise<T>, limitMs: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new TimedOut(`${what} took longer than ${Math.round(limitMs / 1000)} s`)), limitMs);
  });
  work.catch(() => {});
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export const REVIVE_AFTER_MS: readonly number[] = [10_000, 30_000, 60_000];

export function reviveDelay(revived: number): number | null {
  return REVIVE_AFTER_MS[revived] ?? null;
}

export interface DrawnList {
  box: { x: number; y: number; width: number; height: number };
  options: string[];
  current: number | null;
  marked: number | null;
  disabled?: boolean[];
}

export interface ListPlace {
  x: number;
  y: number;
  width: number;
  rowHeight: number;
  pad: number;
}

export const LIST_ROW_PX = 30;
export const LIST_PAD_PX = 4;
export const LIST_MIN_WIDTH_PX = 160;

export function listPlace(box: DrawnList["box"], count: number, page: Size): ListPlace {
  const height = count * LIST_ROW_PX + 2 * LIST_PAD_PX;
  const below = box.y + box.height;
  const y = below + height <= page.height || box.y - height < 0 ? below : box.y - height;
  const width = Math.max(box.width, LIST_MIN_WIDTH_PX);
  return { x: Math.max(0, Math.min(box.x, page.width - width)), y, width, rowHeight: LIST_ROW_PX, pad: LIST_PAD_PX };
}

export function optionPoint(place: ListPlace, index: number): Position {
  return { x: place.x + Math.min(place.width / 2, 90), y: place.y + place.pad + (index + 0.5) * place.rowHeight };
}

function plain(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

export function optionIndex(options: readonly string[], value: string): number | null {
  const wanted = plain(value);
  if (wanted === "") return null;
  const exact = options.findIndex((option) => plain(option) === wanted);
  if (exact >= 0) return exact;
  const part = options.findIndex((option) => plain(option).includes(wanted));
  return part >= 0 ? part : null;
}

export function currentOption(outline: string, query: string, options: readonly string[]): number | null {
  const value = fieldValues(outline, query)[0];
  if (value === undefined) return null;
  const label = value.replace(/\s*\[options:.*$/, "").trim();
  const index = options.findIndex((option) => plain(option) === plain(label));
  return index >= 0 ? index : null;
}

export function listedAt(aim: Aim, pace: ActionPace, elapsed: number, page: Size): { list: DrawnList | null; cursor: DrawnCursor } {
  const options = aim.options ?? [];
  const box = { x: aim.x, y: aim.y, width: aim.width, height: aim.height };
  const opened = centerOf(box);
  const wanted = aim.wanted ?? null;
  const place = listPlace(box, options.length, page);
  const pick = wanted === null ? opened : optionPoint(place, wanted);
  const times = listTimes(pace);
  if (elapsed < times.open) return { list: null, cursor: { cursor: null, ring: null } };
  const moved = times.pick > times.open ? ease(Math.min(1, Math.max(0, (elapsed - times.open) / (times.pick - times.open)))) : 1;
  const cursor = { x: opened.x + (pick.x - opened.x) * moved, y: opened.y + (pick.y - opened.y) * moved };
  const ringing = elapsed >= times.pick && elapsed < times.close;
  const grown = times.close > times.pick ? (elapsed - times.pick) / (times.close - times.pick) : 1;
  const ring = ringing ? { ...pick, scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } : null;
  const list = elapsed < times.close ? { box, options, current: aim.current ?? null, marked: elapsed >= times.pick ? wanted : (aim.current ?? null) } : null;
  return { list, cursor: { cursor: elapsed < times.close ? cursor : pick, ring } };
}
