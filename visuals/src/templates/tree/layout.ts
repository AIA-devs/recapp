import type { Measure } from "../../core/template.js";
import { inflate, segmentHitsRect, union, type Point, type Rect } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { badgeWidthFor, BADGE } from "../../render/facts.js";
import { prefetch } from "../../render/measure.js";
import { EST, chars } from "./estimate.js";
import type { TreeModel } from "./model.js";
import { blocks, type Block } from "./spans.js";
import type { TreeState } from "./state.js";

export const L = 13;

export const STYLE = {
  label: TEXT.label,
  sublabel: TEXT.sublabel,
} as const;

export const ROW = {
  height: EST.row * L,
  bar: EST.bar * L,
  pad: EST.pad * L,
  indent: EST.indent * L,
  glyph: EST.glyph * L,
  gap: EST.gap * L,
  sublabelGap: EST.sublabelGap * L,
  badgeLeft: EST.badgeLeft * L,
  badgeRight: EST.badgeRight * L,
  statusPlain: 16,
  statusBusy: 24,
  marginChars: EST.margin,
  marginGap: EST.pad * L,
  hairline: 1,
} as const;

export const BODY = {
  radius: 9,
  padX: (EST.body / 2) * L,
  padY: (EST.body / 2) * L,
  glyph: EST.glyph * L,
  gap: EST.gap * L,
  line: EST.line * L,
  between: EST.between * L,
  slotGap: 16,
  clear: EST.clear * L,
  slotChars: EST.slotChars,
  retry: 8,
  tries: 6,
} as const;

export const CHAR = EST.char * L;

export const CAMERA_ROOM = 10;

export interface ListNode {
  id: string;
  indentX: number;
  chevronX: number;
  kindX: number;
  labelX: number;
  subX: number | null;
  labelWidth: number;
  subWidth: number;
}

export interface ListLayout {
  look: "list";
  nodes: Map<string, ListNode>;
  rowWidth: number;
  marginX: number;
  marginWidth: number;
  statusX: number;
  statusWidth: number;
  badgeRight: number;
  badgeWidth: number;
  width: number;
  bounds: Rect;
}

export interface TreeBox {
  id: string;
  depth: number;
  body: Rect;
  slot: Rect | null;
  pill: number;
  connector: [Point, Point] | null;
}

export interface TreeShape {
  look: "tree";
  boxes: Map<string, TreeBox>;
  bounds: Rect;
}

export type TreeLayout = ListLayout | TreeShape;

function widestOf(texts: readonly string[], font: typeof STYLE.label | typeof STYLE.sublabel, measure: Measure): number {
  let most = 0;
  for (const text of texts) most = Math.max(most, Math.ceil(measure.width(text, font)));
  return most;
}

export function pillWidths(model: TreeModel, measure: Measure): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of model.ids) {
    const badges = model.badges(id);
    if (badges.length > 0) out.set(id, Math.max(...badges.map((badge) => badgeWidthFor(badge, measure))));
  }
  return out;
}

function layoutTexts(model: TreeModel): [string, typeof STYLE.label | typeof STYLE.sublabel | typeof TEXT.badge][] {
  const out: [string, typeof STYLE.label | typeof STYLE.sublabel | typeof TEXT.badge][] = [];
  for (const id of model.ids) {
    for (const label of model.labels(id)) out.push([label, STYLE.label]);
    for (const sub of model.sublabels(id)) out.push([sub, STYLE.sublabel]);
    for (const badge of model.badges(id)) out.push([badge, TEXT.badge]);
  }
  return out;
}

