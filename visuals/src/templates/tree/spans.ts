import type { TreeModel } from "./model.js";

export interface Block {
  span: number;
  bodyRel: number;
  kidsRel: number;
}

export interface BlockSize {
  body: number;
  slot: number;
}

export function blocks(model: TreeModel, size: (id: string) => BlockSize, gap: number, clear: number, slotGap: number): Map<string, Block> {
  const out = new Map<string, Block>();
  const build = (id: string): void => {
    const { body, slot } = size(id);
    const kids = model.childrenOf(id);
    for (const kid of kids) build(kid);
    const own = body + slot;
    const first = kids[0];
    const last = kids[kids.length - 1];
    if (first === undefined || last === undefined) {
      out.set(id, { span: own, bodyRel: 0, kidsRel: 0 });
      return;
    }
    const total = kids.reduce((sum, kid) => sum + (out.get(kid) as Block).span, 0) + gap * (kids.length - 1);
    const firstBlock = out.get(first) as Block;
    const lastBlock = out.get(last) as Block;
    const firstC = firstBlock.bodyRel + size(first).body / 2;
    const lastC = total - lastBlock.span + lastBlock.bodyRel + size(last).body / 2;
    const centre = (firstC + lastC) / 2;
    const kidsRel = Math.max(0, body / 2 - centre);
    let bodyRel = kidsRel + centre - body / 2;
    if (slot > 0) bodyRel = Math.max(bodyRel, kidsRel + lastC + clear - body - slotGap);
    out.set(id, { span: Math.max(kidsRel + total, bodyRel + own), bodyRel, kidsRel });
  };
  for (const root of model.roots) build(root);
  return out;
}
