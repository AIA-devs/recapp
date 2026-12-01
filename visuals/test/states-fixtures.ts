import { validateScene } from "../src/scenes.js";
import { StatesEngine } from "../src/templates/states/engine.js";
import type { StatesScene } from "../src/templates/states/types.js";
import { clone, type Json } from "./helpers.js";

export function orderScene(): Json {
  return {
    version: 1,
    id: "order",
    template: "states",
    title: "An order",
    item: "Order 7",
    start: "created",
    states: [
      { id: "created", label: "Created" },
      { id: "pending", label: "Awaiting payment", sublabel: "payment_pending" },
      { id: "paid", label: "Paid", note: "The charge went through." },
      { id: "failed", label: "Payment failed", hidden: true },
      { id: "cancelled", label: "Cancelled", final: true },
    ],
    transitions: [
      { from: "created", to: "pending", label: "checkout" },
      { from: "pending", to: "paid", label: "charge ok" },
      { from: "pending", to: "failed", label: "charge failed", hidden: true },
      { id: "retry", from: "failed", to: "pending", label: "retry", hidden: true },
      { from: "failed", to: "cancelled", label: "give up", hidden: true },
      { id: "wait", from: "pending", to: "pending", label: "wait" },
    ],
    steps: [{ say: "The order." }, { at: "created" }, { at: "pending" }, { show: ["failed", "pending->failed", "retry", "failed->cancelled"], at: "pending" }],
  };
}

export function withSteps(steps: Json[], scene: Json = orderScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function statesEngine(input: unknown): StatesEngine {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  return new StatesEngine(result.value as StatesScene);
}