export function computeListLayout(model: TreeModel, states: readonly TreeState[], measure: Measure): ListLayout {
  prefetch(measure, layoutTexts(model));
  const pills = pillWidths(model, measure);
  const badgeWidth = Math.max(0, ...pills.values());
  const busy = model.scene.steps.some((step) => Object.values(step.set ?? {}).some((patch) => patch.status === "busy"));
  const statusWidth = busy ? ROW.statusBusy : ROW.statusPlain;
  const nodes = new Map<string, ListNode>();
  let content = 0;
  for (const id of model.ids) {
    const indentX = ROW.bar + ROW.pad + ROW.indent * model.depthOf(id);
    const labelX = indentX + 2 * ROW.glyph + ROW.gap;
    const labelWidth = widestOf(model.labels(id), STYLE.label, measure);
    const subWidth = widestOf(model.sublabels(id), STYLE.sublabel, measure);
    const subX = subWidth > 0 ? labelX + labelWidth + ROW.sublabelGap : null;
    nodes.set(id, { id, indentX, chevronX: indentX + ROW.glyph / 2, kindX: indentX + ROW.glyph * 1.5, labelX, subX, labelWidth, subWidth });
    content = Math.max(content, subX !== null ? subX + subWidth : labelX + labelWidth);
  }
  const tail = Math.max(0, ROW.badgeRight - BADGE.pad);
  const badgeColumn = badgeWidth > 0 ? ROW.badgeLeft + badgeWidth + tail : 0;
  const statusX = content + statusWidth / 2;
  const rowWidth = content + statusWidth + badgeColumn + ROW.pad;
  const badgeRight = rowWidth - ROW.pad - tail;
  const callouts = model.hasCallouts();
  const marginWidth = callouts ? Math.ceil(ROW.marginChars * CHAR) : 0;
  const marginX = rowWidth + (callouts ? ROW.marginGap : 0);
  const width = marginX + marginWidth;
  const rows = Math.max(1, ...states.map((state) => state.lasting.rowCount));
  const bounds = inflate({ x: 0, y: 0, width, height: rows * ROW.height }, CAMERA_ROOM);
  return { look: "list", nodes, rowWidth, marginX, marginWidth, statusX, statusWidth, badgeRight, badgeWidth, width, bounds };
}

export function slotSize(model: TreeModel, id: string): { width: number; height: number } {
  const stacks = model.callouts(id);
  if (stacks.length === 0) return { width: 0, height: 0 };
  let height = 0;
  for (const texts of stacks) height = Math.max(height, texts.reduce((sum, text) => sum + Math.ceil(chars(text) / BODY.slotChars) * BODY.line + ROW.pad, 0));
  return { width: BODY.slotGap + BODY.slotChars * CHAR, height };
}

interface Plan {
  id: string;
  depth: number;
  bodyW: number;
  bodyH: number;
  slotW: number;
  slotH: number;
  pill: number;
  x: number;
}

function coversTop(plan: Plan): boolean {
  return plan.pill > 0 && plan.x + BODY.radius > plan.x + plan.bodyW + BADGE.overhang - plan.pill;
}

function attachX(plan: Plan, from: Point, y: number): number {
  const centre = plan.x + plan.bodyW / 2;
  const pill = pillRect(plan, y);
  if (!pill) return centre;
  const covered = inflate(pill, 1.5);
  const left = plan.x + BODY.radius;
  const free = (x: number): boolean => !segmentHitsRect(from.x, from.y, x, y, covered);
  for (const x of [centre, (left + pill.x) / 2, left]) if (x <= pill.x && free(x)) return x;
  return left <= pill.x ? left : centre;
}

function pillRect(plan: Plan, top: number): Rect | null {
  if (plan.pill <= 0) return null;
  const right = plan.x + plan.bodyW + BADGE.overhang;
  return { x: right - plan.pill, y: top - BADGE.height / 2, width: plan.pill, height: BADGE.height };
}

