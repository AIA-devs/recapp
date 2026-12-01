import type { FontSpec, Measure } from "../../core/template.js";
import type { TextStyle } from "../../render/fonts.js";
import { LABEL_PX } from "./limits.js";
import type { Point, Rect, Seg } from "./geometry.js";
import { monoUnits, textUnits } from "./numbers.js";

export const U = LABEL_PX;

export const BM_TEXT = {
  name: { size: 13, weight: 500, family: "sans", line: 17 },
  label: { size: 13, weight: 500, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "sans", line: 15 },
  sha: { size: 12, weight: 400, family: "mono", line: 15 },
  counters: { size: 12, weight: 400, family: "sans", line: 15 },
  chip: { size: 13, weight: 500, family: "sans", line: 17 },
  bracket: { size: 13, weight: 500, family: "sans", line: 17 },
  link: { size: 13, weight: 500, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export const BOX = {
  pad: 2.4 * U,
  glyph: 1.1 * U,
  right: 2.4 * U,
  gap: 1.2 * U,
  gutter: 1.2 * U,
  minColumn: 2.4 * U,
  line: 1.3 * U,
  trail: 1.2 * U,
  between: 1.2 * U,
  dot: 0.55 * U,
  runHalf: 1.1 * U,
  bracketRow: 1.9 * U,
  bracketTick: 0.4 * U,
  chipPad: 1.2 * U,
  chipGlyph: 1.1 * U,
  chipHeight: 15,
  head: 1.2 * U,
  stub: 0.5 * U,
  labelGap: 3,
  textRoom: 1.5,
  channelA: 1.7 * U,
  channelB: 0.75 * U,
  glyphRoom: 9,
  markRoom: 16,
} as const;

export const SPEC_MEASURE: Measure = {
  width: (text: string, font: FontSpec) => (font.family === "mono" ? monoUnits(text) : textUnits(text, font.weight >= 600)) * U,
};

export interface DotBox {
  id: string;
  lane: number;
  column: number;
  x: number;
  y: number;
  half: number;
  run: boolean;
  rect: Rect;
  label: Rect;
  sha: Rect | null;
}

export interface LaneBox {
  id: string;
  index: number;
  top: number;
  height: number;
  labelY: number;
  dotY: number;
  shaY: number;
  bracketTop: number;
  rows: number;
}

export interface CellBox {
  rect: Rect;
  markX: number;
  markY: number;
  statusX: number;
  textX: number;
  badgeY: number;
  nameY: number;
  subY: number;
  name: Rect;
  sub: Rect;
  badge: Rect;
}

export interface BracketBox {
  id: string;
  lane: number;
  row: number;
  x1: number;
  x2: number;
  lineY: number;
  tickTop: number;
  label: Rect;
}

export interface LinkBox {
  id: string;
  points: Point[];
  label: Rect | null;
  mid: Point;
  tip: { at: Point; dx: number };
}

export interface Column {
  x: number;
  text: number;
  width: number;
  centre: number;
}

export interface BmLayout {
  bounds: Rect;
  x0: number;
  headX: number;
  columns: Column[];
  lanes: LaneBox[];
  cells: Map<string, CellBox>;
  dots: Map<string, DotBox>;
  stretches: Map<string, Seg>;
  forks: Map<string, Point[]>;
  merges: Map<string, Point[]>;
  brackets: Map<string, BracketBox>;
  chips: Map<string, Rect>;
  counters: Map<string, Rect>;
  links: Map<string, LinkBox>;
  labelColumn: number;
  headColumn: number;
  texts: { id: string; rect: Rect; part?: "counters" }[];
  lines: { id: string; seg: Seg }[];
}
