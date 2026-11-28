import type { FontSpec, Measure } from "../../core/template.js";
import { isCodeLike, TEXT, type TextStyle } from "../../render/fonts.js";
import { widest, wrap } from "../../render/measure.js";
import type { NodeKind } from "./schema.js";
import type { FlowModel } from "./model.js";

export type Shape = "box" | "cylinder" | "pipe" | "person" | "cloud" | "page";

export function shapeOf(kind: NodeKind): Shape {
  switch (kind) {
    case "database":
    case "cache":
    case "storage":
      return "cylinder";
    case "queue":
      return "pipe";
    case "user":
      return "person";
    case "external":
      return "cloud";
    case "file":
      return "page";
    default:
      return "box";
  }
}

export const NODE = {
  minWidth: 120,
  maxText: 136,
  minHeight: 50,
  padX: 12,
  padY: 9,
  glyph: 16,
  glyphGap: 6,
  capRy: 6,
  pipeRx: 9,
  fold: 12,
  figure: 30,
  subGap: 2,
} as const;

export interface NodeBox {
  id: string;
  shape: Shape;
  kind: NodeKind;
  width: number;
  height: number;
  glyph: boolean;
  textX: number;
  textTop: number;
  textBottom: number;
  textWidth: number;
  centred: boolean;
  subStyle: TextStyle;
}

export interface EdgeLabelBox {
  width: number;
  height: number;
  textWidth: number;
  markRoom: number;
  statusRoom: number;
}

export const EDGE = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17,
} as const;

function variants(model: FlowModel, id: string, key: "label" | "sublabel"): string[] {
  const object = model.get(id);
  const out = new Set<string>();
  const base = object?.[key];
  if (typeof base === "string") out.add(base);
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.[key];
    if (typeof value === "string") out.add(value);
  }
  return [...out];
}

export function subStyleFor(model: FlowModel, id: string): TextStyle {
  const subs = variants(model, id, "sublabel");
  return subs.length > 0 && subs.every(isCodeLike) ? TEXT.sublabelMono : TEXT.sublabel;
}

export function textBlockHeight(labelLines: number, subLines: number, sub: TextStyle): number {
  return labelLines * TEXT.label.line + (subLines > 0 ? NODE.subGap + subLines * sub.line : 0);
}

export function sizeNode(model: FlowModel, id: string, measure: Measure): NodeBox {
  const object = model.get(id);
  const kind = object?.kind ?? "generic";
  const shape = shapeOf(kind);
  const sub = subStyleFor(model, id);
  const labels = variants(model, id, "label");
  const subs = variants(model, id, "sublabel");
  let textWidth = 0;
  let labelLines = 1;
  let subLines = 0;
  for (const label of labels) {
    const lines = wrap(label, TEXT.label, NODE.maxText, measure);
    labelLines = Math.max(labelLines, lines.length);
    textWidth = Math.max(textWidth, widest(lines, TEXT.label, measure));
  }
  for (const text of subs) {
    const lines = wrap(text, sub, NODE.maxText, measure);
    subLines = Math.max(subLines, lines.length);
    textWidth = Math.max(textWidth, widest(lines, sub, measure));
  }
  textWidth = Math.ceil(textWidth);
  const textHeight = textBlockHeight(labelLines, subLines, sub);
  const glyph = shape !== "person";
  const glyphRoom = glyph ? NODE.glyph + NODE.glyphGap : 0;
  let left: number = NODE.padX;
  let right: number = NODE.padX;
  let top: number = NODE.padY;
  let bottom: number = NODE.padY;
  if (shape === "cylinder") {
    top = NODE.capRy * 2 + 7;
    bottom = 9;
  } else if (shape === "pipe") {
    left = NODE.pipeRx * 2 + 6;
    right = NODE.pipeRx + 12;
  } else if (shape === "cloud") {
    left = 22;
    right = 22;
    top = 15;
    bottom = 15;
  } else if (shape === "page") {
    right = NODE.padX + 4;
  } else if (shape === "person") {
    top = 8 + NODE.figure + 6;
    bottom = 6;
    left = 8;
    right = 8;
  }
  let width = left + glyphRoom + textWidth + right;
  let height = top + textHeight + bottom;
  if (shape === "person") width = Math.max(width, 76);
  else width = Math.max(width, NODE.minWidth);
  if (shape !== "person") height = Math.max(height, NODE.minHeight + (shape === "cylinder" ? 8 : 0));
  width = Math.ceil(width / 2) * 2;
  height = Math.ceil(height / 2) * 2;
  const blockWidth = glyphRoom + textWidth;
  const contentLeft = shape === "person" ? (width - textWidth) / 2 : left + (width - left - right - blockWidth) / 2;
  return {
    id,
    shape,
    kind,
    width,
    height,
    glyph,
    textX: shape === "person" ? width / 2 : contentLeft + glyphRoom,
    textTop: top,
    textBottom: height - bottom,
    textWidth,
    centred: shape === "person",
    subStyle: sub,
  };
}

export function* sizingTexts(model: FlowModel): Generator<readonly [string, FontSpec, number]> {
  for (const object of model.objects.values()) {
    if (object.type === "node") {
      for (const label of variants(model, object.id, "label")) yield [label, TEXT.label, NODE.maxText];
      const sub = subStyleFor(model, object.id);
      for (const text of variants(model, object.id, "sublabel")) yield [text, sub, NODE.maxText];
    }
    if (object.type === "edge") for (const label of variants(model, object.id, "label")) yield [label, TEXT.edgeLabel, EDGE.maxText];
  }
}

export function sizeEdgeLabel(model: FlowModel, id: string, measure: Measure): EdgeLabelBox | null {
  const labels = variants(model, id, "label");
  const marked = model.get(id)?.change !== null || model.scene.steps.some((s) => s.mark?.[id] !== undefined && s.mark[id] !== "none");
  const statused = model.scene.steps.some((s) => {
    const status = s.set?.[id]?.status;
    return typeof status === "string" && status !== "idle";
  });
  if (labels.length === 0) return null;
  let width = 0;
  let lines = 1;
  for (const label of labels) {
    const wrapped = wrap(label, TEXT.edgeLabel, EDGE.maxText, measure);
    lines = Math.max(lines, wrapped.length);
    width = Math.max(width, widest(wrapped, TEXT.edgeLabel, measure));
  }
  const markRoom = marked ? EDGE.markRoom : 0;
  return { width: Math.ceil(width) + markRoom + 2, height: lines * TEXT.edgeLabel.line, textWidth: Math.ceil(width), markRoom, statusRoom: statused ? EDGE.statusRoom : 0 };
}
