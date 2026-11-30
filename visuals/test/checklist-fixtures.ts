import { validateScene } from "../src/scenes.js";
import { isDeck } from "../src/core/validate.js";
import { ChecklistEngine } from "../src/templates/checklist/engine.js";
import type { ChecklistScene } from "../src/templates/checklist/types.js";
import { clone, type Json } from "./helpers.js";

export function validChecklist(input: unknown): ChecklistScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  const value = result.value;
  if (isDeck(value)) throw new Error("A deck, not a checklist scene");
  return value as ChecklistScene;
}

export function checklistEngine(input: unknown): ChecklistEngine {
  return new ChecklistEngine(validChecklist(input));
}

export function mailScene(): Json {
  return {
    version: 1,
    id: "mail",
    template: "checklist",
    title: "Order emails",
    asks: [
      { id: "email", label: "Send a confirmation email", note: "From the first message." },
      { id: "retry", label: "Retry when sending fails", details: ["Up to three times"], outcome: "Three attempts with backoff" },
      { id: "fast", label: "Keep checkout fast" },
      { id: "tests", label: "Tests for the new flow", outcome: "Unit tests only" },
    ],
    work: [
      { id: "worker", label: "Mailer worker", answers: ["email", "fast"], ref: [{ file: "worker/src/mailer.ts" }] },
      { id: "backoff", label: "Retry with backoff", answers: ["retry"], hidden: true },
      { id: "cleanup", label: "Logging cleaned up", details: ["One logger for both"], change: "changed", hidden: true },
    ],
    risks: [{ id: "twice", label: "A retry may send twice", level: "medium", details: ["After a timeout"], about: ["backoff", "retry"], hidden: true }],
    steps: [
      { say: "Four things were asked." },
      { say: "The worker sends the email.", check: { email: "done" }, focus: ["email", "worker"] },
      { say: "Retries.", show: ["backoff"], check: { retry: "done" }, focus: ["retry", "backoff"] },
      { say: "Tests are partly done.", check: { tests: "partly" }, set: { worker: { status: "busy", badge: "2 left" } } },
      { say: "Not asked for.", show: ["cleanup"], check: { fast: "done" } },
      { say: "One risk.", show: ["twice"], focus: ["twice"] },
    ],
  };
}

export function withStep(step: Json, index = 1, scene: Json = mailScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] ?? {}), ...step };
  return copy;
}

export function withSteps(steps: Json[], scene: Json = mailScene()): Json {
  return { ...clone(scene), steps };
}

export function truncated(input: Json, count: number): Json {
  const copy = clone(input);
  copy["steps"] = (copy["steps"] as Json[]).slice(0, count);
  return copy;
}
