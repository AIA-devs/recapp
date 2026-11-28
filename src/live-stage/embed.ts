import { MOVE_UNTIL, RING_SCALE_FROM, RING_SCALE_GROWTH, RING_UNTIL, type Position, type Ring } from "../player/frame.js";
import type { StageMode } from "./machine.js";
import type { Size } from "./point.js";

export interface EmbedState {
  frame: "off" | "loading" | "ready" | "failed";
  control: boolean;
  problem: string | null;
  place: string | null;
  inStep: boolean;
  waiting: boolean;
  note: string | null;
  broken: boolean;
  typed: string | null;
  aim: Aim | null;
  rest: Position | null;
}

export interface Aim {
  snapshotId: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const EMBED_OFF: EmbedState = Object.freeze({ frame: "off", control: false, problem: null, place: null, inStep: false, waiting: false, note: null, broken: false, typed: null, aim: null, rest: null });

export const ACT_AT = MOVE_UNTIL;
export const TYPED_SHOWN = 18;

export interface Moment {
  acting: boolean;
  progress: number;
  own: number | null;
}

export function actingTarget(moment: Moment, shown: number | null): number | null {
  return moment.acting && moment.own !== null && moment.progress >= ACT_AT ? moment.own : shown;
}

export type FramePlan = { kind: "none" } | { kind: "fresh" } | { kind: "step"; index: number };

export interface FrameAt {
  at: number | null;
  target: number | null;
  dirty: boolean;
  broken: number | null;
  doing?: number | null;
}

export function planFrame(seen: FrameAt): FramePlan {
  const { at, target, dirty, broken } = seen;
  if (target === null) return { kind: "none" };
  if (dirty || at === null || at > target) return { kind: "fresh" };
  if (at === target) return { kind: "none" };
  if (broken !== null && broken <= target) return { kind: "none" };
  return { kind: "step", index: at + 1 };
}

export function inStep(seen: FrameAt): boolean {
  if (seen.target === null || seen.dirty || (seen.broken !== null && seen.broken <= seen.target)) return false;
  return seen.at === seen.target || (seen.doing === seen.target && seen.at === seen.target - 1);
}

export function shownLive(state: EmbedState, mode: StageMode): boolean {
  return mode === "show" && state.frame === "ready" && state.inStep && !state.control && !state.waiting;
}

export interface EmbedPill {
  text: string;
  short: string;
  tone: "ok" | "warn" | "busy";
  title: string;
}

export function embedPill(state: EmbedState, mode: StageMode): EmbedPill | null {
  if (mode !== "show" || state.control || state.waiting) return null;
  if (state.frame === "failed") {
    return { text: "Recording · the product cannot be shown live here", short: "Recording", tone: "warn", title: `${state.problem ?? "The product's page did not load in a frame"}. Click the page to open it the other way.` };
  }
  if (state.broken) return { text: "Recording · a step did not work on the real page", short: "Recording", tone: "warn", title: state.note ?? "A step of the show could not be done on the real page" };
  if (state.inStep && state.frame === "ready") return { text: "The real product · use it any time", short: "Live", tone: "ok", title: "This is the product itself, following the show. Click or type in it to take over." };
  if (state.frame === "off") return null;
  return { text: "Recording · the real page is catching up", short: "Catching up", tone: "busy", title: "The real page is being brought to this moment of the show" };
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

export function placeIn(url: string): string {
  if (!URL.canParse(url)) return url.startsWith("/") ? url : `/${url}`;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

function withoutHash(place: string): string {
  const at = place.indexOf("#");
  return at < 0 ? place : place.slice(0, at);
}

export function reloadsPage(current: string | null, target: string): boolean {
  if (current === null) return true;
  if (withoutHash(current) !== withoutHash(target)) return true;
  return !target.includes("#");
}

export function frameScale(box: Size, page: Size): number {
  if (!(box.width > 0 && box.height > 0 && page.width > 0 && page.height > 0)) return 1;
  return Math.min(box.width / page.width, box.height / page.height);
}

export function embedOriginFrom(search: string, protocol: string, hostname: string): string | null {
  const port = new URLSearchParams(search).get("embed");
  if (port === null || !/^\d{2,5}$/.test(port) || Number(port) > 65535) return null;
  const host = hostname.includes(":") && !hostname.startsWith("[") ? `[${hostname}]` : hostname;
  return `${protocol}//${host}:${Number(port)}`;
}

export function productAddress(place: string | null, productUrl: string | null): string {
  if (place === null) return productUrl ?? "";
  if (productUrl === null || !URL.canParse(productUrl)) return place;
  return new URL(place, productUrl).href;
}

function ease(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

export function centerOf(box: { x: number; y: number; width: number; height: number }): Position {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export interface CursorMoment {
  acting: boolean;
  progress: number;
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
  if (!moment.acting) return { cursor: moment.rest ?? moment.recorded.cursor, ring: null };
  if (!aim) return moment.recorded;
  const goal = centerOf(aim);
  const from = moment.rest ?? moment.recorded.cursor ?? { x: moment.page.width / 2, y: moment.page.height / 2 };
  const moved = ease(Math.min(1, Math.max(0, moment.progress / MOVE_UNTIL)));
  const cursor = { x: from.x + (goal.x - from.x) * moved, y: from.y + (goal.y - from.y) * moved };
  const clicking = moment.action === "click" && moment.progress >= MOVE_UNTIL && moment.progress < RING_UNTIL;
  const grown = (moment.progress - MOVE_UNTIL) / (RING_UNTIL - MOVE_UNTIL);
  return { cursor, ring: clicking ? { ...goal, scale: RING_SCALE_FROM + grown * RING_SCALE_GROWTH, opacity: 1 - grown } : null };
}
