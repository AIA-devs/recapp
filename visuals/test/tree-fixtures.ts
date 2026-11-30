import { validateScene } from "../src/scenes.js";
import { isDeck } from "../src/core/validate.js";
import { schedule } from "../src/core/timeline.js";
import { TreeEngine } from "../src/templates/tree/engine.js";
import type { TreeFrame } from "../src/templates/tree/frame.js";
import type { TreeScene } from "../src/templates/tree/types.js";
import { clone, type Json } from "./helpers.js";

export function validTree(input: unknown): TreeScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  const value = result.value;
  if (isDeck(value)) throw new Error("A deck, not a tree");
  return value as TreeScene;
}

export function treeEngine(input: unknown): TreeEngine {
  return new TreeEngine(validTree(input));
}

export function frameAt(engine: TreeEngine, step: number, t: number, motion: "full" | "reduced" = "full"): TreeFrame {
  const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
  return engine.frame(step, t, timeline, motion);
}

export function filesScene(): Json {
  return {
    version: 1,
    id: "files",
    template: "tree",
    title: "Files",
    look: "list",
    nodes: [
      {
        id: "src",
        kind: "folder",
        label: "src",
        children: [
          {
            id: "a",
            kind: "folder",
            label: "a",
            children: [
              { id: "a1", kind: "file", label: "a1.ts", change: "added" },
              { id: "a2", kind: "file", label: "a2.ts" },
            ],
          },
          { id: "b", kind: "folder", label: "b", collapsed: true, children: [{ id: "b1", kind: "file", label: "b1.ts", sublabel: "new" }] },
          { id: "rest", label: "9 other files", sublabel: "not touched" },
        ],
      },
      { id: "docs", kind: "folder", label: "docs", hidden: true, children: [{ id: "d1", kind: "file", label: "d1.md" }] },
    ],
    steps: [
      { say: "The files." },
      { say: "Open b.", expand: ["b"], focus: ["b1"] },
      { say: "Fold a.", collapse: ["a"] },
      { say: "Docs appear.", show: ["docs"], set: { d1: { badge: "+3" } } },
      { say: "Docs go, a opens.", hide: ["docs"], expand: ["a"] },
    ],
  };
}

export function callTreeScene(): Json {
  return {
    version: 1,
    id: "calls",
    template: "tree",
    title: "Calls",
    look: "tree",
    nodes: [
      {
        id: "root",
        kind: "function",
        label: "handler",
        children: [
          { id: "left", kind: "function", label: "load()", sublabel: "once", collapsed: true, children: [{ id: "leaf", label: "query" }] },
          { id: "right", kind: "function", label: "render()", hidden: true, children: [{ id: "rleaf", label: "format" }] },
        ],
      },
    ],
    steps: [{ say: "One." }, { expand: ["left"], callout: [{ at: "leaf", text: "One query per call" }], set: { leaf: { badge: "50" } } }, { show: ["right"], collapse: ["left"] }, { say: "Four." }],
  };
}

export function withStep(step: Json, index = 1, scene: Json = filesScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] ?? {}), ...step };
  return copy;
}

export function withSteps(steps: Json[], scene: Json = filesScene()): Json {
  return { ...clone(scene), steps };
}

export function nodes(scene: Json): Json[] {
  return scene["nodes"] as Json[];
}

export function node(scene: Json, ...path: number[]): Json {
  let list = nodes(scene);
  let current: Json = {};
  for (const index of path) {
    current = list[index] as Json;
    list = (current["children"] as Json[] | undefined) ?? [];
  }
  return current;
}

export function onlyStep(step: Json, rest: Json[] = [], scene: Json = filesScene()): Json {
  return withSteps([{ say: "Before." }, step, ...rest, { say: "After." }, { say: "End." }], scene);
}
