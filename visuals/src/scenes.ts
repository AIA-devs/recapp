import { VizValidationError } from "./core/issues.js";
import { Program, type StepInfo } from "./core/program.js";
import type { SceneBase, SceneEngine } from "./core/template.js";
import { validateSceneWith, type Deck, type Scene, type TemplateCatalog, type ValidationResult } from "./core/validate.js";
import { SPEC_TEMPLATES, TEMPLATES } from "./templates/index.js";
import { PlaceholderEngine } from "./templates/placeholder.js";

// The scene-level entry points of SPEC section 11 with this build's templates. The core of the engine
// (`src/core/`) knows no template; it is given them here.

export type { Deck, Scene, StepInfo, ValidationResult };

export const CATALOG: TemplateCatalog = { drawn: TEMPLATES, named: SPEC_TEMPLATES };

export function validateScene(input: unknown): ValidationResult {
  return validateSceneWith(input, CATALOG);
}

export function engineFor(scene: SceneBase): SceneEngine {
  const template = TEMPLATES.get(scene.template);
  return template ? template.engine(scene) : new PlaceholderEngine(scene);
}

export function programOf(value: Scene | Deck): Program {
  return new Program(value, engineFor);
}

export function programFrom(input: unknown): Program {
  const result = validateScene(input);
  if (!result.ok) throw new VizValidationError(result.issues, result.warnings);
  return programOf(result.value);
}

export function listSteps(input: unknown): StepInfo[] {
  const program = programFrom(input);
  return program.flat.map((entry) => program.stepInfo(entry.index));
}
