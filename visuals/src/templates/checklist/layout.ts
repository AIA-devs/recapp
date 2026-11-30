import { PICTURE } from "../../core/picture.js";
import type { Measure } from "../../core/template.js";
import { Polyline, sampleCubics, type Cubic, type Point, type Rect } from "../../layout/geometry.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";
import { HUD, titleInset } from "../../render/hud-layout.js";
import { prefetch, widest, wrap } from "../../render/measure.js";
import { EST, hasGlyph, NOT_ASKED, score, type Arrangement, type Size } from "./estimate.js";
import { SECTIONS, type ChecklistModel, type Link, type Section } from "./model.js";
import { TALLY_WORDS, type Tally } from "./state.js";

export const L = 13;

export const STYLE = {
  label: TEXT.label,
  detail: { size: 12, weight: 400, family: "sans", line: EST.line * L },
  outcome: { size: 12, weight: 400, family: "sans", line: EST.line * L, italic: true },
  header: { size: 12, weight: 600, family: "sans", line: EST.header * L },
  tally: { size: 13, weight: 500, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  tally: 2 * L,
  header: EST.header * L,
  gap: EST.pad * L,
  links: EST.links * L,
  beside: EST.beside * L,
  line: EST.line * L,
  padY: (EST.pad / 2) * L,
  padX: (EST.margin / 2) * L,
  glyphLeft: 11,
  glyph: EST.glyph * L,
  glyphGap: 6.2,
  radius: 9,
  notAskedGap: 4,
} as const;

export const TALLY = { glyph: 11, glyphGap: 4, sep: "·", sepGap: 6 } as const;
export const LINK = { spread: 8, inset: 8, samples: 24 } as const;

export const HEADER_TEXT: Readonly<Record<Section, string>> = { ask: "Asked", work: "Work", risk: "Open risks" };

export const REFERENCE_ASPECT = 16 / 9;
const ASPECT_STEP = 1.25;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export function textLeft(section: Section): number {
  return hasGlyph(section) ? BOX.glyphLeft + BOX.glyph + BOX.glyphGap : BOX.padX;
}

export function nonText(section: Section): number {
  return (EST.margin + (hasGlyph(section) ? EST.glyph : 0)) * L;
}

export interface ItemBox {
  id: string;
  section: Section;
  rect: Rect;
  textX: number;
  textWidth: number;
  labelLines: number;
  details: { text: string; top: number; lines: number }[];
  outcomeTop: number;
  outcomeLines: number;
  glyph: Point | null;
}

export interface LinkRoute {
  id: string;
  ask: string;
  work: string;
  segments: Cubic[];
  points: Point[];
  quarter: Point;
  mid: Point;
  angle: number;
}

export interface HeaderBox {
  section: Section;
  text: string;
  x: number;
  y: number;
  width: number;
}

export interface ChecklistLayout {
  arrangement: Arrangement;
  aspect: number;
  share: number;
  items: Map<string, ItemBox>;
  links: Map<string, LinkRoute>;
  headers: Map<Section, HeaderBox>;
  columns: Map<Section, Rect>;
  tally: Rect;
  gap: Rect | null;
  bounds: Rect;
}

export interface TallyPiece {
  kind: "text" | "glyph";
  text: string;
  key: string | null;
  x: number;
  width: number;
}

export function tallyPieces(tally: Tally, measure: Measure): TallyPiece[] {
  const out: TallyPiece[] = [];
  let x = 0;
  const text = (value: string) => {
    const width = measure.width(value, STYLE.tally);
    out.push({ kind: "text", text: value, key: null, x, width });
    x += width;
  };
  text(`${String(tally.asked)} asked`);
  for (const part of tally.parts) {
    x += TALLY.sepGap;
    text(TALLY.sep);
    x += TALLY.sepGap;
    out.push({ kind: "glyph", text: "", key: part.key, x, width: TALLY.glyph });
    x += TALLY.glyph + TALLY.glyphGap;
    text(`${String(part.count)} ${TALLY_WORDS[part.key]}`);
  }
  return out;
}

export function tallyWidth(tally: Tally, measure: Measure): number {
  const pieces = tallyPieces(tally, measure);
  const last = pieces[pieces.length - 1];
  return last ? last.x + last.width : 0;
}

export function calloutRoom(texts: readonly string[], measure: Measure): number {
  let room = 0;
  for (const text of texts) {
    const lines = wrap(text, TEXT.callout, HUD.noteMax, measure);
    room = Math.max(room, Math.ceil(widest(lines, TEXT.callout, measure)) + 2 * HUD.notePadX + HUD.noteGap);
  }
  return room;
}

function labelNeed(model: ChecklistModel, id: string, measure: Measure): number {
  const suffix = model.kindOf(id) === "work" && model.unasked(id) ? BOX.notAskedGap + measure.width(NOT_ASKED, STYLE.detail) : 0;
  return Math.max(0, ...model.labels(id).map((label) => measure.width(label, STYLE.label) + suffix));
}

function itemNeed(model: ChecklistModel, id: string, section: Section, measure: Measure): number {
  const outcome = section === "ask" ? model.outcome(id) : null;
  const texts = [labelNeed(model, id, measure), ...model.details(id).map((detail) => measure.width(detail, STYLE.detail)), outcome !== null ? measure.width(outcome, STYLE.outcome) : 0];
  return Math.ceil(Math.max(...texts)) + nonText(section);
}

function labelLines(model: ChecklistModel, id: string, textWidth: number, measure: Measure): number {
  const suffix = model.kindOf(id) === "work" && model.unasked(id) ? BOX.notAskedGap + measure.width(NOT_ASKED, STYLE.detail) : 0;
  let most = 1;
  for (const label of model.labels(id)) {
    const lines = wrap(label, STYLE.label, textWidth, measure);
    const last = lines[lines.length - 1] ?? "";
    const extra = suffix > 0 && measure.width(last, STYLE.label) + suffix > textWidth ? 1 : 0;
    most = Math.max(most, lines.length + extra);
  }
  return most;
}

function widestWord(texts: readonly (readonly [string, TextStyle])[], measure: Measure): number {
  let most = 0;
  for (const [text, style] of texts) for (const word of text.split(/\s+/)) if (word !== "") most = Math.max(most, measure.width(word, style));
  return Math.ceil(most);
}

function itemWords(model: ChecklistModel, id: string, section: Section): [string, TextStyle][] {
  const outcome = section === "ask" ? model.outcome(id) : null;
  return [...model.labels(id).map((label): [string, TextStyle] => [label, STYLE.label]), ...model.details(id).map((detail): [string, TextStyle] => [detail, STYLE.detail]), ...(outcome !== null ? [[outcome, STYLE.outcome] as [string, TextStyle]] : []), ...(model.kindOf(id) === "work" && model.unasked(id) ? [[NOT_ASKED, STYLE.detail] as [string, TextStyle]] : [])];
}

interface Sized {
  width: Record<Section, number>;
  floor: Record<Section, number>;
  outcomeLines: number;
}

export const NARROWING = { shares: [1, 0.85, 0.72, 0.6, 0.5, 0.42], gain: 1.08 } as const;

function sizeColumns(model: ChecklistModel, measure: Measure, share: number): Sized {
  const width: Record<Section, number> = { ask: 0, work: 0, risk: 0 };
  const floor: Record<Section, number> = { ask: 0, work: 0, risk: 0 };
  for (const section of SECTIONS) {
    const ids = model.ids(section);
    if (ids.length === 0) continue;
    const natural = Math.max(...ids.map((id) => itemNeed(model, id, section, measure))) - nonText(section);
    floor[section] = Math.max(...ids.map((id) => widestWord(itemWords(model, id, section), measure)));
    width[section] = Math.ceil(Math.max(floor[section], natural * share)) + nonText(section);
  }
  const askText = width.ask - nonText("ask");
  const outcomeLines = Math.max(0, ...model.asks.map((ask) => {
    const outcome = model.outcome(ask);
    return outcome === null ? 0 : wrap(outcome, STYLE.outcome, askText, measure).length;
  }));
  return { width, floor, outcomeLines };
}

function makeItem(model: ChecklistModel, id: string, section: Section, x: number, y: number, width: number, outcomeLines: number, measure: Measure): ItemBox {
  const textX = textLeft(section);
  const textWidth = width - nonText(section);
  const lines = labelLines(model, id, textWidth, measure);
  let top = BOX.padY + lines * BOX.line;
  const details = model.details(id).map((text) => {
    const count = wrap(text, STYLE.detail, textWidth, measure).length;
    const entry = { text, top, lines: count };
    top += count * BOX.line;
    return entry;
  });
  const reserve = section === "ask" ? outcomeLines : 0;
  const outcomeTop = top;
  top += reserve * BOX.line;
  const height = top + BOX.padY;
  const glyph = hasGlyph(section) ? { x: BOX.glyphLeft + BOX.glyph / 2, y: BOX.padY + BOX.line / 2 } : null;
  return { id, section, rect: { x, y, width, height }, textX, textWidth, labelLines: lines, details, outcomeTop, outcomeLines: reserve, glyph };
}

function stack(model: ChecklistModel, section: Section, x: number, top: number, width: number, outcomeLines: number, measure: Measure, items: Map<string, ItemBox>): number {
  let y = top;
  model.ids(section).forEach((id, i) => {
    if (i > 0) y += BOX.gap;
    const item = makeItem(model, id, section, x, y, width, outcomeLines, measure);
    items.set(id, item);
    y += item.rect.height;
  });
  return y;
}

function endpoints(links: readonly Link[], ownOf: (link: Link) => string, otherY: (link: Link) => number, rect: (id: string) => Rect | undefined): Map<string, number> {
  const out = new Map<string, number>();
  const byOwner = new Map<string, Link[]>();
  for (const link of links) byOwner.set(ownOf(link), [...(byOwner.get(ownOf(link)) ?? []), link]);
  for (const [owner, list] of byOwner) {
    const box = rect(owner);
    if (!box) continue;
    const sorted = [...list].sort((a, b) => otherY(a) - otherY(b));
    const n = sorted.length;
    const spread = n > 1 ? Math.min(LINK.spread, Math.max(0, box.height - 2 * LINK.inset) / (n - 1)) : 0;
    const cy = box.y + box.height / 2;
    sorted.forEach((link, k) => out.set(link.id, cy + (k - (n - 1) / 2) * spread));
  }
  return out;
}

function route(link: Link, from: Point, to: Point): LinkRoute {
  const dx = (to.x - from.x) / 2;
  const segment: Cubic = [from, { x: from.x + dx, y: from.y }, { x: to.x - dx, y: to.y }, to];
  const points = sampleCubics([segment], LINK.samples);
  const poly = new Polyline(points);
  const mid = poly.at(0.5);
  return { id: link.id, ask: link.ask, work: link.work, segments: [segment], points, quarter: poly.at(0.25).point, mid: mid.point, angle: (mid.angle * 180) / Math.PI };
}

function routeLinks(model: ChecklistModel, items: ReadonlyMap<string, ItemBox>): Map<string, LinkRoute> {
  const rect = (id: string) => items.get(id)?.rect;
  const centre = (id: string) => {
    const r = rect(id);
    return r ? r.y + r.height / 2 : 0;
  };
  const starts = endpoints(model.links, (link) => link.ask, (link) => centre(link.work), rect);
  const ends = endpoints(model.links, (link) => link.work, (link) => starts.get(link.id) ?? centre(link.ask), rect);
  const out = new Map<string, LinkRoute>();
  for (const link of model.links) {
    const a = rect(link.ask);
    const w = rect(link.work);
    if (!a || !w) continue;
    out.set(link.id, route(link, { x: a.x + a.width, y: starts.get(link.id) ?? centre(link.ask) }, { x: w.x, y: ends.get(link.id) ?? centre(link.work) }));
  }
  return out;
}

function* layoutTexts(model: ChecklistModel): Generator<readonly [string, TextStyle]> {
  for (const id of [...model.asks, ...model.work, ...model.risks]) {
    for (const label of model.labels(id)) yield [label, STYLE.label];
    for (const detail of model.details(id)) yield [detail, STYLE.detail];
    const outcome = model.kindOf(id) === "ask" ? model.outcome(id) : null;
    if (outcome !== null) yield [outcome, STYLE.outcome];
  }
  yield [NOT_ASKED, STYLE.detail];
}

export interface LayoutInput {
  model: ChecklistModel;
  measure: Measure;
  tallies: readonly Tally[];
}

export function arrange(input: LayoutInput, arrangement: Arrangement, aspect: number, share = 1): ChecklistLayout {
  const { model, measure } = input;
  prefetch(measure, layoutTexts(model));
  const sized = sizeColumns(model, measure, share);
  const callouts = model.calloutTargets();
  const room = (section: Section) => calloutRoom(callouts.get(section) ?? [], measure);
  const askRoom = room("ask");
  const workRoom = room("work");
  const riskRoom = room("risk");
  const hasWork = model.work.length > 0;
  const hasRisks = model.risks.length > 0;
  const band = arrangement === "below" && hasRisks ? sized.floor.risk + nonText("risk") - (sized.width.ask + (hasWork ? BOX.links + sized.width.work : 0)) : 0;
  const A = sized.width.ask + (band > 0 && !hasWork ? band : 0);
  const W = sized.width.work + (band > 0 && hasWork ? band : 0);
  const xA = askRoom;
  const xW = xA + A + BOX.links;
  const pairRight = hasWork ? xW + W : xA + A;
  const tallyY = 0;
  const headerY = tallyY + BOX.tally;
  const itemsTop = headerY + BOX.header;
  const items = new Map<string, ItemBox>();
  const headers = new Map<Section, HeaderBox>();
  const columns = new Map<Section, Rect>();
  const askBottom = stack(model, "ask", xA, itemsTop, A, sized.outcomeLines, measure, items);
  const workBottom = hasWork ? stack(model, "work", xW, itemsTop, W, sized.outcomeLines, measure, items) : itemsTop;
  const header = (section: Section, x: number, y: number, width: number) => headers.set(section, { section, text: HEADER_TEXT[section], x: x + textLeft(section), y, width });
  header("ask", xA, headerY, A);
  columns.set("ask", { x: xA, y: itemsTop, width: A, height: askBottom - itemsTop });
  if (hasWork) {
    header("work", xW, headerY, W);
    columns.set("work", { x: xW, y: itemsTop, width: W, height: workBottom - itemsTop });
  }
  let right: number;
  let bottom: number;
  if (arrangement === "beside") {
    const xR = (hasWork ? pairRight + workRoom : pairRight) + BOX.beside;
    const R = sized.width.risk;
    let riskBottom = itemsTop;
    if (hasRisks) {
      riskBottom = stack(model, "risk", xR, itemsTop, R, 0, measure, items);
      header("risk", xR, headerY, R);
      columns.set("risk", { x: xR, y: itemsTop, width: R, height: riskBottom - itemsTop });
    }
    right = hasRisks ? xR + R + riskRoom : pairRight + workRoom;
    bottom = Math.max(askBottom, workBottom, riskBottom);
  } else {
    const columnsBottom = Math.max(askBottom, workBottom);
    let riskBottom = columnsBottom;
    if (hasRisks) {
      const riskHeader = columnsBottom + BOX.gap;
      const band = pairRight - xA;
      riskBottom = stack(model, "risk", xA, riskHeader + BOX.header, band, 0, measure, items);
      header("risk", xA, riskHeader, band);
      columns.set("risk", { x: xA, y: riskHeader + BOX.header, width: band, height: riskBottom - riskHeader - BOX.header });
    }
    right = pairRight + Math.max(hasWork ? workRoom : 0, hasRisks ? riskRoom : 0);
    bottom = riskBottom;
  }
  const widestTally = Math.max(0, ...input.tallies.map((tally) => tallyWidth(tally, measure)));
  right = Math.max(right, xA + widestTally);
  const gap = hasWork ? { x: xA + A, y: itemsTop, width: BOX.links, height: Math.max(askBottom, workBottom) - itemsTop } : null;
  return {
    arrangement,
    aspect,
    share,
    items,
    links: routeLinks(model, items),
    headers,
    columns,
    tally: { x: xA, y: tallyY, width: widestTally, height: STYLE.tally.line },
    gap,
    bounds: { x: 0, y: 0, width: right, height: bottom },
  };
}

export function containerFor(aspect: number, top: number): Size {
  return { width: Math.max(1, PICTURE.height * aspect - 2 * PICTURE.pad), height: Math.max(1, PICTURE.height - 2 * PICTURE.pad - top) };
}

export function computeChecklistLayout(input: LayoutInput, aspect: number): ChecklistLayout {
  const shaped = layoutAspect(aspect);
  const titles = input.model.scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const container = containerFor(shaped, titleInset(titles, PICTURE.height * shaped, input.measure));
  const arrangements: Arrangement[] = input.model.risks.length > 0 ? ["below", "beside"] : ["below"];
  let best: { layout: ChecklistLayout; zoom: number } | null = null;
  for (const share of NARROWING.shares) {
    let level: { layout: ChecklistLayout; score: number } | null = null;
    for (const arrangement of arrangements) {
      const layout = arrange(input, arrangement, shaped, share);
      const value = score(layout.bounds, container);
      if (!level || value > level.score * (1 + 1e-9)) level = { layout, score: value };
    }
    if (!level) continue;
    const zoom = Math.min(level.score, PICTURE.maxScale);
    if (!best || zoom > best.zoom * NARROWING.gain) best = { layout: level.layout, zoom };
  }
  return (best as { layout: ChecklistLayout } | null)?.layout ?? arrange(input, "below", shaped);
}
