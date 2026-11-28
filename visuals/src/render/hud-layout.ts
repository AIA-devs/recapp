import { PICTURE } from "../core/picture.js";
import type { Measure } from "../core/template.js";
import { TEXT } from "./fonts.js";
import { wrap } from "./measure.js";

export const HUD = {
  titleX: 22,
  titleY: 18,
  titleMax: 560,
  titleGap: 14,
  titleShare: 0.62,
  titleMin: 160,
  noteMax: 236,
  notePadX: 11,
  notePadY: 8,
  noteGap: 16,
  noteDot: 3.2,
  textAnchorRoom: 4,
} as const;

export function titleWidth(viewportWidth: number): number {
  return Math.max(HUD.titleMin, Math.min(HUD.titleMax, viewportWidth * HUD.titleShare - HUD.titleX));
}

export function titleHeight(text: string, viewportWidth: number, measure: Measure): number {
  return wrap(text, TEXT.title, titleWidth(viewportWidth), measure).length * TEXT.title.line;
}

export function titleInset(titles: readonly string[], viewportWidth: number, measure: Measure): number {
  let tallest = 0;
  for (const title of titles) tallest = Math.max(tallest, titleHeight(title, viewportWidth, measure));
  return tallest > 0 ? Math.max(0, HUD.titleY + tallest + HUD.titleGap - PICTURE.pad / 2) : 0;
}
