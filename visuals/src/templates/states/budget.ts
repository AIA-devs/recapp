import type { SizeEstimate } from "../../core/template.js";
import { quote, quoteList } from "../../core/words.js";
import { StatesModel } from "./model.js";
import type { StatesScene } from "./types.js";

export const EST = {
  char: 0.55,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  margin: 2.4,
  entry: 2.2,
  token: 2.2,
  tokenGap: 1.1,
  plateEmpty: 1.1,
  space: 2.4,
  downLabel: 1.6,
  before: 2.6,
  band: 1.2,
  spread: 1.0,
  badgeChar: 0.275,
  badgePad: 0.6,
  callout: 16.6,
  pictureX: 6.2,
  pictureY: 6.0,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
} as const;

function chars(text: string): number {
  return [...text].length;
}

function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

function longest(texts: readonly string[]): number {
  return Math.max(0, ...texts.map(chars));
}

export interface StateSize {
  width: number;
  height: number;
  before: number;
}

export interface StatesEstimate {
  states: Map<string, StateSize>;
  token: number;
  plates: Map<string, number>;
  spaces: number[];
  band: number;
  width: number;
  height: number;
  title: number;
  pictureWidth: number;
  pictureHeight: number;
}

export function stateSize(model: StatesModel, id: string): StateSize {
  const texts = [...model.variants(id, "label"), ...model.variants(id, "sublabel")];
  const lines = model.variants(id, "sublabel").length > 0 ? 2 : 1;
  let width = EST.char * longest(texts) + EST.margin;
  let height = EST.line * lines + EST.pad;
  const ends = model.sideEnds(id);
  const badges = model.variants(id, "badge");
  const badge = badges.length > 0 ? EST.badgeChar * longest(badges) + EST.badgePad : 0;
  const straight = (n: number) => EST.glyph * (n + 2);
  const rounded = (n: number) => EST.glyph * n;
  if (model.direction === "right") {
    width = Math.max(width, straight(ends.before) + badge);
    height = Math.max(height, rounded(ends.back), rounded(ends.forward));
  } else {
    width = Math.max(width, straight(ends.back) + badge, straight(ends.forward));
    height = Math.max(height, rounded(ends.before));
  }
  if (height > width) width = height;
  return { width, height, before: ends.before > 0 ? EST.before : 0 };
}

export function tokenWidth(model: StatesModel): number {
  const item = model.scene.item;
  const tags = model.tags();
  if (item === undefined && tags.length === 0) return EST.token;
  return EST.char * ((item !== undefined ? chars(item) : 0) + (tags.length > 0 ? 1 + longest(tags) : 0)) + EST.margin;
}

export function plateWidth(model: StatesModel, id: string): number {
  const labels = model.variants(id, "label");
  return labels.length > 0 ? EST.char * longest(labels) + EST.pad : EST.plateEmpty;
}

export function titleRoom(scene: StatesScene): number {
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  if (titles.length === 0) return 0;
  return Math.max(...titles.map(chars)) <= EST.titleChars ? EST.titleShort : EST.titleLong;
}

export function estimateStates(scene: StatesScene): StatesEstimate {
  const model = new StatesModel(scene);
  const states = new Map<string, StateSize>();
  for (const id of model.states) states.set(id, stateSize(model, id));
  const token = tokenWidth(model);
  const plates = new Map<string, number>();
  for (const id of model.transitions) plates.set(id, plateWidth(model, id));
  const right = model.direction === "right";
  const layers = model.layers;
  const spaces: number[] = [];
  layers.forEach((layer, index) => {
    const last = index === layers.length - 1;
    const members = new Set(layer);
    const lines = model.transitions.filter((id) => {
      const def = model.transition(id);
      if (!def || !members.has(def.from)) return false;
      const kind = model.kind(id);
      return kind === "within" || (kind === "forward" && model.layer(def.to) === index + 1);
    });
    if (last && !lines.some((id) => model.kind(id) === "within")) return;
    if (right) spaces.push(Math.max(EST.space, ...lines.map((id) => plates.get(id) ?? 0)) + EST.space);
    else spaces.push(lines.some((id) => model.variants(id, "label").length > 0) ? EST.downLabel + EST.space : EST.space);
  });
  const band = EST.band * model.transitions.filter((id) => model.kind(id) === "backward" && model.layer(model.transition(id)?.from ?? "") - model.layer(model.transition(id)?.to ?? "") >= 2).length;
  const entry = scene.start !== undefined && model.isState(scene.start) ? EST.entry : 0;
  const spaceSum = spaces.reduce((sum, value) => sum + value, 0);
  const across = (layer: readonly string[]): number =>
    layer.reduce((sum, id, i) => {
      const size = states.get(id) as StateSize;
      const next = layer[i + 1];
      const spread = next !== undefined && (states.get(next)?.before ?? 0) === 0 ? EST.spread : 0;
      const body = right ? size.height + EST.tokenGap + EST.token : size.width + EST.tokenGap + token;
      return sum + size.before + body + EST.pad + spread;
    }, 0);
  let width: number;
  let height: number;
  if (right) {
    width = EST.margin + entry + layers.reduce((sum, layer) => sum + Math.max(token, ...layer.map((id) => states.get(id)?.width ?? 0)), 0) + spaceSum;
    height = EST.margin + band + Math.max(0, ...layers.map(across));
  } else {
    height = EST.margin + entry + layers.reduce((sum, layer) => sum + Math.max(EST.token, ...layer.map((id) => states.get(id)?.height ?? 0)), 0) + spaceSum;
    width = EST.margin + band + Math.max(0, ...layers.map(across));
  }
  if (model.hasCallouts()) width += EST.callout;
  const title = titleRoom(scene);
  return { states, token, plates, spaces, band, width, height, title, pictureWidth: width + EST.pictureX, pictureHeight: height + EST.pictureY + title };
}

function longestTexts(model: StatesModel): string {
  const texts = [...model.states.flatMap((id) => [...model.variants(id, "label"), ...model.variants(id, "sublabel")]), ...model.transitions.flatMap((id) => model.variants(id, "label"))];
  if (model.scene.item !== undefined) texts.push(model.scene.item);
  const top = [...new Set(texts)].sort((a, b) => chars(b) - chars(a) || a.localeCompare(b)).slice(0, 3);
  return top.length > 0 ? ` (the longest: ${quoteList(top)})` : "";
}

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function computeEstimate(scene: StatesScene): SizeEstimate {
  const estimate = estimateStates(scene);
  const model = new StatesModel(scene);
  const width = hundredths(estimate.pictureWidth);
  const height = hundredths(estimate.pictureHeight);
  const root = quote(model.root ?? "start");
  const cameras = "Steps whose \"camera\" names a few states still show those readable.";
  const callouts = model.hasCallouts() ? " Any callout in the scene widens the picture by a column for its bubble." : "";
  if (model.direction === "right") {
    return {
      width,
      height,
      narrower: `Shorten the labels of states and transitions and the item${longestTexts(model)}, use "direction": "down" for a long life, or split the life into two scenes.${callouts} ${cameras}`,
      lower: `Put fewer states at the same number of transitions from ${root}, shorten sublabels so that fewer states need two lines, or split the life into two scenes. ${cameras}`,
    };
  }
  return {
    width,
    height,
    narrower: `Shorten the labels of states and the item${longestTexts(model)}, put fewer states at the same number of transitions from ${root}, or split the life into two scenes.${callouts} ${cameras}`,
    lower: `Use "direction": "right" for a short life with few layers, or split the life into two scenes. ${cameras}`,
  };
}

export function estimateStatesSize(scene: StatesScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = computeEstimate(scene);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
