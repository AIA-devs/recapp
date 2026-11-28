import { readFileSync, readdirSync } from "node:fs";
import { validateScene } from "../src/scenes.js";
import { isDeck } from "../src/core/validate.js";
import { SequenceEngine } from "../src/templates/sequence/engine.js";
import type { SequenceState } from "../src/templates/sequence/state.js";
import type { SequenceScene } from "../src/templates/sequence/types.js";
import { clone, example, type Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);

export function sequenceFixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/sequence/${name}.json`, ROOT), "utf8")) as Json;
}

export function sequenceFixtureNames(): string[] {
  return readdirSync(new URL("test/fixtures/sequence/", ROOT))
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();
}

export function sequenceEngine(input: unknown): SequenceEngine {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  if (isDeck(result.value)) throw new Error("Expected a scene, got a deck.");
  return new SequenceEngine(result.value as SequenceScene);
}

export function loginScene(): Json {
  return example("sequence-login");
}

export function seqScene(): Json {
  return {
    version: 1,
    id: "seq",
    template: "sequence",
    title: "Base sequence",
    participants: [
      { id: "web", kind: "client", label: "Web" },
      { id: "api", kind: "service", label: "API" },
      { id: "db", kind: "database", label: "DB" },
      { id: "spare", kind: "cache", label: "Spare", hidden: true },
    ],
    messages: [
      { id: "ask", from: "web", to: "api", label: "GET /items" },
      { id: "read", from: "api", to: "db", label: "SELECT items" },
      { id: "rows", from: "db", to: "api", label: "rows", style: "reply" },
      { id: "think", from: "api", to: "api", label: "filter", style: "async" },
      { id: "answer", from: "api", to: "web", label: "200 OK", style: "reply" },
      { id: "warm", from: "api", to: "spare", label: "warm the cache", style: "async" },
    ],
    steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

export function seqStep(step: Json, index = 1, scene: Json = seqScene()): Json {
  const copy = clone(scene);
  (copy["steps"] as Json[])[index] = { ...((copy["steps"] as Json[])[index] ?? {}), ...step };
  return copy;
}

export function seqWith(steps: Json[], scene: Json = seqScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function serialiseSequenceState(state: SequenceState): unknown {
  return {
    index: state.index,
    objects: [...state.objects.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    visible: [...state.visible].sort(),
    drawn: [...state.drawn].sort(),
    camera: state.camera,
    focus: state.focus,
    emphasis: [...state.emphasis.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    title: state.title,
    pulse: state.pulse,
    callouts: state.callouts,
    lasting: state.lasting,
  };
}
