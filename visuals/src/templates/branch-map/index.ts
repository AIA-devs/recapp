import { defineTemplate } from "../../core/define.js";
import { estimateBranchMapSize } from "./budget.js";
import { checkBranchMap } from "./check.js";
import { BmEngine } from "./engine.js";
import type { BmFrame } from "./frame.js";
import { normaliseBranchMap } from "./normalise.js";
import { branchMapSceneSchema, type BranchMapSceneInput } from "./schema.js";
import { BM_CSS } from "./style.js";
import type { BmScene } from "./types.js";

export const branchMap = defineTemplate<BranchMapSceneInput, BmScene, BmFrame>({
  name: "branch-map",
  summary:
    "Branches and commits of a repository as lanes: the trunk and a few branches forking from it, commit dots with short shas and labels, how far each branch is ahead of and behind the branch it forks from, chips such as not pushed, needs rebase, merged, probably replaced or abandoned, and links from a commit to the one it landed as or that replaced it. Not for the files a change touched (tree) or the lines that changed (code), or for open items with their state when the branches do not matter (checklist).",
  example: "branch-map-local-fixes.json",
  schema: branchMapSceneSchema,
  css: BM_CSS,
  normalise: normaliseBranchMap,
  check: checkBranchMap,
  size: (scene) => estimateBranchMapSize(scene),
  engine: (scene) => new BmEngine(scene),
});
