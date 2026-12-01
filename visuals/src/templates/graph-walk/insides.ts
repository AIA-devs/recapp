import { anatomyKit } from "./inside-anatomy.js";
import { formulaKit } from "./inside-formula.js";
import type { Inside, InsideKit, InsideName } from "./inside.js";

export const INSIDE_KITS: Readonly<Record<InsideName, InsideKit>> = { anatomy: anatomyKit, formula: formulaKit };

export const INSIDE_TYPES = Object.values(INSIDE_KITS).flatMap((kit) => kit.types);

export function kitOf(template: unknown): InsideKit | undefined {
  return typeof template === "string" && (Object.keys(INSIDE_KITS) as string[]).includes(template) ? INSIDE_KITS[template as InsideName] : undefined;
}

export function eachKit(insides: readonly Inside[], visit: (kit: InsideKit, group: readonly Inside[]) => void): void {
  for (const kit of Object.values(INSIDE_KITS)) {
    const group = insides.filter((inside) => inside.template === kit.name);
    if (group.length > 0) visit(kit, group);
  }
}
