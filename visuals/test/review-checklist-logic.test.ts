import { describe, expect, it } from "vitest";
import { describeElement, validateVisual } from "../src/delivery.js";
import { clone, example, type Json } from "./helpers.js";
import { visualOf } from "./selection-fixtures.js";
import { close, show, unaskedScene } from "./review-checklist-fixtures.js";

function notAskedAt(input: Json, step: number, ms: number | "end"): { x: string | null; y: string | null } {
  const shown = show(input);
  shown.viz.seek(step, ms === "end" ? (shown.viz.steps[step]?.minMs ?? 0) : ms);
  shown.host.frame();
  const item = shown.container.querySelector('.rv-cl-item[data-id="buttons"]');
  const text = Array.from(item?.querySelectorAll("text") ?? []).find((el) => el.textContent === "not asked");
  const out = { x: text?.getAttribute("x") ?? null, y: text?.getAttribute("y") ?? null };
  close(shown);
  return out;
}

describe("review checklist: the first frame of a step is the last frame of the step before (SPEC 3.8)", () => {
  it("\"not asked\" stays after the old label while a shorter label fades in, instead of jumping onto the old text", () => {
    const input = unaskedScene();
    const steps = input["steps"] as Json[];
    steps[1] = { check: { mode: "done" }, set: { buttons: { label: "Buttons" } } };
    const before = notAskedAt(input, 0, "end");
    const first = notAskedAt(input, 1, 0);
    expect(first).toEqual(before);
  });
});

describe("review checklist: promises to the core (SPEC section 12)", () => {
  it("every example validates as a visual and every object is described at the last step", () => {
    for (const name of ["checklist-order-emails", "checklist-dark-mode"]) {
      const visual = visualOf(example(name));
      const result = validateVisual(visual);
      expect(result.ok).toBe(true);
      const scene = example(name);
      const ids = [...(scene["asks"] as Json[]), ...(scene["work"] as Json[]), ...(scene["risks"] as Json[])].map((entry) => entry["id"] as string);
      for (const id of ids) expect(describeElement(visual, id)?.id).toBe(id);
    }
  });

  it("a link's ask can be hidden while the link was selected: describeElement is null there, and a link id is never accepted by show", () => {
    const scene = clone(example("checklist-order-emails"));
    const visual = visualOf(scene);
    expect(describeElement(visual, "fast->queue", 2)?.label).toBe("Keep checkout fast → Events queue");
    const steps = scene["steps"] as Json[];
    steps[3] = { ...(steps[3] ?? {}), hide: ["fast"] };
    expect(describeElement(visualOf(scene), "fast->queue", 3)).toBeNull();
    steps[3] = { ...(steps[3] ?? {}), show: ["fast->queue"], hide: [] };
    expect(validateVisual(visualOf(scene)).ok).toBe(false);
  });
});
