import type { Size } from "./point.js";

export interface EmbedState {
  frame: "off" | "loading" | "ready" | "failed";
  control: boolean;
  problem: string | null;
  place: string | null;
  inStep: boolean;
  waiting: boolean;
  note: string | null;
}

export const EMBED_OFF: EmbedState = Object.freeze({ frame: "off", control: false, problem: null, place: null, inStep: false, waiting: false, note: null });

export type FramePlan = { kind: "none" } | { kind: "fresh" } | { kind: "step"; index: number };

export interface FrameAt {
  at: number | null;
  target: number | null;
  dirty: boolean;
  broken: number | null;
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
  return seen.target !== null && !seen.dirty && seen.at === seen.target && (seen.broken === null || seen.broken > seen.target);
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
