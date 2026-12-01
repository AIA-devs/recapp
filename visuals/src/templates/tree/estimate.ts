import { UNITS, uiUnits } from "../../core/text-units.js";
import type { TreeModel } from "./model.js";
import { blocks } from "./spans.js";
import type { TreeState } from "./state.js";

export const EST = {
  char: UNITS.regular,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  bar: 0.4,
  indent: 1.5,
  row: 2.0,
  gap: 0.5,
  sublabelGap: 1.1,
  badgeLeft: 0.5,
  badgeRight: 1.5,
  body: 2.4,
  slotChars: 20,
  clear: 0.3,
  margin: 28,
  between: 2.4,
  widen: 3.7,
  pictureX: 6.2,
  pictureY: 6.0,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
} as const;

export interface Size {
  width: number;
  height: number;
}

export interface TreeEstimate extends Size {
  pictureWidth: number;
  pictureHeight: number;
  titleRoom: number;
}

export function chars(text: string): number {
  return [...text].length;
}

function longest(texts: readonly string[]): number {
  return Math.max(0, ...texts.map(chars));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function titleRoom(model: TreeModel): number {
  const titles = model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  if (titles.length === 0) return 0;
  return longest(titles) <= EST.titleChars ? EST.titleShort : EST.titleLong;
}

function widestUnits(texts: readonly string[], bold: boolean): number {
  return Math.max(0, ...texts.map((text) => uiUnits(text, bold)));
}

function badgeLongest(model: TreeModel): number {
  return widestUnits(model.allBadges(), true);
}

function listSize(model: TreeModel, states: readonly TreeState[]): Size {
  const badges = model.allBadges().length > 0;
  const badge = badgeLongest(model);
  let widest = 0;
  for (const id of model.ids) {
    const label = widestUnits(model.labels(id), true);
    const sub = widestUnits(model.sublabels(id), false);
    const row =
      EST.bar + EST.pad + EST.indent * model.depthOf(id) + 2 * EST.glyph + EST.gap + label + (sub > 0 ? EST.sublabelGap + sub : 0) + EST.glyph + (badges ? EST.badgeLeft + badge + EST.badgeRight : 0) + EST.pad;
    widest = Math.max(widest, row);
  }
  const margin = model.hasCallouts() ? EST.char * EST.margin : 0;
  const rows = Math.max(1, ...states.map((state) => state.lasting.rowCount));
  return { width: widest + EST.pad + margin, height: EST.row * rows };
}

export function slotHeight(model: TreeModel, id: string): number {
  let tallest = 0;
  for (const texts of model.callouts(id)) tallest = Math.max(tallest, texts.reduce((sum, text) => sum + Math.ceil(chars(text) / EST.slotChars) * EST.line + EST.pad, 0));
  return tallest;
}

export function slotWidth(model: TreeModel, id: string): number {
  return model.callouts(id).length > 0 ? EST.pad + EST.char * EST.slotChars : 0;
}

function bodySize(model: TreeModel, id: string): Size {
  const sub = widestUnits(model.sublabels(id), false);
  const text = Math.max(widestUnits(model.labels(id), true), sub);
  return { width: EST.glyph + EST.gap + text + EST.body, height: (sub > 0 ? 2 * EST.line : EST.line) + EST.body };
}

export function treeGap(model: TreeModel): number {
  return Math.max(EST.pad, (EST.indent + badgeLongest(model)) / 2);
}

function treeSize(model: TreeModel): Size {
  const gap = treeGap(model);
  const spans = blocks(model, (id) => ({ body: bodySize(model, id).width, slot: slotWidth(model, id) }), gap, EST.clear, EST.pad);
  const width = model.roots.reduce((sum, root) => sum + (spans.get(root)?.span ?? 0), 0) + gap * Math.max(0, model.roots.length - 1);
  const depths = new Map<number, number>();
  const badged = new Set<number>();
  for (const id of model.ids) {
    const depth = model.depthOf(id);
    depths.set(depth, Math.max(depths.get(depth) ?? 0, bodySize(model, id).height, slotHeight(model, id)));
    if (model.badges(id).length > 0) badged.add(depth);
  }
  const gaps = [...depths.keys()].slice(1).reduce((sum, depth) => sum + EST.between + (badged.has(depth) ? EST.widen : 0), 0);
  const height = [...depths.values()].reduce((sum, tall) => sum + tall, 0) + gaps;
  return { width, height };
}

export function estimateTree(model: TreeModel, states: readonly TreeState[]): TreeEstimate {
  const size = model.scene.look === "tree" ? treeSize(model) : listSize(model, states);
  const room = titleRoom(model);
  return { ...size, titleRoom: room, pictureWidth: round2(size.width + EST.pictureX), pictureHeight: round2(size.height + EST.pictureY + room) };
}
