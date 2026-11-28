import type { Motion } from "./frame.js";
import { VizValidationError } from "./issues.js";
import type { SceneBase, SceneEngine } from "./template.js";
import { schedule, type Action, type ActionSeed, type Retiming, type ScheduleOptions, type StepTimeline } from "./timeline.js";
import { isDeck, validateScene, type Deck, type Scene } from "./validate.js";
import { TEMPLATES } from "../templates/index.js";
import { PlaceholderEngine } from "../templates/placeholder.js";

export interface StepInfo {
  index: number;
  sceneId: string | null;
  sceneTitle: string;
  step: number;
  part: string | null;
  chapterStart: boolean;
  title: string | null;
  say: string | null;
  actions: Action[];
  minMs: number;
}

export interface ProgramScene {
  index: number;
  scene: SceneBase;
  engine: SceneEngine;
  first: number;
}

export interface FlatStep {
  index: number;
  scene: ProgramScene;
  step: number;
}

export class Program {
  readonly scenes: ProgramScene[] = [];
  readonly flat: FlatStep[] = [];
  readonly isDeck: boolean;
  readonly title: string;

  constructor(readonly value: Scene | Deck) {
    this.isDeck = isDeck(value);
    const scenes = isDeck(value) ? value.scenes : [value];
    this.title = value.title;
    let first = 0;
    scenes.forEach((scene, index) => {
      const template = TEMPLATES.get(scene.template);
      const engine = template ? template.engine(scene) : new PlaceholderEngine(scene);
      const entry: ProgramScene = { index, scene, engine, first };
      this.scenes.push(entry);
      for (let step = 0; step < engine.stepCount; step++) this.flat.push({ index: first + step, scene: entry, step });
      first += engine.stepCount;
    });
  }

  get length(): number {
    return this.flat.length;
  }

  at(index: number): FlatStep {
    const entry = this.flat[index];
    if (!entry) throw new RangeError(`Step ${String(index)} is out of range.`);
    return entry;
  }

  sceneOf(index: number): ProgramScene {
    if (index < 0) {
      const first = this.scenes[0];
      if (!first) throw new RangeError("The program has no scenes.");
      return first;
    }
    return this.at(index).scene;
  }

  seeds(index: number): ActionSeed[] {
    const entry = this.at(index);
    const seeds = entry.scene.engine.seeds(entry.step);
    if (entry.step === 0 && entry.scene.index > 0) seeds.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
    return seeds;
  }

  timeline(index: number, retiming?: Retiming, motion: Motion = "full"): StepTimeline {
    const options: ScheduleOptions = { motion, kinds: this.at(index).scene.engine.kinds };
    if (retiming) options.retiming = retiming;
    return schedule(this.seeds(index), options);
  }

  stepInfo(index: number, retiming?: Retiming): StepInfo {
    const entry = this.at(index);
    const steps = entry.scene.scene.steps;
    let part: string | null = null;
    for (let i = entry.step; i >= 0; i--) {
      const candidate = steps[i]?.part;
      if (candidate !== undefined) {
        part = candidate;
        break;
      }
    }
    const own = steps[entry.step];
    const timeline = this.timeline(index, retiming);
    return {
      index,
      sceneId: entry.scene.scene.id ?? null,
      sceneTitle: entry.scene.scene.title,
      step: entry.step,
      part,
      chapterStart: own?.part !== undefined,
      title: own?.title ?? null,
      say: own?.say ?? null,
      actions: timeline.actions,
      minMs: timeline.runEnd,
    };
  }
}

export function programFrom(input: unknown): Program {
  const result = validateScene(input);
  if (!result.ok) throw new VizValidationError(result.issues, result.warnings);
  return new Program(result.value);
}

export function listSteps(input: unknown): StepInfo[] {
  const program = programFrom(input);
  return program.flat.map((entry) => program.stepInfo(entry.index));
}
