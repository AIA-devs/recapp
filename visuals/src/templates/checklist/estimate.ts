import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import { UNITS, uiUnits } from "../../core/text-units.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import type { ChecklistModel, Section } from "./model.js";

export const EST = {
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  links: 6,
  callout: 16.6,
  tally: 2.5,
  margin: 2.4,
  beside: 2.4,
  header: 1.3,
} as const;

export const CONTAINER = { width: 1280, height: 720 } as const;

export const NOT_ASKED = "not asked";

export type Arrangement = "beside" | "below";

export interface Size {
  width: number;
  height: number;
}

export interface ItemEstimate {
  id: string;
  width: number;
  lines: number;
}

export interface ChecklistEstimate {
  arrangement: Arrangement;
  width: number;
  height: number;
  beside: Size;
  below: Size;
  top: number;
  budget: Size;
  columns: Record<Section, number>;
  items: Map<string, ItemEstimate>;
}

export function chars(text: string): number {
  return [...text].length;
}

export function labelLine(model: ChecklistModel, id: string, label: string): string {
  return model.kindOf(id) === "work" && model.unasked(id) ? `${label} ${NOT_ASKED}` : label;
}

export function itemTexts(model: ChecklistModel, id: string): string[] {
  const out = model.labels(id).map((label) => labelLine(model, id, label));
  out.push(...model.details(id));
  const outcome = model.kindOf(id) === "ask" ? model.outcome(id) : null;
  if (outcome !== null) out.push(outcome);
  return out;
}

export function hasGlyph(section: Section): boolean {
  return section !== "work";
}

function itemWidth(model: ChecklistModel, id: string, section: Section): number {
  const labels = model.labels(id).length;
  const longest = Math.max(0, ...itemTexts(model, id).map((text, index) => uiUnits(text, index < labels)));
  return longest + EST.margin + (hasGlyph(section) ? EST.glyph : 0);
}

function itemLines(model: ChecklistModel, id: string, section: Section, outcomes: boolean): number {
  return 1 + model.details(id).length + (section === "ask" && outcomes ? 1 : 0);
}

function columnHeight(heights: readonly number[]): number {
  if (heights.length === 0) return 0;
  return EST.header + heights.reduce((sum, h) => sum + h, 0) + EST.pad * (heights.length - 1);
}

function wrappedLines(text: string, width: number, bold: boolean): number {
  const room = Math.max(UNITS.regular, width);
  return Math.max(1, Math.ceil(uiUnits(text, bold) / room - 1e-9));
}

export function score(size: Size, container: Size = CONTAINER): number {
  return Math.min(container.width / Math.max(1e-9, size.width), container.height / Math.max(1e-9, size.height));
}

export function prefer(beside: Size, below: Size, container: Size): Arrangement {
  return score(beside, container) > score(below, container) * (1 + 1e-9) ? "beside" : "below";
}

export function drawnPart(size: Size): Size {
  return { width: Math.max(0, size.width - EST.margin), height: Math.max(0, size.height - EST.margin) };
}

export function runtimeRoom(top: number): Size {
  return { width: PICTURE.width - 2 * PICTURE.pad, height: PICTURE.height - 2 * PICTURE.pad - top };
}

export function budgetSize(size: Size, top: number): Size {
  const drawn = drawnPart(size);
  return {
    width: ((drawn.width * PICTURE.minText + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width,
    height: ((drawn.height * PICTURE.minText + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height,
  };
}

export function titleTop(model: ChecklistModel): number {
  return titleInset(model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.width, estimateMeasure);
}

export function estimateChecklist(model: ChecklistModel): ChecklistEstimate {
  const outcomes = model.anyOutcome();
  const items = new Map<string, ItemEstimate>();
  const columns: Record<Section, number> = { ask: 0, work: 0, risk: 0 };
  const heights: Record<Section, number[]> = { ask: [], work: [], risk: [] };
  for (const section of ["ask", "work", "risk"] as const) {
    for (const id of model.ids(section)) {
      const width = itemWidth(model, id, section);
      const lines = itemLines(model, id, section, outcomes);
      items.set(id, { id, width, lines });
      columns[section] = Math.max(columns[section], width);
      heights[section].push(EST.line * lines + EST.pad);
    }
  }
  const hasWork = model.work.length > 0;
  const hasRisks = model.risks.length > 0;
  const callouts = model.calloutTargets();
  const askMargin = (callouts.get("ask")?.length ?? 0) > 0 ? EST.callout : 0;
  const workMargin = (callouts.get("work")?.length ?? 0) > 0 ? EST.callout : 0;
  const riskMargin = (callouts.get("risk")?.length ?? 0) > 0 ? EST.callout : 0;
  const pair = columns.ask + (hasWork ? EST.links + columns.work : 0);
  const head = EST.margin + EST.tally;
  const askHeight = columnHeight(heights.ask);
  const workHeight = columnHeight(heights.work);
  const riskHeight = columnHeight(heights.risk);
  const beside: Size = {
    width: EST.margin + pair + (hasRisks ? EST.beside + columns.risk + riskMargin : 0) + askMargin + workMargin,
    height: head + Math.max(askHeight, workHeight, riskHeight),
  };
  const textRoom = pair - EST.margin - EST.glyph;
  const band = model.risks.map((id) => {
    const label = labelLine(model, id, model.labels(id).reduce((a, b) => (chars(b) > chars(a) ? b : a), ""));
    const lines = wrappedLines(label, textRoom, true) + model.details(id).reduce((sum, text) => sum + wrappedLines(text, textRoom, false), 0);
    return EST.line * lines + EST.pad;
  });
  const below: Size = {
    width: EST.margin + pair + askMargin + Math.max(workMargin, riskMargin),
    height: head + Math.max(askHeight, workHeight) + (hasRisks ? EST.pad + EST.header + band.reduce((sum, h) => sum + h, 0) + EST.pad * (band.length - 1) : 0),
  };
  const top = titleTop(model);
  const arrangement = prefer(drawnPart(beside), drawnPart(below), runtimeRoom(top));
  const chosen = arrangement === "beside" ? beside : below;
  return { arrangement, width: chosen.width, height: chosen.height, beside, below, top, budget: budgetSize(chosen, top), columns, items };
}
