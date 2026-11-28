import type { Body, BodySpec } from "../../render/body.js";
import { middleTop } from "../../render/body.js";
import { CLOUD } from "./layout.js";
import { NODE, type NodeBox } from "./sizing.js";

export const FLOW_BODY: BodySpec = { radius: 9, capRy: NODE.capRy, pipeRx: NODE.pipeRx, fold: NODE.fold, cloud: CLOUD };

export function nodeBody(box: NodeBox, width: number, height: number): Body {
  return { shape: box.shape, width, height, spec: FLOW_BODY };
}

export function nodeTextTop(box: NodeBox, width: number, height: number, blockHeight: number): number {
  const dx = (width - box.width) / 2;
  if (box.centred) return box.textTop + (box.textBottom - box.textTop - blockHeight) / 2;
  const glyphRoom = box.glyph ? NODE.glyph + NODE.glyphGap : 0;
  const x0 = dx + box.textX - glyphRoom;
  return middleTop(nodeBody(box, width, height), x0, x0 + glyphRoom + box.textWidth, blockHeight);
}
