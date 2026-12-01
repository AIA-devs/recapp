import type { BranchMapSceneInput } from "./schema.js";
import type { BmBracket, BmBranch, BmChip, BmCommit, BmLink, BmScene, BmStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseBranchMap(scene: BranchMapSceneInput): BmScene {
  const out: BmScene = {
    version: 1,
    template: "branch-map",
    title: scene.title,
    branches: scene.branches.map((branch) => strip({ ...branch, commits: branch.commits.map((commit) => strip({ ...commit }) as BmCommit) }) as BmBranch),
    chips: (scene.chips ?? []).map((chip) => strip({ ...chip, tone: chip.tone ?? "plain" }) as BmChip),
    brackets: (scene.brackets ?? []).map((bracket) => strip({ ...bracket }) as BmBracket),
    links: (scene.links ?? []).map((link) => strip({ ...link, kind: link.kind ?? "related" }) as BmLink),
    steps: scene.steps.map((step) => strip({ ...step }) as BmStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
