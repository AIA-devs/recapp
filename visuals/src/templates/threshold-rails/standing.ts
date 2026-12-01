import type { Better } from "./limits.js";
import type { TrIteration, TrRail } from "./types.js";

export type Carried = "kept" | "reset";

export interface Judgement {
  id: string;
  applied: string | null;
  meets: boolean | null;
  standing: boolean;
  carried: Carried | null;
}

export interface Rule {
  better: Better;
  carry: boolean;
  start: boolean;
  enter: TrRail | undefined;
  stay: TrRail | undefined;
}

export function meets(better: Better, value: number, rail: number): boolean {
  return better === "lower" ? value <= rail : value >= rail;
}

export function judge(iterations: readonly TrIteration[], rule: Rule): Judgement[] {
  const out: Judgement[] = [];
  let standing = rule.start;
  for (const iteration of iterations) {
    if (iteration.value === undefined) {
      standing = rule.carry ? standing : false;
      out.push({ id: iteration.id, applied: null, meets: null, standing, carried: rule.carry ? "kept" : "reset" });
      continue;
    }
    const rail = standing && rule.stay ? rule.stay : rule.enter;
    const ok = rail ? meets(rule.better, iteration.value, rail.value) : false;
    standing = ok;
    out.push({ id: iteration.id, applied: rail?.id ?? null, meets: ok, standing, carried: null });
  }
  return out;
}

export function sameJudgement(a: Judgement | undefined, b: Judgement | undefined): boolean {
  if (!a || !b) return a === b;
  return a.applied === b.applied && a.meets === b.meets && a.standing === b.standing && a.carried === b.carried;
}