export function computeTreeShape(model: TreeModel, measure: Measure): TreeShape {
  prefetch(measure, layoutTexts(model));
  const pills = pillWidths(model, measure);
  const maxPill = Math.max(0, ...pills.values());
  const gap = Math.max(ROW.pad, (ROW.badgeRight + maxPill) / 2);
  const plans = new Map<string, Plan>();
  for (const id of model.ids) {
    const text = Math.max(widestOf(model.labels(id), STYLE.label, measure), widestOf(model.sublabels(id), STYLE.sublabel, measure));
    const slot = slotSize(model, id);
    plans.set(id, {
      id,
      depth: model.depthOf(id),
      bodyW: BODY.glyph + BODY.gap + text + 2 * BODY.padX,
      bodyH: (model.sublabels(id).length > 0 ? 2 : 1) * BODY.line + 2 * BODY.padY,
      slotW: slot.width,
      slotH: slot.height,
      pill: pills.get(id) ?? 0,
      x: 0,
    });
  }
  const spans = blocks(model, (id) => ({ body: (plans.get(id) as Plan).bodyW, slot: (plans.get(id) as Plan).slotW }), gap, BODY.clear, BODY.slotGap);
  const placeAt = (id: string, start: number): void => {
    const block = spans.get(id) as Block;
    (plans.get(id) as Plan).x = start + block.bodyRel;
    let at = start + block.kidsRel;
    for (const child of model.childrenOf(id)) {
      placeAt(child, at);
      at += (spans.get(child) as Block).span + gap;
    }
  };
  let cursor = 0;
  for (const root of model.roots) {
    placeAt(root, cursor);
    cursor += (spans.get(root) as Block).span + gap;
  }
  const depths = model.depth() + 1;
  const rowHeight = Array.from({ length: depths }, () => 0);
  for (const plan of plans.values()) rowHeight[plan.depth] = Math.max(rowHeight[plan.depth] ?? 0, plan.bodyH, plan.slotH);
  const gaps = Array.from({ length: Math.max(0, depths - 1) }, () => BODY.between);
  const tops = (): number[] => {
    const out: number[] = [];
    let y = 0;
    for (let d = 0; d < depths; d++) {
      out.push(y);
      y += (rowHeight[d] ?? 0) + (gaps[d] ?? 0);
    }
    return out;
  };
  const boxesFor = (top: readonly number[]): Map<string, TreeBox> => {
    const out = new Map<string, TreeBox>();
    for (const id of model.ids) {
      const plan = plans.get(id) as Plan;
      const y = top[plan.depth] ?? 0;
      const body = { x: plan.x, y, width: plan.bodyW, height: plan.bodyH };
      const slot = plan.slotW > 0 ? { x: plan.x + plan.bodyW + BODY.slotGap, y, width: plan.slotW - BODY.slotGap, height: plan.slotH } : null;
      const parent = model.parentOf(id);
      let connector: [Point, Point] | null = null;
      if (parent !== null) {
        const above = plans.get(parent) as Plan;
        const start = { x: above.x + above.bodyW / 2, y: (top[above.depth] ?? 0) + above.bodyH };
        connector = [start, { x: attachX(plan, start, y), y }];
      }
      out.set(id, { id, depth: plan.depth, body, slot, pill: plan.pill, connector });
    }
    return out;
  };
  const clashing = (boxes: ReadonlyMap<string, TreeBox>): number | null => {
    const solids: { id: string; rect: Rect }[] = [];
    for (const box of boxes.values()) {
      solids.push({ id: box.id, rect: box.body });
      if (box.slot) solids.push({ id: `${box.id}:slot`, rect: box.slot });
      const plan = plans.get(box.id) as Plan;
      const pill = pillRect(plan, box.body.y);
      if (pill) solids.push({ id: `${box.id}:pill`, rect: pill });
    }
    for (const box of boxes.values()) {
      if (!box.connector) continue;
      const parent = model.parentOf(box.id) as string;
      const [a, b] = box.connector;
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const x0 = a.x + ((b.x - a.x) / length) * 1.5;
      const y0 = a.y + ((b.y - a.y) / length) * 1.5;
      const x1 = b.x - ((b.x - a.x) / length) * 1.5;
      const y1 = b.y - ((b.y - a.y) / length) * 1.5;
      for (const solid of solids) {
        if (solid.id === box.id || solid.id === parent || (solid.id === `${box.id}:pill` && coversTop(plans.get(box.id) as Plan))) continue;
        if (segmentHitsRect(x0, y0, x1, y1, solid.rect)) return (plans.get(parent) as Plan).depth;
      }
    }
    return null;
  };
  let boxes = boxesFor(tops());
  for (let i = 0; i < BODY.tries; i++) {
    const depth = clashing(boxes);
    if (depth === null) break;
    gaps[depth] = (gaps[depth] ?? 0) + BODY.retry;
    boxes = boxesFor(tops());
  }
  const rects: Rect[] = [];
  for (const box of boxes.values()) {
    rects.push(box.body);
    if (box.slot) rects.push(box.slot);
  }
  return { look: "tree", boxes, bounds: inflate(union(rects), CAMERA_ROOM) };
}

export function computeTreeLayout(model: TreeModel, states: readonly TreeState[], measure: Measure): TreeLayout {
  return model.scene.look === "tree" ? computeTreeShape(model, measure) : computeListLayout(model, states, measure);
}
