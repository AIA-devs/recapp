import type { Motion, Scheme } from "../product/library";
import type { StageLayout } from "../product/Stage";
import type { Skin } from "../product/VisualView";

export type StageSize = "fit" | "full-width" | "1280x720" | "960x540" | "640x360" | "phone";

export interface View {
  scheme: Scheme;
  skin: Skin;
  motion: Motion;
  rate: number;
  layout: StageLayout;
  size: StageSize;
  autoplay: boolean;
  list: boolean;
  panel: boolean;
}

export const SIZES: readonly StageSize[] = ["fit", "full-width", "1280x720", "960x540", "640x360", "phone"];
export const RATES: readonly number[] = [0.25, 0.5, 1, 2];

export const PHONE = { width: 366, height: 700 } as const;

export function defaultView(scheme: Scheme): View {
  return { scheme, skin: "product", motion: "full", rate: 1, layout: "diagram", size: "fit", autoplay: true, list: true, panel: false };
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value);
}

export function viewFromRecord(record: Record<string, unknown>): Partial<View> {
  const view: Partial<View> = {};
  const scheme = oneOf(record["scheme"] ?? record["theme"], ["light", "dark"] as const);
  if (scheme) view.scheme = scheme;
  const skin = oneOf(record["skin"], ["product", "library"] as const);
  if (skin) view.skin = skin;
  const motion = oneOf(record["motion"], ["full", "reduced"] as const);
  if (motion) view.motion = motion;
  const layout = oneOf(record["layout"], ["diagram", "split"] as const);
  if (layout) view.layout = layout;
  const size = oneOf(record["size"], SIZES);
  if (size) view.size = size;
  const rate = Number(record["rate"]);
  if (RATES.includes(rate)) view.rate = rate;
  for (const key of ["autoplay", "list", "panel"] as const) {
    const value = record[key];
    if (typeof value === "boolean") view[key] = value;
    else if (value === "1" || value === "0") view[key] = value === "1";
  }
  return view;
}

export function viewQuery(view: View): Record<string, string> {
  const query: Record<string, string> = { theme: view.scheme };
  if (view.skin !== "product") query["skin"] = view.skin;
  if (view.motion !== "full") query["motion"] = view.motion;
  if (view.layout !== "diagram") query["layout"] = view.layout;
  if (view.size !== "fit") query["size"] = view.size;
  return query;
}

export function sizeBox(size: StageSize): { width: number; height: number } | null {
  if (size === "fit" || size === "full-width") return null;
  if (size === "phone") return { width: PHONE.width, height: PHONE.height };
  const [width, height] = size.split("x").map(Number);
  return width && height ? { width, height } : null;
}

export function wantsRail(size: StageSize): boolean {
  return size === "fit";
}
