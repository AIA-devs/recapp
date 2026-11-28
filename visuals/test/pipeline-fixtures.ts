import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isDeck } from "../src/core/validate.js";
import { validateScene } from "../src/scenes.js";
import { PipelineEngine } from "../src/templates/pipeline/engine.js";
import type { PipelineState } from "../src/templates/pipeline/state.js";
import type { PipelineScene } from "../src/templates/pipeline/types.js";
import { example, type Json } from "./helpers.js";

export const PIPELINE_FIXTURES = join(import.meta.dirname, "fixtures", "pipeline");

export function pipelineFixture(name: string): Json {
  return JSON.parse(readFileSync(join(PIPELINE_FIXTURES, `${name}.json`), "utf8")) as Json;
}

export function pipelineFixtureNames(): string[] {
  return readdirSync(PIPELINE_FIXTURES)
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();
}

export function allPipelineScenes(): [string, Json][] {
  return [["pipeline-recapp", example("pipeline-recapp")], ...pipelineFixtureNames().map((name): [string, Json] => [name, pipelineFixture(name)])];
}

export function validPipeline(input: unknown): PipelineScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  const value = result.value;
  if (isDeck(value)) {
    const scene = value.scenes.find((s) => s.template === "pipeline");
    if (!scene) throw new Error("No pipeline scene in deck");
    return scene as PipelineScene;
  }
  return value as PipelineScene;
}

export function pipelineEngine(input: unknown): PipelineEngine {
  return new PipelineEngine(validPipeline(input));
}

export function pipelineScene(): Json {
  return {
    version: 1,
    id: "jobs",
    template: "pipeline",
    title: "A job through four stages",
    item: "Job 7",
    lanes: [
      { id: "api", label: "API" },
      { id: "worker", label: "Worker" },
    ],
    stages: [
      { id: "receive", label: "Receive", lane: "api" },
      { id: "queue", label: "Queue", sublabel: "jobs table", lane: "api" },
      { id: "run", label: "Run", lane: "worker" },
      { id: "store", label: "Store", lane: "worker" },
    ],
    steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

export function plainPipeline(): Json {
  const scene = pipelineScene();
  delete scene["lanes"];
  scene["stages"] = (scene["stages"] as Json[]).map((stage) => {
    const copy = { ...stage };
    delete copy["lane"];
    return copy;
  });
  return scene;
}

export function withSteps(scene: Json, steps: Json[]): Json {
  return { ...scene, steps };
}

export function serialisePipelineState(state: PipelineState): unknown {
  return {
    index: state.index,
    at: state.lasting.at,
    position: state.lasting.position,
    objects: [...state.objects.entries()].sort(([a], [b]) => a.localeCompare(b)),
    visible: [...state.visible].sort(),
    camera: state.camera,
    focus: state.focus,
    emphasis: [...state.emphasis.entries()].sort(([a], [b]) => a.localeCompare(b)),
    title: state.title,
    pulse: state.pulse,
    callouts: state.callouts,
  };
}
