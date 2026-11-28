import { IssueSink, type Issue } from "./issues.js";
import { LIMITS } from "./limits.js";
import { deckSchema, looseSceneSchema } from "./schema.js";
import type { SceneBase, TemplateDefinition } from "./template.js";
import { didYouMean, quote, quoteList } from "./words.js";
import { reportZodIssues } from "./zod-issues.js";

export interface Deck {
  version: 1;
  title: string;
  scenes: SceneBase[];
}

export type Scene = SceneBase;

export type ValidationResult =
  | { ok: true; value: Scene | Deck; warnings: Issue[] }
  | { ok: false; issues: Issue[]; warnings: Issue[] };

/** The templates a build knows: the ones it draws, and every name the contract gives, drawn or not. */
export interface TemplateCatalog {
  readonly drawn: ReadonlyMap<string, TemplateDefinition>;
  readonly named: readonly string[];
}

export function isDeckInput(input: unknown): boolean {
  return typeof input === "object" && input !== null && !Array.isArray(input) && Object.prototype.hasOwnProperty.call(input, "scenes");
}

export function isDeck(value: Scene | Deck): value is Deck {
  return Object.prototype.hasOwnProperty.call(value, "scenes");
}

function knownTemplates(catalog: TemplateCatalog): string[] {
  return [...new Set([...catalog.drawn.keys(), ...catalog.named])];
}

function validateOne(input: unknown, sink: IssueSink, inDeck: boolean, catalog: TemplateCatalog): SceneBase | undefined {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    sink.error([], "A scene must be a JSON object.", "Write { \"version\": 1, \"template\": \"flow\", \"title\": …, \"steps\": [ … ] }.");
    return undefined;
  }
  const record = input as Record<string, unknown>;
  const template = record["template"];
  if (template === undefined) {
    sink.error(["template"], "Missing required field \"template\".", `Use one of: ${quoteList(knownTemplates(catalog))}.`);
    return undefined;
  }
  if (typeof template !== "string") {
    sink.error(["template"], "\"template\" must be text.", `Use one of: ${quoteList(knownTemplates(catalog))}.`);
    return undefined;
  }
  if (!inDeck && record["version"] === undefined) {
    sink.error(["version"], "Missing required field \"version\".", "Add \"version\": 1.");
  }
  const definition = catalog.drawn.get(template);
  if (definition) {
    const before = sink.errors.length;
    const scene = definition.validate(input, { sink, inDeck });
    return scene && sink.errors.length === before ? scene : undefined;
  }
  if (catalog.named.includes(template)) {
    sink.warn(
      ["template"],
      `The template ${quote(template)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${quoteList([...catalog.drawn.keys()])}.`,
    );
    const parsed = looseSceneSchema.safeParse(input);
    if (!parsed.success) {
      reportZodIssues(parsed.error.issues, looseSceneSchema, input, sink);
      return undefined;
    }
    return { ...(parsed.data as unknown as SceneBase), version: 1 };
  }
  const suggestion = didYouMean(template, knownTemplates(catalog));
  sink.error(["template"], `Unknown template ${quote(template)}.`, `${suggestion ? `${suggestion} ` : ""}Templates: ${quoteList(knownTemplates(catalog))}.`);
  return undefined;
}

function withVersion(scene: SceneBase): SceneBase {
  const { version: _version, ...rest } = scene;
  return { version: 1, ...rest } as SceneBase;
}

function validateDeck(input: Record<string, unknown>, sink: IssueSink, catalog: TemplateCatalog): Deck | undefined {
  const parsed = deckSchema.safeParse(input);
  if (!parsed.success) {
    reportZodIssues(parsed.error.issues, deckSchema, input, sink);
    if (!Array.isArray(input["scenes"])) return undefined;
  }
  const rawScenes = Array.isArray(input["scenes"]) ? (input["scenes"] as unknown[]) : [];
  if (rawScenes.length > LIMITS.scenesRecommended) {
    sink.warn(["scenes"], `The deck has ${String(rawScenes.length)} scenes; up to ${String(LIMITS.scenesRecommended)} reads best.`);
  }
  const seen = new Map<string, number>();
  const scenes: SceneBase[] = [];
  rawScenes.forEach((raw, index) => {
    const sceneSink = sink.child(["scenes", index]);
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      const id = (raw as Record<string, unknown>)["id"];
      if (id === undefined) {
        sceneSink.error(["id"], "A scene inside a deck needs an \"id\".", "Add an \"id\" such as \"overview\", unique within the deck.");
      } else if (typeof id === "string") {
        const first = seen.get(id);
        if (first !== undefined) sceneSink.error(["id"], `The scene id ${quote(id)} is already used by scenes[${String(first)}].`, "Scene ids are unique within a deck.");
        else seen.set(id, index);
      }
    }
    const scene = validateOne(raw, sceneSink, true, catalog);
    if (scene) scenes.push(withVersion(scene));
  });
  if (sink.failed || !parsed.success) return undefined;
  return { version: 1, title: parsed.data.title, scenes };
}

/** `validateScene` of SPEC section 11 with the templates given; `src/scenes.ts` gives it this build's. */
export function validateSceneWith(input: unknown, catalog: TemplateCatalog): ValidationResult {
  const sink = new IssueSink();
  let value: Scene | Deck | undefined;
  try {
    if (isDeckInput(input)) value = validateDeck(input as Record<string, unknown>, sink, catalog);
    else value = validateOne(input, sink, false, catalog);
  } catch (error) {
    sink.error([], `The visuals library failed while checking this input (${error instanceof Error ? error.message : String(error)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it.");
    value = undefined;
  }
  if (!value || sink.failed) {
    if (sink.errors.length === 0) sink.error([], "The input is not a valid scene or deck.");
    return { ok: false, issues: sink.errors, warnings: sink.warnings };
  }
  return { ok: true, value, warnings: sink.warnings };
}
